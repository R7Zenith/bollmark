// Yilsonu Indirimi (docs/reklam/yilsonu-indirimi.md): tum urunlerde net %40.
// Kendiliginden baslamaz; /admin/yilsonu-indirimi'nde "Aktif Et" ile baslar,
// bitis aninda ya da "Durdur" ile kapanir. Saf fonksiyonlar: istemci (vitrin,
// serit, izleme) ve sunucu (price-cart, akislar, JSON-LD) kullanir.
// DB/ortam okumasi yilsonu-server.ts'te.

import type { EfsaneAssignment, EfsaneLine } from "@/lib/efsane-cuma";

export const YILSONU_NAME = "Yılsonu İndirimi";
// Siparis satiri etiketi (OrderItem.campaignLabel) ve sepet ozet satiri.
export const YILSONU_LABEL = "Yılsonu İndirimi";
export const YILSONU_PATH = "/yilsonu-indirimi";
export const YILSONU_PERCENT = 40;
// Istanbul saatiyle 31 Aralik 2026 23:59 (dakikanin sonuna kadar).
export const YILSONU_DEFAULT_END = new Date("2026-12-31T23:59:59+03:00");

export const YILSONU_COMBINE_NOTE =
  "Yılsonu İndirimi ile Kalp Topla kuponu birlikte kullanılamaz; sana daha avantajlı olan uygulandı.";
export const YILSONU_CODE_NOTE = "Yılsonu İndirimi boyunca kupon kodu kullanılamaz.";
export const YILSONU_KALP_PAUSE_NOTE = "Kalp Topla, Yılsonu İndirimi boyunca ara verdi. Kampanya bitince kaldığın yerden devam ediyor.";

// active: admin anahtari. startedAt: son "Aktif Et" ani. ISO metinler (ISR'a gomulur).
export type YilsonuState = { active: boolean; startedAt: string | null; endsAt: string };

export type YilsonuStatus = "KAPALI" | "AKTIF" | "SURESI_DOLDU";

export function yilsonuStatusAt(state: YilsonuState, now: Date | number): YilsonuStatus {
  const t = typeof now === "number" ? now : now.getTime();
  if (!state.active || !state.startedAt) return "KAPALI";
  if (t > new Date(state.endsAt).getTime()) return "SURESI_DOLDU";
  return t >= new Date(state.startedAt).getTime() ? "AKTIF" : "KAPALI";
}

export function yilsonuActiveAt(state: YilsonuState | null | undefined, now: Date | number): boolean {
  return !!state && yilsonuStatusAt(state, now) === "AKTIF";
}

// Indirimli birim fiyat: x 0,60, kurus hassasiyetinde (kurusun alti yoksa yuvarlama yok).
export function yilsonuUnitCents(unitCents: number): number {
  return Math.round((unitCents * (100 - YILSONU_PERCENT)) / 100);
}

// Sepetteki her adet indirimli (Efsane ile ayni atama bicimi: price-cart, splitOrderItems).
export function assignYilsonu(lines: EfsaneLine[]): EfsaneAssignment[] {
  return lines
    .map((line) => ({
      variantId: line.variantId,
      count: line.quantity,
      unitCents: yilsonuUnitCents(line.unitCents),
      originalUnitCents: line.unitCents
    }))
    .filter((a) => a.count > 0 && a.unitCents < a.originalUnitCents);
}

// Vitrin/akis/JSON-LD fiyati: eski fiyat = indirimden onceki satis fiyati.
export type DisplayPrice = { finalPriceCents: number; originalPriceCents: number | null; badgePercent: number | null };

export function withYilsonuPrice<T extends DisplayPrice>(price: T, active: boolean): T {
  if (!active) return price;
  return {
    ...price,
    finalPriceCents: yilsonuUnitCents(price.finalPriceCents),
    originalPriceCents: price.finalPriceCents,
    badgePercent: YILSONU_PERCENT
  };
}

// "31 Aralık 23:59"
export function yilsonuEndLabel(endsAt: string): string {
  const d = new Date(endsAt);
  const day = d.toLocaleDateString("tr-TR", { day: "numeric", month: "long", timeZone: "Europe/Istanbul" });
  const time = d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
  return `${day} ${time}`;
}

// Merchant akisi: "2026-12-05T10:00+03:00/2026-12-31T23:59+03:00"
export function istanbulIsoMinute(iso: string): string {
  return `${new Date(new Date(iso).getTime() + 3 * 60 * 60 * 1000).toISOString().slice(0, 16)}+03:00`;
}
