import { formatExactPrice } from "@/lib/format";
import { EFSANE_RED, EFSANE_SINGLE_ITEM_NOTE } from "@/lib/efsane-cuma";
import { YILSONU_PERCENT } from "@/lib/yilsonu";
import type { EfsanePreview } from "@/components/coupon-field";

// Sepet ve odeme ozetindeki kampanya satiri (Efsane Cuma ya da Yilsonu Indirimi),
// satir bazli indirim ve notlar. Satir adi sunucudan gelir (price-cart campaignLabel).

export function efsaneLineDiscountCents(variantId: string, efsane: EfsanePreview | undefined): number {
  const line = efsane?.lines.find((l) => l.variantId === variantId);
  return line ? (line.originalUnitCents - line.unitCents) * line.count : 0;
}

// Yilsonu satiri mi: fiyat duzeni degisir (ustte cizili ana fiyat, etiket satirinda indirimli fiyat).
export function isYilsonuLine(variantId: string, efsane: EfsanePreview | undefined): boolean {
  return efsane?.kind === "yilsonu" && efsane.lines.some((l) => l.variantId === variantId);
}

// netCents: Yilsonu satirinda indirimli satir tutari, etiketle ayni satirda sagda ayni kirmizi/kalinlikta.
export function EfsaneSatirEtiketi({ variantId, efsane, netCents }: { variantId: string; efsane: EfsanePreview | undefined; netCents?: number }) {
  const line = efsane?.lines.find((l) => l.variantId === variantId);
  if (!line) return null;
  if (efsane?.kind === "yilsonu") {
    return (
      <div className="mt-1 flex items-baseline justify-between gap-3 text-xs font-bold text-badge-sale">
        <span className="underline decoration-2 underline-offset-[3px]">SEPETTE %{YILSONU_PERCENT} İNDİRİM</span>
        {netCents !== undefined && <span className="shrink-0 text-base leading-none">{formatExactPrice(netCents)}</span>}
      </div>
    );
  }
  return (
    <p className="mt-1 text-xs font-semibold" style={{ color: EFSANE_RED }}>
      {line.count} adet 2. ürün olarak {formatExactPrice(line.unitCents)}
    </p>
  );
}

// Sepet cekmecesi satir tutari icin: kampanyali adetlerin tum indirimi (kampanya +
// otomatik kampanya payi; liste fiyati - odenen birim). Sepet/odeme sayfalarinda
// otomatik pay lineDiscounts'tan ayrica gelir, orada efsaneLineDiscountCents kullanilir.
export function efsaneLineTotalDiscountCents(line: { variantId: string; priceCents: number }, efsane: EfsanePreview | undefined): number {
  const unit = efsane?.lines.find((l) => l.variantId === line.variantId);
  return unit ? (line.priceCents - unit.unitCents) * unit.count : 0;
}

export function EfsaneOzetSatiri({ efsane }: { efsane: EfsanePreview | undefined }) {
  if (!efsane || efsane.discountCents <= 0) return null;
  return (
    <div className="flex items-center justify-between text-sm font-semibold" style={{ color: EFSANE_RED }}>
      <span>{efsane.label}</span>
      <span>−{formatExactPrice(efsane.discountCents)}</span>
    </div>
  );
}

export function EfsaneSepetNotu({ efsane, itemCount }: { efsane: EfsanePreview | undefined; itemCount: number }) {
  if (!efsane?.active) return null;
  const notes = [efsane.combineNote, efsane.kind === "efsane" && itemCount === 1 ? EFSANE_SINGLE_ITEM_NOTE : null].filter(Boolean);
  if (notes.length === 0) return null;
  return (
    <div className="space-y-1 border px-4 py-3 text-sm" style={{ borderColor: EFSANE_RED, color: EFSANE_RED }}>
      {notes.map((note) => (
        <p key={note}>{note}</p>
      ))}
    </div>
  );
}
