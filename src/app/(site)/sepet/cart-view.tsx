"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, Trash2, Truck } from "lucide-react";
import { useCart } from "@/lib/cart";
import { formatExactPrice, formatPrice } from "@/lib/format";
import { EfsaneOzetSatiri, EfsaneSatirEtiketi, EfsaneSepetNotu, efsaneLineDiscountCents, isYilsonuLine } from "@/components/efsane-cuma/sepet";
import { DISPATCH_TEXT, SHIPPING_THRESHOLD_CENTS, shippingFeeSummary } from "@/lib/shipping";
import { CouponField, type CouponResult } from "@/components/coupon-field";
import { KalpSatirKontrolu, KalpSepetKutusu, kalpLineCents } from "@/components/kalp-topla/kalp-sepet";
import { CartNotices } from "@/components/cart-notices";
import { CartLineLink } from "@/components/cart-line-link";
import { trackViewCart } from "@/lib/meta/track";

export default function CartView({ defaultShippingCents }: { defaultShippingCents: number }) {
  const { lines, removeLine, updateQuantity, totalCents, totalCount, hasBlockingIssues } = useCart();
  const [coupon, setCoupon] = useState<CouponResult>(null);
  const discountCents = coupon?.discountCents ?? 0;
  const bundleDiscountCents = coupon?.bundleDiscountCents ?? 0;
  const kalpDiscountCents = coupon?.kalpDiscountCents ?? 0;
  const kalp = coupon?.kalp;
  const efsane = coupon?.efsane;
  const efsaneDiscountCents = efsane?.discountCents ?? 0;
  const couponLineDiscounts = new Map((coupon?.lineDiscounts ?? []).map((d) => [d.variantId, d.discountCents]));

  // GA4 view_cart: sayfa basina bir kez, sepet (localStorage) yuklenince.
  const cartTracked = useRef(false);
  useEffect(() => {
    if (cartTracked.current || lines.length === 0) return;
    cartTracked.current = true;
    trackViewCart(lines);
  }, [lines]);

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-24 text-center">
        <p className="text-[48px] font-normal leading-[48px] sm:text-[61px] sm:leading-[61px]">
          Biraz <em className="font-accent text-[58px] italic font-normal sm:text-[73.2px]">boş</em> görünüyor
        </p>
        <p className="mt-3 text-sm text-ink/60">Sepetiniz şu anda boş.</p>
        <Link
          href="/urunler"
          className="mt-8 inline-flex h-[44px] items-center justify-center rounded-[50px] border border-ink px-8 text-[10px] uppercase tracking-[1px] text-ink transition duration-300 hover:bg-ink hover:text-cream"
        >
          Alışverişe Başla
        </Link>
      </div>
    );
  }

  // Kargo esigi indirimler dusuldukten sonraki tutara bakar (sunucu ile ayni, lib/shipping.ts).
  const payableCents = totalCents - kalpDiscountCents - bundleDiscountCents - discountCents - efsaneDiscountCents;
  const remainingForFreeShippingCents = Math.max(0, SHIPPING_THRESHOLD_CENTS - payableCents);
  const shippingProgressPercent = Math.min(100, (payableCents / SHIPPING_THRESHOLD_CENTS) * 100);
  const checkoutDisabled = hasBlockingIssues;

  return (
    <div className="mx-auto max-w-[1680px] px-6 py-12 lg:px-9">
      <p className="text-center text-[10px] uppercase tracking-[1px] text-ink">
        <Link href="/" className="hover:text-clay">
          Ana Sayfa
        </Link>{" "}
        / Sepetim
      </p>

      <div className="mt-4 flex items-center justify-between">
        <h1 className="text-[36px] font-normal leading-[36px] tracking-[-1.44px]">
          Sepetim <span className="align-top text-[21px] leading-[21px] tracking-[-0.84px]">{totalCount}</span>
        </h1>
        <Link href="/urunler" className="hidden text-[10px] uppercase tracking-[1px] text-ink hover:text-clay lg:block">
          Alışverişe Devam Et
        </Link>
      </div>

      <div className="mt-6 empty:hidden">
        <CartNotices />
      </div>

      <div className="mt-6 empty:hidden">
        <EfsaneSepetNotu efsane={efsane} itemCount={totalCount} />
      </div>

      <div className="mt-6 empty:hidden">
        <KalpSepetKutusu kalp={kalp} />
      </div>

      <div className="mt-8 lg:flex lg:items-start lg:gap-16">
        <div className="lg:min-w-0 lg:flex-1">
          <div className="hidden grid-cols-[2fr_1fr_1fr_1fr] gap-4 border-b border-line pb-2.5 text-[10px] uppercase tracking-[1px] text-ink lg:grid">
            <span>Ürün</span>
            <span>Fiyat</span>
            <span>Adet</span>
            <span className="text-right">Toplam</span>
          </div>

          <div>
            {lines.map((line) => {
              // Manuel indirim (compareAtCents) varsa satir bazinda oncelikli -
              // sunucu tarafinda ikisi zaten asla ayni anda pozitif olmuyor.
              const lineCouponDiscountCents = line.compareAtCents ? 0 : (couponLineDiscounts.get(line.variantId) ?? 0);
              const lineTotalCents = line.priceCents * line.quantity;
              const lineNetTotalCents =
                kalpLineCents(line, kalp) - lineCouponDiscountCents - efsaneLineDiscountCents(line.variantId, efsane);
              const hasLineDiscount = Boolean(line.compareAtCents) || lineNetTotalCents < lineTotalCents;
              const yilsonuLine = isYilsonuLine(line.variantId, efsane);

              const quantityControl = (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 rounded border border-line px-2">
                    <button
                      type="button"
                      onClick={() => updateQuantity(line.variantId, line.quantity - 1)}
                      disabled={line.quantity <= 1}
                      aria-label="Adedi azalt"
                      className="flex h-5 w-5 items-center justify-center disabled:opacity-30"
                    >
                      <Minus size={12} strokeWidth={1} />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={line.stock}
                      value={line.quantity}
                      onChange={(e) => updateQuantity(line.variantId, Number(e.target.value))}
                      className="w-7 appearance-none border-none bg-transparent text-center text-xs focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                    <button
                      type="button"
                      onClick={() => updateQuantity(line.variantId, line.quantity + 1)}
                      disabled={line.stock !== undefined && line.quantity >= line.stock}
                      aria-label="Adedi artır"
                      className="flex h-5 w-5 items-center justify-center disabled:opacity-30"
                    >
                      <Plus size={12} strokeWidth={1} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeLine(line.variantId)}
                    aria-label="Kaldır"
                    className="p-1 text-ink/50 hover:text-clay"
                  >
                    <Trash2 size={18} strokeWidth={1.5} />
                  </button>
                </div>
              );

              return (
                <div key={line.variantId} className="border-b border-line last:border-b-0">
                  {/* Mobil kart */}
                  <div className="flex gap-4 py-6 lg:hidden">
                    <CartLineLink line={line} className={`relative block h-28 w-24 flex-shrink-0 overflow-hidden ${line.greyBackdrop ? "bg-image-bg" : "bg-line"}`}>
                      <Image
                        src={line.image}
                        alt={line.name}
                        fill
                        sizes="96px"
                        className={line.greyBackdrop ? "object-cover mix-blend-multiply" : "object-cover"}
                      />
                    </CartLineLink>
                    <div className="flex flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.24px]"><CartLineLink line={line} className="hover:underline">{line.name}</CartLineLink></p>
                          <p className="mt-1 text-xs text-ink/75">
                            {line.color} · {line.size}
                          </p>
                        </div>
                        {yilsonuLine ? (
                          // Yilsonu: ana fiyat ustte cizili; indirimli tutar etiket satirinda.
                          <p className="shrink-0 text-xs text-ink/40 line-through">{formatPrice(lineTotalCents)}</p>
                        ) : (
                          <div className="shrink-0 text-right">
                            <p className={`text-sm font-medium ${hasLineDiscount ? "text-sale" : ""}`}>
                              {formatExactPrice(lineNetTotalCents)}
                            </p>
                            {hasLineDiscount && (
                              <p className="text-xs text-ink/40 line-through">{formatPrice(lineTotalCents)}</p>
                            )}
                          </div>
                        )}
                      </div>
                      <KalpSatirKontrolu line={line} kalp={kalp} />
                      <EfsaneSatirEtiketi
                        variantId={line.variantId}
                        efsane={efsane}
                        netCents={yilsonuLine ? lineNetTotalCents : undefined}
                      />
                      <div className="mt-3">{quantityControl}</div>
                    </div>
                  </div>

                  {/* Masaüstü satırı */}
                  <div className="hidden py-6 lg:grid lg:grid-cols-[2fr_1fr_1fr_1fr] lg:items-center lg:gap-4">
                    <div className="flex gap-4">
                      <CartLineLink line={line} className={`relative block h-28 w-24 flex-shrink-0 overflow-hidden ${line.greyBackdrop ? "bg-image-bg" : "bg-line"}`}>
                        <Image
                          src={line.image}
                          alt={line.name}
                          fill
                          sizes="96px"
                          className={line.greyBackdrop ? "object-cover mix-blend-multiply" : "object-cover"}
                        />
                      </CartLineLink>
                      <div className="flex flex-col justify-center">
                        <p className="text-xs font-semibold uppercase tracking-[0.24px]"><CartLineLink line={line} className="hover:underline">{line.name}</CartLineLink></p>
                        <p className="mt-1 text-xs text-ink/75">
                          {line.color} · {line.size}
                        </p>
                        <KalpSatirKontrolu line={line} kalp={kalp} />
                        <EfsaneSatirEtiketi variantId={line.variantId} efsane={efsane} />
                      </div>
                    </div>
                    <p className={`text-sm ${hasLineDiscount ? "text-sale" : ""}`}>{formatPrice(line.priceCents)}</p>
                    {quantityControl}
                    {yilsonuLine ? (
                      // Yilsonu: ustte cizili ana fiyat, altta etiketle ayni kirmizi/kalin indirimli tutar.
                      <div className="text-right">
                        <p className="text-xs text-ink/40 line-through">{formatPrice(lineTotalCents)}</p>
                        <p className="mt-1 text-base font-bold text-badge-sale">{formatExactPrice(lineNetTotalCents)}</p>
                      </div>
                    ) : (
                      <div className="text-right">
                        <p className={`text-sm font-medium ${hasLineDiscount ? "text-sale" : ""}`}>
                          {formatExactPrice(lineNetTotalCents)}
                        </p>
                        {hasLineDiscount && (
                          <p className="text-xs text-ink/40 line-through">
                            {formatPrice(line.compareAtCents ? line.compareAtCents * line.quantity : lineTotalCents)}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-8 border-t border-line pt-6 lg:hidden">
            <Link href="/urunler" className="text-[10px] uppercase tracking-[1px] text-ink hover:text-clay">
              Alışverişe Devam Et
            </Link>
          </div>
        </div>

        <div className="mt-10 bg-ink/5 p-8 lg:mt-0 lg:w-[432px] lg:shrink-0">
          <div className="mb-8">
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-xs text-ink">
                <Truck size={14} strokeWidth={1.5} />
                {remainingForFreeShippingCents > 0
                  ? `Ücretsiz kargo için ${formatPrice(remainingForFreeShippingCents)} daha harcayın`
                  : "Ücretsiz kargo kazandınız"}
              </p>
              <span className="flex shrink-0 items-center gap-2">
                <Image src="/shipping/yurtici-kargo.svg" alt="Yurtiçi Kargo" width={178} height={44} unoptimized className="h-4 w-auto" />
                <Image src="/shipping/hepsijet.png" alt="HepsiJET" width={622} height={132} unoptimized className="h-3.5 w-auto" />
              </span>
            </div>
            <div className="mt-2 h-[2px] w-full bg-transparent">
              <div className="h-full bg-stone transition-all" style={{ width: `${shippingProgressPercent}%` }} />
            </div>
          </div>

          <CouponField onDiscountChange={setCoupon} />

          <div className="mt-6 space-y-2 border-t border-line pt-6">
            <div className="flex items-center justify-between text-base">
              <span>Ara Toplam</span>
              <span>{formatPrice(totalCents)}</span>
            </div>
            {kalpDiscountCents > 0 && (
              <div className="flex items-center justify-between text-sm text-clay">
                <span>Kalp Topla indirimi</span>
                <span>-{formatPrice(kalpDiscountCents)}</span>
              </div>
            )}
            <EfsaneOzetSatiri efsane={efsane} />
            {bundleDiscountCents > 0 && (
              <div className="flex items-center justify-between text-sm text-clay">
                <span>Bundle İndirimi</span>
                <span>-{formatPrice(bundleDiscountCents)}</span>
              </div>
            )}
            {discountCents > 0 && (
              <div className="flex items-center justify-between text-sm text-clay">
                <span>{coupon?.appliedName ? `İndirim (${coupon.appliedName})` : "İndirim"}</span>
                <span>-{formatPrice(discountCents)}</span>
              </div>
            )}
            <p className="pt-1 text-xs text-ink/60">
              Vergiler dahildir. {shippingFeeSummary(defaultShippingCents)} {DISPATCH_TEXT}
            </p>
            <div className="flex items-center justify-between border-t border-line pt-4">
              <span className="text-lg">Toplam</span>
              <span className="text-lg font-medium">{formatExactPrice(payableCents)}</span>
            </div>
          </div>

          {checkoutDisabled ? (
            <span
              aria-disabled="true"
              className="mt-6 flex h-11 w-full cursor-not-allowed items-center justify-center rounded-full bg-ink text-[10px] uppercase tracking-[1px] text-cream opacity-50"
            >
              Ödemeye Geç
            </span>
          ) : (
            <Link
              href="/odeme"
              className="mt-6 flex h-11 w-full items-center justify-center rounded-full bg-ink text-[10px] uppercase tracking-[1px] text-cream transition duration-300 hover:bg-clay"
            >
              Ödemeye Geç
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
