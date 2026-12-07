// YALNIZ OKUR: 4 urunun ad, liste fiyati ve Yilsonu sepet fiyatini veritabanindan
// okur, sitedeki ana fotografi public/ altina indirir, src/urunler.json yazar.
// Veritabanina hicbir sey yazmaz. Calistirma: npm run urunler
// (sitenin .env, tsx ve tsconfig'ini kullanir; fiyat hesabi sitenin kendi
// fonksiyonlariyla: resolveProductDisplayPrice + yilsonuUnitCents + formatExactPrice).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { prisma } from "@/lib/prisma";
import { getActiveAutomaticPercentCampaigns, resolveProductDisplayPrice } from "@/lib/coupons";
import { yilsonuUnitCents } from "@/lib/yilsonu";
import { formatExactPrice } from "@/lib/format";
import { pickCoverImage } from "@/lib/catalog";
import sharp from "sharp";

const KODLAR = ["7WAK00027EW", "SATEEN 2365-6641", "PANAMA X 627-01 B", "SA26LE052"];
const KOK = join(process.cwd());

async function main() {
  const kampanyalar = await getActiveAutomaticPercentCampaigns(prisma);
  const sonuc = [];
  for (const [i, code] of KODLAR.entries()) {
    const p = await prisma.product.findFirstOrThrow({
      where: { code, status: "PUBLISHED" },
      include: {
        images: { orderBy: { position: "asc" } },
        optionImages: { orderBy: { position: "asc" } },
        variants: { include: { options: { include: { value: { include: { attribute: true } } } } } }
      }
    });
    // Sitedeki kart gorseli (lib/catalog.ts ile ayni secim)
    const renkler = new Set<string>();
    for (const v of p.variants) for (const o of v.options) if (o.value.attribute.isColor) renkler.add(o.valueId);
    const ilkRenk = [...renkler][0];
    const kapak =
      renkler.size <= 1
        ? p.images[0]?.url ?? pickCoverImage(p.optionImages)?.url
        : pickCoverImage(p.optionImages.filter((img) => img.valueId === ilkRenk))?.url ?? p.images[0]?.url;
    if (!kapak) throw new Error(`${code}: gorsel yok`);

    const fiyat = resolveProductDisplayPrice(kampanyalar, p);
    const eskiCents = fiyat.finalPriceCents; // kampanya yok: liste fiyati
    const yeniCents = yilsonuUnitCents(eskiCents);

    const res = await fetch(kapak);
    if (!res.ok) throw new Error(`${code}: gorsel indirilemedi ${res.status}`);
    const uzanti = (res.headers.get("content-type") ?? "").includes("png") ? "png" : kapak.endsWith(".jpg") ? "jpg" : "webp";
    const dosya = `urun-${i + 1}.${uzanti}`;
    const veri = Buffer.from(await res.arrayBuffer());
    writeFileSync(join(KOK, "public", dosya), veri); // fotograf oldugu gibi: kesme/yeniden boyutlama yok
    const { width, height } = await sharp(veri).metadata();

    sonuc.push({
      kod: code,
      ad: p.name,
      listeCents: p.priceCents,
      eskiCents,
      yeniCents,
      eskiYazi: formatExactPrice(eskiCents),
      yeniYazi: formatExactPrice(yeniCents),
      gorsel: dosya,
      gorselEn: width,
      gorselBoy: height,
      gorselKaynak: kapak,
      adres: `https://bollmark.com/urunler/${p.slug}`
    });
  }
  writeFileSync(join(KOK, "src", "urunler.json"), JSON.stringify({ okunduAt: new Date().toISOString(), kampanyalar: kampanyalar.map((k) => k.name), urunler: sonuc }, null, 2));
  console.log(JSON.stringify(sonuc, null, 2));
  await prisma.$disconnect();
}
main();
