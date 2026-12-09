import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDate, formatExactPrice, formatPrice, formatTime } from "@/lib/format";
import { applyShipmentUpdate } from "@/lib/shipment";
import { notifyCustomerStatusChange } from "@/lib/order-notifications";
import { awardLoyaltyPoints } from "@/lib/loyalty";
import { releaseOrderCoupons } from "@/lib/kalp-topla/order-coupons";
import { isLineFullyRefunded, wasShipped } from "@/lib/kalp-topla/return-rules";
import { logAudit } from "@/lib/audit-log";
import { checkManualStatusChange } from "@/lib/payment/order-guard";
import {
  orderStatusLabel,
  orderStatusTone,
  paymentStatusLabel,
  paymentStatusTone,
  shipmentStatuses,
  shipmentStatusLabel,
  shipmentStatusTone,
  type OrderStatus
} from "@/lib/status";
import { Card } from "@/components/admin/card";
import { Badge } from "@/components/admin/badge";
import { OrderStageBadge } from "@/components/admin/order-stage-badge";
import { getOrderStage } from "@/lib/order-stage";
import { Button } from "@/components/admin/button";
import { ConfirmSubmitButton } from "@/components/admin/confirm-submit-button";
import { Thumb } from "@/components/admin/bundle-product-picker";
import { firstImageUrl, pickCoverImage } from "@/lib/catalog";
import { optionValue } from "@/lib/variant-attributes";
import { OrderFeedback } from "@/components/admin/order-feedback";
import { OrderDeleteButton, OrderRestoreButton } from "@/components/admin/order-delete-restore-actions";
import { OrderPaymentCard } from "@/components/admin/order-payment-card";
import { YurticiShipmentCard } from "@/components/admin/yurtici-shipment-card";
import { getYurticiEgress, getYurticiMode } from "@/lib/yurtici/config";
import { cancelYurticiShipment, sendOrdersToYurtici, syncYurticiShipment } from "@/lib/yurtici/shipments";
import { isYurticiActive } from "@/lib/yurtici/map";
import { HepsijetShipmentCard } from "@/components/admin/hepsijet-shipment-card";
import { getHepsijetCompanyInfo, getHepsijetMode, type HepsijetCompanyInfo } from "@/lib/hepsijet/config";
import { isHepsijetActive } from "@/lib/hepsijet/map";
import { cancelHepsijetShipment, orderItemsForHj, sendOrderToHepsijet, syncHepsijetShipment } from "@/lib/hepsijet/orders";
import Link from "next/link";
import { YILSONU_LABEL } from "@/lib/yilsonu";
import { buildOrderTimeline } from "@/lib/order-timeline";

const inputClass =
  "w-full rounded-md border border-admin-border px-3 py-2 text-sm focus:border-admin-accent focus:outline-none focus:ring-1 focus:ring-admin-accent";
const labelClass = "text-xs font-medium uppercase tracking-wide text-admin-text-muted";

async function setOrderStatus(id: string, status: OrderStatus) {
  "use server";
  const session = await getServerSession(authOptions);
  // Sunucu tarafi odeme kurali (butonu gizlemek yetmez, dogrudan POST de mumkun)
  if (await checkManualStatusChange([id], status)) redirect(`/admin/siparisler/${id}?hata=odeme-kurali`);
  let previousStatus: string | undefined;
  try {
    const before = await prisma.order.findUnique({ where: { id }, select: { status: true } });
    previousStatus = before?.status;
    const order = await prisma.order.update({ where: { id }, data: { status } });
    // Elle "Odendi": odeme zamani yazilir ki sonradan iptal edilirse "odenmemis" degil "iptal" sayilsin.
    if (status === "PAID") await prisma.order.updateMany({ where: { id, paidAt: null }, data: { paidAt: new Date() } });
    if (status === "CANCELLED") await releaseOrderCoupons(prisma, id);
    notifyCustomerStatusChange(order, status).catch((error) =>
      console.error("Sipariş durum bildirimi maili başarısız:", error)
    );
    if (status === "DELIVERED") {
      awardLoyaltyPoints(order).catch((error) => console.error("Sadakat puanı eklenemedi (yoksayıldı):", error));
    }
    logAudit({
      actorEmail: session?.user?.email ?? "bilinmiyor",
      actorRole: session?.user?.role ?? "ADMIN",
      action: "ORDER_STATUS_CHANGED",
      targetType: "Order",
      targetId: order.id,
      detail: `${previousStatus ?? "?"} -> ${status}${status === "PAID" ? " (elle işaretlendi)" : ""}`
    });
  } catch {
    redirect(`/admin/siparisler/${id}?hata=guncellenemedi`);
  }
  const anchor = status === "SHIPPED" ? "#kargo" : "";
  redirect(`/admin/siparisler/${id}?basarili=durum-guncellendi${anchor}`);
}

