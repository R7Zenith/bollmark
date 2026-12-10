import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";
import { Card } from "@/components/admin/card";
import { SaveBar } from "@/components/admin/save-bar";
import { ProductFeedback } from "@/components/admin/product-feedback";
import { DeleteProductForm } from "@/components/admin/delete-product-form";
import {
  VariantEditor,
  type AttributeOption,
  type VariantRow,
  type SerializedVariant
} from "@/components/admin/variant-editor";
import { ProductImagesField, type InitialProductImage } from "@/components/admin/product-images-field";
import { TagsField } from "@/components/admin/tags-field";
import { DescriptionEditor } from "@/components/admin/description-editor";
import { AiDescriptionPanel } from "@/components/admin/ai-description-panel";
import { sanitizeDescriptionHtml } from "@/lib/description-html";
import { variantOptionsInclude } from "@/lib/variant-attributes";
import { deleteBlobUrls } from "@/lib/blob";
import { revalidateCatalog } from "@/lib/revalidate-catalog";
import { redirectSlugChange, redirectDeletedProduct } from "@/lib/product-redirects";
import { buildCategoryOptions } from "@/lib/category-tree";
import { GENDER_OPTIONS, GENDER_OPTION_LABEL } from "@/lib/product-options";
import { parseVatRate, VAT_RATES } from "@/lib/vat";
import { snapshotStockAlerts, carryOverOrQueueRestock, sendRestockNotifications } from "@/lib/stock-alerts";

// Bircok renk/varyanti olan urunlerde updateProduct'in transaction'i (sirayla
// urun/gorsel/varyant/renk-gorseli sorgulari) varsayilan 5sn'lik Prisma
// interactive transaction limitini asip P2028 hatasiyla basarisiz oluyordu -
// bu da kullaniciya yanlislikla "siparise bagli olabilir" mesaji olarak
// gorunuyordu (catch blogu jenerikti). maxDuration, Vercel fonksiyon suresini;
// $transaction'daki timeout ise Prisma'nin kendi ic limitini genisletiyor.
export const maxDuration = 30;

function parseVariantsJson(raw: string): SerializedVariant[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((v): v is Record<string, unknown> => typeof v === "object" && v !== null)
    .map((v) => ({
      id: typeof v.id === "string" ? v.id : undefined,
      optionValueIds: Array.isArray(v.optionValueIds)
        ? v.optionValueIds.filter((id): id is string => typeof id === "string" && id.length > 0)
        : [],
      sku: String(v.sku ?? "").trim(),
      barcode: typeof v.barcode === "string" && v.barcode.trim() ? v.barcode.trim() : null,
      stock: Math.max(0, Math.round(Number(v.stock) || 0)),
      priceCents:
        typeof v.priceCents === "number" && Number.isFinite(v.priceCents) && v.priceCents > 0
          ? Math.round(v.priceCents)
          : null,
      compareAtCents:
        typeof v.compareAtCents === "number" && Number.isFinite(v.compareAtCents) && v.compareAtCents > 0
          ? Math.round(v.compareAtCents)
          : null
    }));
}

type ImageWithAlt = { url: string; alt: string; isCover?: boolean };

function parseImagesWithAlt(raw: unknown): ImageWithAlt[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((v): v is Record<string, unknown> => typeof v === "object" && v !== null)
    .map((v) => ({
      url: typeof v.url === "string" ? v.url.trim() : "",
      alt: typeof v.alt === "string" ? v.alt.trim() : "",
      isCover: v.isCover === true
    }))
    .filter((v) => v.url);
}

function parseProductImagesJson(raw: string): ImageWithAlt[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  return parseImagesWithAlt(parsed);
}

function parseColorImagesJson(raw: string): { valueId: string; images: ImageWithAlt[] }[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((v): v is Record<string, unknown> => typeof v === "object" && v !== null)
    .map((v) => ({
      valueId: typeof v.valueId === "string" ? v.valueId : "",
      images: parseImagesWithAlt(v.images)
    }))
    .filter((v) => v.valueId && v.images.length > 0);
}

function parseTagIdsJson(raw: string): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((v): v is string => typeof v === "string" && v.length > 0);
}

const inputClass =
  "w-full rounded-md border border-admin-border px-4 py-2.5 text-sm focus:border-admin-accent focus:outline-none focus:ring-1 focus:ring-admin-accent";
const labelClass = "text-xs font-medium uppercase tracking-wide text-admin-text-muted";

