// Siparisin admin panelde gosterilen tek "Asama"si - mevcut alanlardan turetilir
// (status, paymentStatus, paidAt, viewedAt, paymentExpiresAt, shipment.status),
// semada ayri bir alan yok. Bkz. SIPARIS_DURUM_NETLESTIRME_PLANI.md bolum 2 (docs/planlar/arsiv).
// getOrderStage (saf fonksiyon) ile orderStageWhere (Prisma karsiligi) ayni kurallari,
// ayni oncelik sirasiyla uygular; asamalar birbirini dislar.
import type { Prisma } from "@/generated/prisma/client";
import type { BadgeTone } from "@/components/admin/badge";
import { formatRelativeTime } from "@/lib/format";

export const orderStages = [
  "KONTROL",
  "IPTAL_IADE",
  "ODEME_YARIM",
  "ODEME_BEKLIYOR",
  "TESLIM",
  "KARGODA",
  "YENI",
  "HAZIRLANACAK"
] as const;
export type OrderStage = (typeof orderStages)[number];

export const orderStageLabel: Record<OrderStage, string> = {
  KONTROL: "Ödeme incelemede",
  IPTAL_IADE: "İptal / İade",
  ODEME_YARIM: "Ödeme yarım kaldı",
  ODEME_BEKLIYOR: "Ödeme bekliyor",
  TESLIM: "Teslim edildi",
  KARGODA: "Kargoda",
  YENI: "Yeni",
  HAZIRLANACAK: "Hazırlanacak"
};

export const orderStageTone: Record<OrderStage, BadgeTone> = {
  KONTROL: "purple",
  IPTAL_IADE: "red-muted",
  ODEME_YARIM: "gray-muted",
  ODEME_BEKLIYOR: "outline",
  TESLIM: "green-muted",
  KARGODA: "indigo",
  YENI: "emerald-solid",
  HAZIRLANACAK: "amber"
};

/** Odemesi tamamlanmamis asamalar: sayilara ve "yeni" rozetlerine girmez. */
export const UNPAID_STAGES: OrderStage[] = ["ODEME_BEKLIYOR", "ODEME_YARIM"];

export interface OrderStageInput {
  status: string;
  paymentStatus: string;
  paidAt: Date | string | null;
  viewedAt: Date | string | null;
  paymentExpiresAt: Date | string | null;
  shipment: { status: string; carrier?: string | null; trackingCode?: string | null } | null;
}

const ACTIVE_STATUSES = ["PAID", "PREPARING", "SHIPPED", "DELIVERED"];
const IN_TRANSIT_SHIPMENT = ["KARGOYA_VERILDI", "DAGITIMDA"];

export function getOrderStage(order: OrderStageInput, now: Date = new Date()): OrderStage {
  const { status, paymentStatus, paidAt } = order;
  const shipmentStatus = order.shipment?.status ?? null;

  if (paymentStatus === "REVIEW") return "KONTROL";
  if (status === "REFUNDED" || paymentStatus === "REFUNDED" || (status === "CANCELLED" && paidAt)) return "IPTAL_IADE";
  if (status === "CANCELLED") return "ODEME_YARIM";
  if (status === "PENDING_PAYMENT") {
    const expired = order.paymentExpiresAt !== null && new Date(order.paymentExpiresAt).getTime() < now.getTime();
    return paymentStatus === "FAILED" || expired ? "ODEME_YARIM" : "ODEME_BEKLIYOR";
  }
  if (status === "DELIVERED" || shipmentStatus === "TESLIM_EDILDI") return "TESLIM";
  if (status === "SHIPPED" || (shipmentStatus !== null && IN_TRANSIT_SHIPMENT.includes(shipmentStatus))) return "KARGODA";
  if (status === "PAID" && order.viewedAt === null) return "YENI";
  return "HAZIRLANACAK";
}

/** Rozetin altindaki kucuk gri metin: odeme / kargo ayrintisi. */
// omitTracking: kargo firmasi/takip no ayrica gosterilirken (siparis listesindeki kargo kutusu) metinde tekrar yazilmaz.
export function orderStageHint(order: OrderStageInput, now: Date = new Date(), { omitTracking = false } = {}): string {
  const stage = getOrderStage(order, now);
  const shipment = order.shipment;
  const tracking = shipment ? [shipment.carrier, shipment.trackingCode].filter(Boolean).join(" ") : "";
  if (omitTracking && tracking) {
    if (stage === "KARGODA" || stage === "TESLIM") return "";
    if (stage === "YENI" || stage === "HAZIRLANACAK") return order.paymentStatus === "PARTIALLY_REFUNDED" ? "Kısmi iade" : "Ödendi";
  }

  switch (stage) {
    case "KONTROL":
      return "iyzico ödemeyi inceliyor";
    case "IPTAL_IADE":
      return order.status === "CANCELLED" ? "İptal (ödenmişti)" : "İade edildi";
    case "ODEME_YARIM":
      if (order.paymentStatus === "FAILED") return "Kart reddedildi";
      if (order.status === "PENDING_PAYMENT" && order.paymentExpiresAt)
        return `Süresi doldu, ${formatRelativeTime(order.paymentExpiresAt, now)}`;
      return "Ödenmeden kapandı";
    case "ODEME_BEKLIYOR":
      return order.paymentExpiresAt ? `Süre ${formatRelativeTime(order.paymentExpiresAt, now)} doluyor` : "Ödeme ekranında";
    case "TESLIM":
    case "KARGODA":
      return tracking || "Takip no yok";
    default: {
      const paid = order.paymentStatus === "PARTIALLY_REFUNDED" ? "Kısmi iade" : "Ödendi";
      return `${paid} · ${shipment ? tracking || "Kargo hazırlanıyor" : "Kargo yok"}`;
    }
  }
}

