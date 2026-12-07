// Siparişler sayfası (liste, sekme rozetleri, CSV dışa aktarma) ile paylaşılan
// filtre mantığı - tekrarı önlemek için tek yerde tutuluyor.
import type { Prisma } from "@/generated/prisma/client";
import type { DateRange } from "@/lib/order-period";
import { orderStagesWhere, type OrderStage } from "@/lib/order-stage";

export type OrderTabKey = "yeni" | "hazirlanacak" | "kargoda" | "teslim" | "odenmeyen" | "iptal" | "tumu";

export const orderTabs: { value: OrderTabKey; label: string }[] = [
  { value: "yeni", label: "Yeni" },
  { value: "hazirlanacak", label: "Hazırlanacak" },
  { value: "kargoda", label: "Kargoda" },
  { value: "teslim", label: "Teslim edildi" },
  { value: "odenmeyen", label: "Ödenmeyen" },
  { value: "iptal", label: "İptal/İade" },
  { value: "tumu", label: "Tümü" }
];

// "Tümü" odenmemis siparisleri icermez (gercek siparisler + odemesi incelemede olanlar).
export const tabStages: Record<OrderTabKey, OrderStage[]> = {
  yeni: ["YENI"],
  hazirlanacak: ["HAZIRLANACAK"],
  kargoda: ["KARGODA"],
  teslim: ["TESLIM"],
  odenmeyen: ["ODEME_BEKLIYOR", "ODEME_YARIM"],
  iptal: ["IPTAL_IADE"],
  tumu: ["KONTROL", "IPTAL_IADE", "TESLIM", "KARGODA", "YENI", "HAZIRLANACAK"]
};

// Eski sekme adresleri (yer imleri, eski linkler) bozulmasin.
const legacyTabs: Record<string, OrderTabKey> = { odenmedi: "odenmeyen", acik: "tumu", kapatildi: "teslim" };

export function resolveTab(sekme: string | undefined): OrderTabKey {
  if (!sekme) return "tumu";
  if (orderTabs.some((tab) => tab.value === sekme)) return sekme as OrderTabKey;
  return legacyTabs[sekme] ?? "tumu";
}

/** "Ödenmeyen" sekmesindeki alt filtre: bekleyen / yarım kalan */
export type UnpaidSubFilter = "bekleyen" | "yarim";

export function resolveUnpaidSubFilter(odeme: string | undefined): UnpaidSubFilter | undefined {
  return odeme === "bekleyen" || odeme === "yarim" ? odeme : undefined;
}

export interface OrderFilterParams {
  q?: string;
  durum?: string;
  kargoDurum?: string;
  dateRange?: DateRange;
  sekme?: OrderTabKey;
  /** Yalnız "odenmeyen" sekmesinde geçerli */
  odeme?: UnpaidSubFilter;
  /** true ise yalnizca odeme tarafinda dikkat gerektiren (needsAttention) siparisler */
  dikkat?: boolean;
  now?: Date;
}

function stagesFor(sekme: OrderTabKey, odeme: UnpaidSubFilter | undefined): OrderStage[] {
  if (sekme === "odenmeyen" && odeme) return [odeme === "bekleyen" ? "ODEME_BEKLIYOR" : "ODEME_YARIM"];
  return tabStages[sekme];
}

export function buildOrdersWhere({ q, durum, kargoDurum, dateRange, sekme, odeme, dikkat, now }: OrderFilterParams): Prisma.OrderWhereInput {
  const conditions: Prisma.OrderWhereInput[] = [];
  if (durum) conditions.push({ status: durum });
  if (sekme) conditions.push(orderStagesWhere(stagesFor(sekme, odeme), now));

  return {
    deletedAt: null,
    ...(dikkat ? { needsAttention: true } : {}),
    ...(q
      ? {
          OR: [
            { orderNumber: { contains: q, mode: "insensitive" as const } },
            { customerName: { contains: q, mode: "insensitive" as const } },
            { customerEmail: { contains: q, mode: "insensitive" as const } }
          ]
        }
      : {}),
    ...(conditions.length ? { AND: conditions } : {}),
    ...(kargoDurum === "YOK" ? { shipment: null } : kargoDurum ? { shipment: { status: kargoDurum } } : {}),
    ...(dateRange?.start || dateRange?.end
      ? { createdAt: { gte: dateRange.start, lte: dateRange.end } }
      : {})
  };
}