// Detay sayfasi acilinca siparis yeniden "gorulmus" sayilacagi icin listeye donulur.
async function markOrderUnviewed(id: string) {
  "use server";
  await prisma.order.update({ where: { id }, data: { viewedAt: null } });
  redirect("/admin/siparisler?sekme=yeni");
}

async function updateShipmentAction(id: string, formData: FormData) {
  "use server";
  try {
    await applyShipmentUpdate(formData);
  } catch {
    redirect(`/admin/siparisler/${id}?hata=guncellenemedi`);
  }
  redirect(`/admin/siparisler/${id}?basarili=kargo-guncellendi#kargo`);
}

async function yurticiActor() {
  const session = await getServerSession(authOptions);
  return { email: session?.user?.email ?? "bilinmiyor", role: session?.user?.role ?? "ADMIN" };
}

function yurticiRedirect(id: string, ok: boolean, success: string, message: string): never {
  const query = ok ? `basarili=${success}` : `hata=yurtici&mesaj=${encodeURIComponent(message)}`;
  redirect(`/admin/siparisler/${id}?${query}#kargo`);
}

async function yurticiSendAction(id: string, formData: FormData) {
  "use server";
  const cargoCount = Number(formData.get("cargoCount") || 1);
  const [result] = await sendOrdersToYurtici([{ orderId: id, cargoCount }], await yurticiActor());
  yurticiRedirect(id, !!result?.ok, "yurtici-gonderildi", result?.message ?? "Sipariş bulunamadı.");
}

async function yurticiSyncAction(id: string, shipmentId: string) {
  "use server";
  const result = await syncYurticiShipment(shipmentId, await yurticiActor());
  yurticiRedirect(id, result.ok, "yurtici-sorgulandi", result.message);
}

async function yurticiCancelAction(id: string, shipmentId: string) {
  "use server";
  const result = await cancelYurticiShipment(shipmentId, await yurticiActor());
  yurticiRedirect(id, result.ok, "yurtici-iptal", result.message);
}

const recipientFields = ["customerName", "customerPhone", "shippingAddress", "district", "city"] as const;

async function updateRecipientAction(id: string, formData: FormData) {
  "use server";
  const data = Object.fromEntries(recipientFields.map((k) => [k, String(formData.get(k) || "").trim()])) as Record<
    (typeof recipientFields)[number],
    string
  >;
  if (recipientFields.some((k) => !data[k])) {
    redirect(`/admin/siparisler/${id}?hata=guncellenemedi&mesaj=${encodeURIComponent("Tüm alanlar dolu olmalı.")}`);
  }
  const actor = await yurticiActor();
  try {
    const before = await prisma.order.findUniqueOrThrow({ where: { id }, select: { customerName: true, customerPhone: true, shippingAddress: true, district: true, city: true } });
    await prisma.order.update({ where: { id }, data });
    const changes = recipientFields.filter((k) => before[k] !== data[k]).map((k) => `${k}: ${before[k]} -> ${data[k]}`);
    logAudit({
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "ORDER_RECIPIENT_UPDATED",
      targetType: "Order",
      targetId: id,
      detail: changes.join("; ") || "Değişiklik yok"
    });
  } catch {
    redirect(`/admin/siparisler/${id}?hata=guncellenemedi`);
  }
  redirect(`/admin/siparisler/${id}?basarili=alici-guncellendi`);
}

function hepsijetRedirect(id: string, ok: boolean, success: string, message: string): never {
  const query = ok ? `basarili=${success}` : `hata=hepsijet&mesaj=${encodeURIComponent(message)}`;
  redirect(`/admin/siparisler/${id}?${query}#kargo`);
}

async function hepsijetSendAction(id: string) {
  "use server";
  const result = await sendOrderToHepsijet(id, await yurticiActor());
  hepsijetRedirect(id, result.ok, "hepsijet-gonderildi", result.message);
}