// --- Prisma karsiliklari (sekme sayilari, filtre, dashboard) ---
// NOT ile null karsilastirma SQL'de beklenmedik sonuc verdigi icin her asama
// pozitif kosullarla, getOrderStage'deki sirayla dislanarak yazildi.

const NOT_REVIEW_OR_REFUNDED: Prisma.OrderWhereInput = { paymentStatus: { notIn: ["REVIEW", "REFUNDED"] } };
const ACTIVE: Prisma.OrderWhereInput = { status: { in: ACTIVE_STATUSES }, ...NOT_REVIEW_OR_REFUNDED };
// Teslim/kargoda degil: kargo kaydi yok ya da durumu ne teslim ne yolda
const NOT_SHIPPED_YET: Prisma.OrderWhereInput = {
  status: { in: ["PAID", "PREPARING"] },
  OR: [{ shipment: null }, { shipment: { status: { notIn: ["TESLIM_EDILDI", ...IN_TRANSIT_SHIPMENT] } } }]
};

export function orderStageWhere(stage: OrderStage, now: Date = new Date()): Prisma.OrderWhereInput {
  switch (stage) {
    case "KONTROL":
      return { paymentStatus: "REVIEW" };
    case "IPTAL_IADE":
      return {
        paymentStatus: { not: "REVIEW" },
        OR: [{ status: "REFUNDED" }, { paymentStatus: "REFUNDED" }, { status: "CANCELLED", paidAt: { not: null } }]
      };
    case "ODEME_YARIM":
      return {
        ...NOT_REVIEW_OR_REFUNDED,
        OR: [
          { status: "CANCELLED", paidAt: null },
          { status: "PENDING_PAYMENT", OR: [{ paymentStatus: "FAILED" }, { paymentExpiresAt: { lt: now } }] }
        ]
      };
    case "ODEME_BEKLIYOR":
      return {
        status: "PENDING_PAYMENT",
        paymentStatus: { notIn: ["REVIEW", "REFUNDED", "FAILED"] },
        OR: [{ paymentExpiresAt: null }, { paymentExpiresAt: { gte: now } }]
      };
    case "TESLIM":
      return { AND: [ACTIVE, { OR: [{ status: "DELIVERED" }, { shipment: { status: "TESLIM_EDILDI" } }] }] };
    case "KARGODA":
      return {
        AND: [
          ACTIVE,
          { status: { not: "DELIVERED" } },
          {
            OR: [
              { status: "SHIPPED", OR: [{ shipment: null }, { shipment: { status: { not: "TESLIM_EDILDI" } } }] },
              { shipment: { status: { in: IN_TRANSIT_SHIPMENT } } }
            ]
          }
        ]
      };
    case "YENI":
      return { AND: [NOT_REVIEW_OR_REFUNDED, NOT_SHIPPED_YET, { status: "PAID", viewedAt: null }] };
    case "HAZIRLANACAK":
      return {
        AND: [
          NOT_REVIEW_OR_REFUNDED,
          NOT_SHIPPED_YET,
          { OR: [{ status: "PREPARING" }, { status: "PAID", viewedAt: { not: null } }] }
        ]
      };
  }
}

export function orderStagesWhere(stages: OrderStage[], now: Date = new Date()): Prisma.OrderWhereInput {
  return { OR: stages.map((stage) => orderStageWhere(stage, now)) };
}

/** "Gercek siparis": odenmis (yeni, hazirlanacak, kargoda, teslim, iptal/iade). Odeme bekleyen,
 * yarim kalan ve incelemedeki siparisler haric - dashboard ve ozet kartlari bunu sayar. */
// Bu asamalarin hicbiri saate bagli degil, sabit olarak tutulabilir.
export const PAID_ORDER_WHERE: Prisma.OrderWhereInput = orderStagesWhere(["IPTAL_IADE", "TESLIM", "KARGODA", "YENI", "HAZIRLANACAK"]);