async function updateProduct(id: string, formData: FormData) {
  "use server";
  const name = String(formData.get("name") || "").trim();
  const slug = String(formData.get("slug") || "")
    .trim()
    .toLowerCase()
    // Turkce harfler korunur: Excel aktarimi slug'i bunlarla uretiyor (bkz. slugifyTr);
    // silinirse her kayitta slug bozulup baska urunle cakisabiliyordu.
    .replace(/[^a-z0-9ığüşöç-]/g, "-");
  const description = sanitizeDescriptionHtml(String(formData.get("description") || ""));
  // AI taslak editörü yalnız taslak varken formda bulunur (bkz. ai-description-panel.tsx).
  const draftRaw = formData.get("descriptionDraft");
  const code = String(formData.get("code") || "").trim() || null;
  const priceCents = Math.round(Number(formData.get("price") || 0) * 100);
  const compareAtRaw = String(formData.get("compareAt") || "").trim();
  const compareAtCents = compareAtRaw ? Math.round(Number(compareAtRaw) * 100) : null;
  const costRaw = String(formData.get("cost") || "").trim();
  const costCents = costRaw ? Math.round(Number(costRaw) * 100) : null;
  const categoryId = String(formData.get("categoryId") || "") || null;
  const vatRate = parseVatRate(formData.get("vatRate"));
  const status = String(formData.get("status") || "DRAFT") as "DRAFT" | "PUBLISHED" | "ARCHIVED";
  const brandId = String(formData.get("brandId") || "") || null;
  const seasonId = String(formData.get("seasonId") || "") || null;
  const material = String(formData.get("material") || "").trim() || null;
  const origin = String(formData.get("origin") || "").trim() || null;
  const careInstructions = String(formData.get("careInstructions") || "").trim() || null;
  const gender = String(formData.get("gender") || "").trim() || null;
  const isFeatured = formData.get("isFeatured") === "on";
  const kalpToplaExcluded = formData.get("kalpToplaExcluded") === "on";
  const tagIds = parseTagIdsJson(String(formData.get("tagIds") || "[]"));
  const images = parseProductImagesJson(String(formData.get("images") || "[]"));
  const variants = parseVariantsJson(String(formData.get("variantsJson") || "[]"));
  const colorImages = parseColorImagesJson(String(formData.get("colorImagesJson") || "[]"));

  const skuSet = new Set<string>();
  for (const v of variants) {
    const sku = v.sku || `${slug}-${Math.random().toString(36).slice(2, 8)}`;
    if (skuSet.has(sku)) {
      redirect(`/admin/urunler/${id}?hata=sku-tekrar`);
    }
    skuSet.add(sku);
  }
  const comboSet = new Set<string>();
  for (const v of variants) {
    const key = [...v.optionValueIds].sort().join("::");
    if (comboSet.has(key)) {
      redirect(`/admin/urunler/${id}?hata=varyant-tekrar`);
    }
    comboSet.add(key);
  }

  const existing = await prisma.product.findUnique({
    where: { id },
    select: {
      slug: true,
      images: { select: { url: true } },
      optionImages: { select: { url: true } }
    }
  });
  const oldUrls = [
    ...(existing?.images.map((i) => i.url) ?? []),
    ...(existing?.optionImages.map((i) => i.url) ?? [])
  ];
  const stockAlertSnapshot = await snapshotStockAlerts(id);
  const restockQueue: { email: string; productName: string; productSlug: string; variantId?: string }[] = [];

  // Varyantlar eskiden HER kaydetmede silinip yeni id'yle yeniden
  // olusturuluyordu - bu, o varyanta ait bir siparis (OrderItem.variantId)
  // varsa foreign key ihlaliyle TUM kaydin (fotograf/aciklama degisikligi
  // dahil) geri alinmasina yol aciyordu. Artik istemciden gelen `v.id` ile
  // eslesen varyantlar YERINDE guncelleniyor (id korunur, siparis baglantisi
  // bozulmaz) - sadece istemcinin artik gondermedigi (kullanicinin sildigi)
  // varyantlar silinir.
  const existingVariants = await prisma.productVariant.findMany({
    where: { productId: id },
    select: {
      id: true,
      stock: true,
      stockAlerts: { where: { notifiedAt: null }, select: { id: true, email: true } }
    }
  });
  const existingVariantById = new Map(existingVariants.map((v) => [v.id, v]));
  const incomingVariantIds = new Set(variants.filter((v) => v.id).map((v) => v.id as string));
  const variantIdsToDelete = existingVariants.map((v) => v.id).filter((vid) => !incomingVariantIds.has(vid));

  try {
    await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id },
        data: {
          name,
          slug,
          code,
          description,
          ...(draftRaw !== null ? { descriptionDraft: sanitizeDescriptionHtml(String(draftRaw)) || null } : {}),
          priceCents,
          compareAtCents,
          costCents,
          categoryId,
          vatRate,
          status,
          brandId,
          seasonId,
          material,
          origin,
          careInstructions,
          gender,
          isFeatured,
          kalpToplaExcluded,
          tags: { set: tagIds.map((tagId) => ({ id: tagId })) }
        }
      });
      if (existing) await redirectSlugChange(tx, existing.slug, slug);
      await tx.productImage.deleteMany({ where: { productId: id } });
      await tx.productImage.createMany({
        data: images.map((img, i) => ({ productId: id, url: img.url, alt: img.alt, position: i }))
      });
      if (variantIdsToDelete.length > 0) {
        await tx.productVariant.deleteMany({ where: { id: { in: variantIdsToDelete } } });
      }
      for (const v of variants) {
        const sku = v.sku || `${slug}-${Math.random().toString(36).slice(2, 8)}`;
        const existingVariant = v.id ? existingVariantById.get(v.id) : undefined;
        if (v.id && existingVariant) {
          await tx.productVariantOption.deleteMany({ where: { variantId: v.id } });
          await tx.productVariant.update({
            where: { id: v.id },
            data: {
              sku,
              barcode: v.barcode,
              stock: v.stock,
              priceCents: v.priceCents,
              compareAtCents: v.compareAtCents,
              options: { create: v.optionValueIds.map((valueId) => ({ valueId })) }
            }
          });
          if (existingVariant.stock === 0 && v.stock > 0 && existingVariant.stockAlerts.length > 0) {
            for (const alert of existingVariant.stockAlerts) {
              restockQueue.push({ email: alert.email, productName: name, productSlug: slug, variantId: v.id });
            }
            await tx.stockAlert.updateMany({
              where: { id: { in: existingVariant.stockAlerts.map((a) => a.id) } },
              data: { notifiedAt: new Date() }
            });
          }
        } else {
          const created = await tx.productVariant.create({
            data: {
              productId: id,
              sku,
              barcode: v.barcode,
              stock: v.stock,
              priceCents: v.priceCents,
              compareAtCents: v.compareAtCents,
              options: { create: v.optionValueIds.map((valueId) => ({ valueId })) }
            }
          });
          await carryOverOrQueueRestock(
            tx,
            stockAlertSnapshot,
            { id: created.id, sku: created.sku, stock: created.stock },
            { name, slug },
            restockQueue
          );
        }
      }
      await tx.productOptionImage.deleteMany({ where: { productId: id } });
      await tx.productOptionImage.createMany({
        data: colorImages.flatMap((c) =>
          c.images.map((img, i) => ({
            productId: id,
            valueId: c.valueId,
            url: img.url,
            alt: img.alt,
            position: i,
            isCover: img.isCover === true
          }))
        )
      });
    }, { timeout: 20000 });
  } catch (error) {
    console.error(`Urun kaydedilemedi (${id}):`, error);
    redirect(`/admin/urunler/${id}?hata=kaydedilemedi`);
  }

  const newUrls = new Set([
    ...images.map((i) => i.url),
    ...colorImages.flatMap((c) => c.images.map((i) => i.url))
  ]);
  const removedUrls = oldUrls.filter((url) => !newUrls.has(url));
  await deleteBlobUrls(removedUrls);
  await sendRestockNotifications(restockQueue);
  revalidateCatalog();

  redirect(`/admin/urunler/${id}?basarili=guncellendi`);
}