async function hepsijetSyncAction(id: string, shipmentId: string) {
  "use server";
  const result = await syncHepsijetShipment(shipmentId, await yurticiActor());
  hepsijetRedirect(id, result.ok, "hepsijet-sorgulandi", result.message);
}

async function hepsijetCancelAction(id: string, shipmentId: string) {
  "use server";
  const result = await cancelHepsijetShipment(shipmentId, await yurticiActor());
  hepsijetRedirect(id, result.ok, "hepsijet-iptal", result.message);
}

export default async function OrderDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ basarili?: string; hata?: string; mesaj?: string; kargo?: string }>;
}) {
  const { id } = await params;
  const { basarili, hata, mesaj, kargo } = await searchParams;
  const session = await getServerSession(authOptions);
  const isAdmin = session?.user?.role === "ADMIN";
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: {
        include: {
          product: {
            include: {
              images: { orderBy: { position: "asc" }, take: 1 },
              optionImages: { orderBy: { position: "asc" }, select: { url: true, valueId: true, isCover: true } }
            }
          },
          variant: { include: { options: { include: { value: { include: { attribute: true } } } } } }
        }
      },
      shipment: true,
      coupon: { select: { code: true, name: true } },
      _count: { select: { paymentAttempts: true } }
    }
  });
  if (!order) notFound();
  const isDeleted = order.deletedAt !== null;
  const kalpCoupons = await prisma.kalpCoupon.findMany({
    where: { id: { in: order.items.flatMap((item) => (item.kalpCouponId ? [item.kalpCouponId] : [])) } },
    select: { id: true, code: true, status: true, expiresAt: true }
  });
  const kalpCouponById = new Map(kalpCoupons.map((c) => [c.id, c]));
  const kalpCouponNote = (item: (typeof order.items)[number]) => {
    const coupon = item.kalpCouponId ? kalpCouponById.get(item.kalpCouponId) : undefined;
    if (!coupon) return "";
    if (item.kalpRestoredAt) return ` · ${coupon.code} geri yüklendi (${formatDate(item.kalpRestoredAt)})`;
    const expiredOnRefund = coupon.status === "USED" && coupon.expiresAt <= new Date() && isLineFullyRefunded(item) && !wasShipped(order);
    return ` · ${coupon.code}${expiredOnRefund ? " · süresi dolduğu için geri yüklenmedi" : ""}`;
  };

  // Yalniz odenmis (Yeni asamasindaki) siparis acilinca "gorulmus" sayilir; odenmemis siparisi
  // acmak, sonradan odenirse "Yeni" dusmesini engellemesin.
  if (getOrderStage(order) === "YENI" && !isDeleted) {
    order.viewedAt = new Date();
    await prisma.order.update({ where: { id: order.id }, data: { viewedAt: order.viewedAt } });
  }
  const stage = getOrderStage(order);

  const status = order.status as OrderStatus;
  const nextStatusAction =
    status === "PENDING_PAYMENT"
      ? { label: "Ödendi Olarak İşaretle", target: "PAID" as OrderStatus }
      : status === "PAID"
        ? { label: "Hazırlanıyor Olarak İşaretle", target: "PREPARING" as OrderStatus }
        : status === "PREPARING"
          ? { label: "Kargola", target: "SHIPPED" as OrderStatus }
          : status === "SHIPPED"
            ? { label: "Teslim Edildi Olarak İşaretle", target: "DELIVERED" as OrderStatus }
            : null;
  // Odemesi iyzico ile denenmis siparis elle "Odendi" yapilamaz (sunucu da reddeder)
  const hasPaymentAttempts = order._count.paymentAttempts > 0;
  const isManualPaidAction = nextStatusAction?.target === "PAID";
  const canCancel = status !== "CANCELLED" && status !== "DELIVERED" && status !== "REFUNDED";

  const [timelineAudits, timelineEmails, failedAttempts, refunds, returnRequests] = await Promise.all([
    prisma.auditLog.findMany({
      where: { targetType: "Order", targetId: order.id },
      select: { action: true, actorEmail: true, detail: true, createdAt: true }
    }),
    // EmailLog'da siparis baglantisi yok; siparis maillerinin konusunda siparis numarasi var.
    prisma.emailLog.findMany({
      where: { subject: { contains: order.orderNumber }, createdAt: { gte: order.createdAt } },
      select: { kind: true, to: true, subject: true, sent: true, error: true, createdAt: true }
    }),
    prisma.paymentAttempt.findMany({
      where: { orderId: order.id, status: "FAILED" },
      select: { errorMessage: true, createdAt: true, completedAt: true }
    }),
    prisma.paymentRefund.findMany({
      where: { orderId: order.id },
      select: { kind: true, amountCents: true, status: true, isShipping: true, createdByEmail: true, createdAt: true }
    }),
    prisma.returnRequest.findMany({ where: { orderId: order.id }, select: { type: true, reason: true, createdAt: true } })
  ]);
  const timeline = buildOrderTimeline({
    order,
    audits: timelineAudits,
    emails: timelineEmails,
    failedAttempts,
    refunds,
    returnRequests
  });

  const yurticiMode = getYurticiMode();
  const manualShipmentForm = order.shipment ? <ManualShipmentForm orderId={order.id} shipment={order.shipment} /> : null;

  // Kargo firmasi: HEPSIJET_MODE=off iken eskisi gibi yalniz Yurtici. Aktif
  // gonderisi olan firmanin karti; yoksa ve iki entegrasyon da aciksa sekme
  // (?kargo=). Sekme secilmemisse en son kullanilan firma.
  const hepsijetMode = getHepsijetMode();
  const hjActive = order.shipment ? isHepsijetActive(order.shipment) : false;
  const ykActive = order.shipment ? isYurticiActive(order.shipment) : false;
  const showCarrierTabs = hepsijetMode !== "off" && yurticiMode !== "off" && !hjActive && !ykActive;
  const lastUsedHepsijet = !!order.shipment && (order.shipment.hjSentAt !== null || order.shipment.hjLastError !== null);
  const carrier: "yurtici" | "hepsijet" | null =
    hepsijetMode === "off"
      ? yurticiMode !== "off" ? "yurtici" : null
      : hjActive
        ? "hepsijet"
        : ykActive
          ? yurticiMode !== "off" ? "yurtici" : null
          : yurticiMode === "off"
            ? "hepsijet"
            : kargo === "hepsijet" || kargo === "yurtici"
              ? kargo
              : lastUsedHepsijet ? "hepsijet" : "yurtici";
  let hjCompany: HepsijetCompanyInfo | null = null;
  let hjCompanyError: string | null = null;
  if (carrier === "hepsijet") {
    try {
      hjCompany = getHepsijetCompanyInfo();
    } catch (error) {
      hjCompanyError = error instanceof Error ? error.message : "HepsiJET ayarları okunamadı.";
    }
  }

  return (
    <div className="max-w-5xl 2xl:max-w-[1600px]">
      <OrderFeedback basarili={basarili} hata={hata} mesaj={mesaj} />

      <div className="flex items-center justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold text-admin-text">Sipariş {order.orderNumber}</h1>
          <OrderStageBadge stage={stage} />
          {stage === "HAZIRLANACAK" && order.status === "PAID" && !isDeleted && (
            <form action={markOrderUnviewed.bind(null, order.id)}>
              <button type="submit" className="text-xs font-medium text-admin-accent hover:underline">
                Yeni olarak işaretle
              </button>
            </form>
          )}
        </div>
        <p className="text-sm text-admin-text-muted">{formatDate(order.createdAt)}</p>
      </div>

      {isDeleted && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3">
          <p className="text-sm text-red-700">
            Bu sipariş {formatDate(order.deletedAt!)} tarihinde
            {order.deletedByEmail ? ` ${order.deletedByEmail} tarafından` : ""} silindi. Aşağıdaki bilgiler salt okunur.
          </p>
          {isAdmin && <OrderRestoreButton orderId={order.id} />}
        </div>
      )}

      {order.needsAttention && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <strong>Dikkat gerekiyor:</strong> {order.attentionNote ?? "Bu siparişin ödemesinde kontrol edilmesi gereken bir durum var."}
        </div>
      )}

      <Card className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Badge tone={orderStatusTone[status]}>{orderStatusLabel[status]}</Badge>
            {order.shipment ? (
              <Badge tone={shipmentStatusTone[order.shipment.status as keyof typeof shipmentStatusTone]}>
                {shipmentStatusLabel[order.shipment.status as keyof typeof shipmentStatusLabel] ?? order.shipment.status}
              </Badge>
            ) : (
              <Badge tone="gray">Kargo Yok</Badge>
            )}
            <Badge tone={paymentStatusTone[order.paymentStatus] ?? "gray"}>
              Ödeme: {paymentStatusLabel[order.paymentStatus] ?? order.paymentStatus}
            </Badge>
            <span className="ml-2 text-lg font-semibold text-admin-text">{formatPrice(order.totalCents)}</span>
          </div>
          {!isDeleted && (
            <div className="flex items-center gap-2">
              {nextStatusAction && !(isManualPaidAction && hasPaymentAttempts) && (
                <form action={setOrderStatus.bind(null, order.id, nextStatusAction.target)}>
                  {isManualPaidAction ? (
                    <ConfirmSubmitButton
                      confirmMessage="Bu siparişin ödemesini (havale vb.) elle aldığınızı onaylıyor musunuz? İşlem denetim kaydına yazılır."
                      className="inline-flex items-center justify-center gap-2 rounded-md bg-admin-accent px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-indigo-700"
                    >
                      {nextStatusAction.label}
                    </ConfirmSubmitButton>
                  ) : (
                    <Button type="submit" variant="primary" size="sm">
                      {nextStatusAction.label}
                    </Button>
                  )}
                </form>
              )}
              {canCancel && (
                <form action={setOrderStatus.bind(null, order.id, "CANCELLED" as OrderStatus)}>
                  <Button type="submit" variant="danger" size="sm">
                    İptal Et
                  </Button>
                </form>
              )}
              {isAdmin && <OrderDeleteButton orderId={order.id} />}
            </div>
          )}
        </div>
      </Card>

      {/* Genis ekranda (2xl) Odeme, Urunler/Zaman Cizelgesi'nin yanina ayri sutuna gecer; daha darda alt alta. */}
      <div className="mt-6 grid gap-6 md:grid-cols-3 2xl:grid-cols-4">
        <div className="flex flex-col gap-6 md:col-span-2 2xl:col-span-3 2xl:grid 2xl:grid-cols-2 2xl:items-start">
          <div className="contents 2xl:flex 2xl:flex-col 2xl:gap-6">
          <Card title="Ürünler" className="order-1">
            <div className="divide-y divide-admin-border">
              {order.items.map((item) => {
                const renk = item.variant ? optionValue(item.variant, "Renk") : "";
                const beden = item.variant ? optionValue(item.variant, "Beden") : "";
                // Katalogdaki gibi: once siparisteki rengin vitrin fotografi, yoksa urunun ilk fotografi.
                const renkValueId = item.variant?.options.find((o) => o.value.attribute.isColor)?.valueId;
                const image =
                  pickCoverImage(item.product.optionImages.filter((img) => img.valueId === renkValueId))?.url ??
                  firstImageUrl(item.product);
                const detay = [
                  item.product.code && `Kod: ${item.product.code}`,
                  item.variant && `Stok kodu: ${item.variant.sku}`,
                  renk && `Renk: ${renk}`,
                  beden && `Beden: ${beden}`
                ].filter(Boolean);
                return (
                  <div key={item.id} className="flex items-center gap-3 py-3 text-sm text-admin-text first:pt-0 last:pb-0">
                    <Thumb image={image} className="h-16 w-12" />
                    <div className="min-w-0 flex-1">
                      <div>
                        {item.product.name} × {item.quantity}
                        {item.kalpCouponId && <span className="ml-2 text-xs text-admin-text-muted">Kalp Topla kuponlu{kalpCouponNote(item)}</span>}
                      </div>
                      {item.campaignOriginalUnitCents != null && (
                        <div className="mt-0.5 text-xs font-medium text-red-700">
                          {item.campaignLabel ?? "Kampanya"}: birim {formatExactPrice(item.unitPriceCents)} (normal{" "}
                          {formatExactPrice(item.campaignOriginalUnitCents)}, indirim{" "}
                          {formatExactPrice((item.campaignOriginalUnitCents - item.unitPriceCents) * item.quantity)})
                        </div>
                      )}
                      {detay.length > 0 && <div className="mt-0.5 text-xs text-admin-text-muted">{detay.join(" · ")}</div>}
                    </div>
                    <span className="shrink-0">{formatPrice(item.totalCents)}</span>
                  </div>
                );
              })}
              <div className="space-y-1 pt-3 text-sm text-admin-text">
                <div className="flex justify-between text-admin-text-muted">
                  <span>Ara Toplam</span>
                  <span>{formatPrice(order.subtotalCents)}</span>
                </div>
                {order.kalpDiscountCents > 0 && (
                  <p className="text-xs text-admin-text-muted">
                    Ara toplama {formatPrice(order.kalpDiscountCents)} Kalp Topla indirimi dahildir.
                  </p>
                )}
                {order.campaignDiscountCents > 0 && (
                  <p className="text-xs text-admin-text-muted">
                    Ara toplama {formatExactPrice(order.campaignDiscountCents)}{" "}
                    {order.items.some((i) => i.campaignLabel === YILSONU_LABEL) ? YILSONU_LABEL : "Muhteşem Kasım"} indirimi dahildir (satırlarda gösterildi).
                  </p>
                )}
                {order.discountCents > 0 && (
                  <div className="flex justify-between text-admin-text-muted">
                    <span>İndirim{order.coupon ? ` (${order.coupon.code ?? order.coupon.name ?? "Otomatik"})` : ""}</span>
                    <span>-{formatPrice(order.discountCents)}</span>
                  </div>
                )}
                {order.loyaltyDiscountCents > 0 && (
                  <div className="flex justify-between text-admin-text-muted">
                    <span>Puan İndirimi ({order.pointsRedeemed} puan)</span>
                    <span>-{formatPrice(order.loyaltyDiscountCents)}</span>
                  </div>
                )}
                <div className="flex justify-between text-admin-text-muted">
                  <span>Kargo</span>
                  <span>{order.shippingCents === 0 ? "Ücretsiz" : formatPrice(order.shippingCents)}</span>
                </div>
                <div className="flex justify-between pt-1 font-medium">
                  <span>Toplam</span>
                  <span>{formatPrice(order.totalCents)}</span>
                </div>
                {order.pointsEarned > 0 && (
                  <p className="pt-1 text-xs text-admin-text-muted">Müşteri bu siparişten {order.pointsEarned} puan kazandı.</p>
                )}
              </div>
            </div>
          </Card>

          <Card title="Zaman Çizelgesi" className="order-3">
            <ol className="space-y-4">
              {timeline.map((event, i) => (
                <li key={i} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ${
                        event.tone === "error" ? "bg-red-500" : event.tone === "mail" ? "bg-sky-500" : "bg-admin-accent"
                      }`}
                    />
                    {i < timeline.length - 1 && <span className="mt-1 h-full w-px flex-1 bg-admin-border" />}
                  </div>
                  <div className="-mt-1 min-w-0 pb-2">
                    <p className={`text-sm font-medium ${event.tone === "error" ? "text-red-700" : "text-admin-text"}`}>{event.label}</p>
                    {event.detail && <p className="break-words text-xs text-admin-text">{event.detail}</p>}
                    <p className="text-xs text-admin-text-muted">
                      {formatDate(event.date)} {formatTime(event.date)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-xs text-admin-text-muted">E-posta kayıtları 30 gün saklanır.</p>
          </Card>
          </div>

          <div className="order-2">
            <OrderPaymentCard orderId={order.id} isAdmin={isAdmin} isDeleted={isDeleted} />
          </div>
        </div>

        <div className="space-y-6">
          <Card title="Müşteri">
            <p className="text-sm text-admin-text">{order.customerName}</p>
            <p className="text-sm text-admin-text-muted">{order.customerEmail}</p>
            <p className="text-sm text-admin-text-muted">{order.customerPhone}</p>
            <p className="mt-3 text-sm text-admin-text">
              {order.shippingAddress}, {order.district} / {order.city} {order.postalCode}
            </p>
            {order.note && <p className="mt-2 text-sm italic text-admin-text-muted">Not: {order.note}</p>}
            {!isDeleted && (
              <details className="mt-4 border-t border-admin-border pt-3">
                <summary className="cursor-pointer text-sm font-medium text-admin-text">Alıcı bilgilerini düzenle</summary>
                <form action={updateRecipientAction.bind(null, order.id)} className="mt-3 space-y-2">
                  <label className="block">
                    <span className={labelClass}>Ad Soyad</span>
                    <input name="customerName" defaultValue={order.customerName} required className={`mt-1 ${inputClass}`} />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Telefon</span>
                    <input name="customerPhone" defaultValue={order.customerPhone} required className={`mt-1 ${inputClass}`} />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Adres</span>
                    <textarea name="shippingAddress" defaultValue={order.shippingAddress} required rows={2} className={`mt-1 ${inputClass}`} />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className={labelClass}>İlçe</span>
                      <input name="district" defaultValue={order.district} required className={`mt-1 ${inputClass}`} />
                    </label>
                    <label className="block">
                      <span className={labelClass}>İl</span>
                      <input name="city" defaultValue={order.city} required className={`mt-1 ${inputClass}`} />
                    </label>
                  </div>
                  <p className="text-xs text-admin-text-muted">Kargoya gönderilmiş siparişte kargo firmasındaki bilgi değişmez.</p>
                  <Button type="submit" size="sm">
                    Kaydet
                  </Button>
                </form>
              </details>
            )}
          </Card>

          <Card title="Kargo" className="scroll-mt-6" id="kargo">
            {isDeleted && order.shipment ? (
              <div className="space-y-1 text-sm text-admin-text-muted">
                <p>{order.shipment.carrier || "Kargo firması girilmemiş"}</p>
                {order.shipment.trackingCode && <p>Takip: {order.shipment.trackingCode}</p>}
                <p>
                  Durum: {shipmentStatusLabel[order.shipment.status as keyof typeof shipmentStatusLabel] ?? order.shipment.status}
                </p>
              </div>
            ) : order.shipment && carrier ? (
              <>
                {showCarrierTabs && (
                  <div className="mb-4 grid grid-cols-2 gap-1 rounded-md bg-admin-bg p-1 text-sm font-medium" role="tablist" aria-label="Kargo firması">
                    {(["yurtici", "hepsijet"] as const).map((c) => (
                      <Link
                        key={c}
                        href={`/admin/siparisler/${order.id}?kargo=${c}#kargo`}
                        role="tab"
                        aria-selected={carrier === c}
                        className={`rounded px-3 py-1.5 text-center transition-colors ${
                          carrier === c ? "bg-admin-surface text-admin-text shadow-sm" : "text-admin-text-muted hover:text-admin-text"
                        }`}
                      >
                        {c === "yurtici" ? "Yurtiçi" : "HepsiJET"}
                      </Link>
                    ))}
                  </div>
                )}
                {carrier === "hepsijet" && hepsijetMode !== "off" ? (
                  <HepsijetShipmentCard
                    order={order}
                    items={orderItemsForHj(order.items)}
                    shipment={order.shipment}
                    mode={hepsijetMode}
                    company={hjCompany}
                    companyError={hjCompanyError}
                    sendAction={hepsijetSendAction.bind(null, order.id)}
                    syncAction={hepsijetSyncAction.bind(null, order.id, order.shipment.id)}
                    cancelAction={hepsijetCancelAction.bind(null, order.id, order.shipment.id)}
                    manualForm={manualShipmentForm}
                  />
                ) : (
              <YurticiShipmentCard
                order={order}
                shipment={order.shipment}
                mode={yurticiMode}
                egress={getYurticiEgress()}
                sendAction={yurticiSendAction.bind(null, order.id)}
                syncAction={yurticiSyncAction.bind(null, order.id, order.shipment.id)}
                cancelAction={yurticiCancelAction.bind(null, order.id, order.shipment.id)}
                manualForm={manualShipmentForm}
              />
                )}
              </>
            ) : order.shipment ? (
              manualShipmentForm
            ) : (
              <p className="text-sm text-admin-text-muted">Bu siparişe ait kargo kaydı yok.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function ManualShipmentForm({
  orderId,
  shipment
}: {
  orderId: string;
  shipment: { id: string; carrier: string; trackingCode: string | null; status: string };
}) {
  return (
    <form action={updateShipmentAction.bind(null, orderId)} className="space-y-3">
      <input type="hidden" name="shipmentId" value={shipment.id} />
      <div>
        <label className={labelClass}>Kargo Firması</label>
        <input name="carrier" defaultValue={shipment.carrier} className={`mt-1 ${inputClass}`} />
      </div>
      <div>
        <label className={labelClass}>Takip Kodu</label>
        <input name="trackingCode" defaultValue={shipment.trackingCode ?? ""} className={`mt-1 ${inputClass}`} />
      </div>
      <div>
        <label className={labelClass}>Durum</label>
        <select name="status" defaultValue={shipment.status} className={`mt-1 ${inputClass}`}>
          {shipmentStatuses.map((s) => (
            <option key={s} value={s}>
              {shipmentStatusLabel[s]}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" size="sm" className="w-full justify-center">
        Kargo Bilgilerini Güncelle
      </Button>
    </form>
  );
}