async function deleteProduct(id: string) {
  "use server";
  const existing = await prisma.product.findUnique({
    where: { id },
    select: {
      slug: true,
      gender: true,
      category: { select: { slug: true } },
      images: { select: { url: true } },
      optionImages: { select: { url: true } }
    }
  });
  const urls = [
    ...(existing?.images.map((i) => i.url) ?? []),
    ...(existing?.optionImages.map((i) => i.url) ?? [])
  ];
  try {
    await prisma.$transaction(async (tx) => {
      await tx.product.delete({ where: { id } });
      if (existing) await redirectDeletedProduct(tx, existing);
    });
  } catch {
    redirect(`/admin/urunler/${id}?hata=silinemedi`);
  }
  await deleteBlobUrls(urls);
  revalidateCatalog();
  redirect("/admin/urunler");
}

export default async function EditProductPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ basarili?: string; hata?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const { basarili, hata } = await searchParams;
  const [product, categories, attributes, brands, tags, seasons] = await Promise.all([
    prisma.product.findUnique({
      where: { id },
      include: {
        variants: { include: variantOptionsInclude },
        images: { orderBy: { position: "asc" } },
        optionImages: { orderBy: { position: "asc" } },
        tags: { select: { id: true } }
      }
    }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    prisma.variantAttribute.findMany({
      orderBy: { position: "asc" },
      include: { values: { orderBy: { position: "asc" } } }
    }),
    prisma.brand.findMany({ orderBy: { name: "asc" } }),
    prisma.tag.findMany({ orderBy: { name: "asc" } }),
    prisma.season.findMany({ orderBy: [{ rank: "desc" }, { name: "asc" }], select: { id: true, name: true } })
  ]);
  if (!product) notFound();
  const attributeOptions: AttributeOption[] = attributes;
  const categoryOptions = buildCategoryOptions(categories);

  const updateWithId = updateProduct.bind(null, product.id);
  const deleteWithId = deleteProduct.bind(null, product.id);
  const initialImages: InitialProductImage[] = product.images.map((i) => ({ url: i.url, alt: i.alt }));
  const initialColorImages: Record<string, { url: string; alt: string; isCover?: boolean }[]> = {};
  for (const img of product.optionImages) {
    (initialColorImages[img.valueId] ??= []).push({ url: img.url, alt: img.alt, isCover: img.isCover });
  }
  const initialTagIds = product.tags.map((t) => t.id);
  const variantRows: VariantRow[] = product.variants.map((v) => ({
    clientId: v.id,
    id: v.id,
    optionValueIds: v.options.map((o) => o.valueId),
    sku: v.sku,
    barcode: v.barcode ?? "",
    stock: String(v.stock),
    price: v.priceCents !== null ? (v.priceCents / 100).toFixed(2) : "",
    compareAt: v.compareAtCents !== null ? (v.compareAtCents / 100).toFixed(2) : ""
  }));
  const defaultPriceLabel = `${(product.priceCents / 100).toFixed(2)} TL`;
  const defaultCompareAtLabel = product.compareAtCents
    ? `Varsayılan: ${(product.compareAtCents / 100).toFixed(2)} TL`
    : "Boş = indirim gösterilmez";

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-semibold text-admin-text">Ürünü Düzenle</h1>

      <ProductFeedback basarili={basarili} hata={hata} />

      <form id="product-form" action={updateWithId} className="mt-8 space-y-6">
        <Card title="Temel Bilgiler">
          <div className="space-y-4">
            <div>
              <label className={labelClass}>Ürün Adı</label>
              <input name="name" defaultValue={product.name} required className={`mt-1 ${inputClass}`} />
            </div>
            <div>
              <label className={labelClass}>URL Uzantısı (slug)</label>
              <input name="slug" defaultValue={product.slug} required className={`mt-1 ${inputClass}`} />
            </div>
            <div>
              <label className={labelClass}>Ürün Kodu</label>
              <input
                name="code"
                defaultValue={product.code ?? ""}
                placeholder="örn. 6SAM60012HW"
                className={`mt-1 ${inputClass}`}
              />
            </div>
            <div>
              <label className={labelClass}>Açıklama</label>
              <AiDescriptionPanel
                productId={product.id}
                draft={product.descriptionDraft}
                canRestoreOriginal={
                  product.originalDescription !== null && product.originalDescription !== product.description
                }
              >
                {/* key: "Kullan"/"Orijinal metne dön" sonrası editör yeni metinle yeniden kurulsun */}
                <DescriptionEditor key={product.description} name="description" defaultValue={product.description} />
              </AiDescriptionPanel>
            </div>
          </div>
        </Card>

        <Card title="Fiyatlandırma">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>Fiyat (TL)</label>
              <input
                name="price"
                type="number"
                step="0.01"
                defaultValue={(product.priceCents / 100).toFixed(2)}
                className={`mt-1 ${inputClass}`}
              />
            </div>
            <div>
              <label className={labelClass}>İndirim Öncesi Fiyat (TL, opsiyonel)</label>
              <input
                name="compareAt"
                type="number"
                step="0.01"
                defaultValue={product.compareAtCents ? (product.compareAtCents / 100).toFixed(2) : ""}
                className={`mt-1 ${inputClass}`}
              />
            </div>
            <div>
              <label className={labelClass}>Maliyet (TL, opsiyonel)</label>
              <input
                name="cost"
                type="number"
                step="0.01"
                defaultValue={product.costCents !== null ? (product.costCents / 100).toFixed(2) : ""}
                placeholder="Raporlarda kâr marjı için kullanılır"
                className={`mt-1 ${inputClass}`}
              />
            </div>
          </div>
        </Card>

        <Card title="Varyantlar">
          <VariantEditor
            fieldName="variantsJson"
            colorImagesFieldName="colorImagesJson"
            initialRows={variantRows}
            initialColorImages={initialColorImages}
            attributes={attributeOptions}
            defaultPriceLabel={defaultPriceLabel}
            defaultCompareAtLabel={defaultCompareAtLabel}
            productId={product.id}
          />
        </Card>

        <ProductImagesField name="images" initialImages={initialImages} />

        <Card title="Ürün Detayları">
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className={labelClass}>Materyal</label>
                <input
                  name="material"
                  defaultValue={product.material ?? ""}
                  placeholder="örn. %95 Pamuk, %5 Elastan"
                  className={`mt-1 ${inputClass}`}
                />
              </div>
              <div>
                <label className={labelClass}>Menşei</label>
                <input
                  name="origin"
                  defaultValue={product.origin ?? ""}
                  placeholder="örn. Türkiye'de üretilmiştir"
                  className={`mt-1 ${inputClass}`}
                />
              </div>
            </div>
            <div>
              <label className={labelClass}>Bakım Talimatı</label>
              <textarea
                name="careInstructions"
                defaultValue={product.careInstructions ?? ""}
                rows={2}
                placeholder="örn. 30°C'de yıkayın, ütülemeyin"
                className={`mt-1 ${inputClass}`}
              />
            </div>
            <div>
              <label className={labelClass}>Cinsiyet</label>
              <select name="gender" defaultValue={product.gender ?? ""} className={`mt-1 ${inputClass}`}>
                <option value="">Belirtilmedi</option>
                {GENDER_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {GENDER_OPTION_LABEL[g] ?? g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Etiketler</label>
              <div className="mt-1">
                <TagsField fieldName="tagIds" allTags={tags} initialSelectedIds={initialTagIds} />
              </div>
            </div>
          </div>
        </Card>

        <Card title="Kategori ve Durum">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>Kategori</label>
              <select name="categoryId" defaultValue={product.categoryId ?? ""} className={`mt-1 ${inputClass}`}>
                <option value="">Kategori yok</option>
                {categoryOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>KDV Oranı</label>
              <select name="vatRate" defaultValue={product.vatRate ?? ""} className={`mt-1 ${inputClass}`}>
                <option value="">Kategoriden al</option>
                {VAT_RATES.map((rate) => (
                  <option key={rate} value={rate}>
                    %{rate}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Marka</label>
              <select name="brandId" defaultValue={product.brandId ?? ""} className={`mt-1 ${inputClass}`}>
                <option value="">Marka yok</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Sezon</label>
              <select name="seasonId" defaultValue={product.seasonId ?? ""} className={`mt-1 ${inputClass}`}>
                <option value="">Sezon yok</option>
                {seasons.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Durum</label>
              <select name="status" defaultValue={product.status} className={`mt-1 ${inputClass}`}>
                <option value="DRAFT">Taslak</option>
                <option value="PUBLISHED">Yayında</option>
                <option value="ARCHIVED">Arşiv</option>
              </select>
            </div>
            <div className="flex items-end pb-2.5">
              <label className="flex items-center gap-2 text-sm text-admin-text">
                <input
                  type="checkbox"
                  name="isFeatured"
                  defaultChecked={product.isFeatured}
                  className="h-4 w-4 rounded border-admin-border text-admin-accent focus:ring-admin-accent"
                />
                Öne Çıkan Ürün
              </label>
            </div>
            <div className="flex items-end pb-2.5">
              <label className="flex items-center gap-2 text-sm text-admin-text">
                <input
                  type="checkbox"
                  name="kalpToplaExcluded"
                  defaultChecked={product.kalpToplaExcluded}
                  className="h-4 w-4 rounded border-admin-border text-admin-accent focus:ring-admin-accent"
                />
                Kalp Topla dışı
              </label>
            </div>
          </div>
        </Card>

        <SaveBar formId="product-form" />
      </form>

      <div className="mt-8 border-t border-admin-border pt-6">
        <DeleteProductForm action={deleteWithId} />
      </div>
    </div>
  );
}
