"use client";

import Link from "next/link";
import { YILSONU_NAME, YILSONU_PATH, YILSONU_PERCENT, yilsonuEndLabel, yilsonuStatusAt, type YilsonuState } from "@/lib/yilsonu";
import { formatPrice } from "@/lib/format";
import { SHIPPING_THRESHOLD_CENTS } from "@/lib/shipping";
import { useEfsaneNow, useYilsonu } from "@/components/efsane-cuma/efsane-context";
import { YILSONU_COLORS } from "./muhur";

// Yilsonu Indirimi vitrin yazilari: yalniz kampanya aktifken (tarayici saatiyle) gorunur.
// Gorsel kimlik: gece mavisi zemin + sampanya altini "%40" muhru (muhur.tsx);
// Muhtesem Kasim'in duz kirmizi bandindan bilerek farkli.

// Her sayfanin en ustunde sabit 40px serit; data-yilsonu-serit header'i 40px asagi iter
// (site-header.tsx; catalog-page, search-overlay, kalp-vitrin ayni ofseti kullanir).
export function YilsonuSerit() {
  const { active, state } = useYilsonu();
  if (!active || !state) return null;
  const end = yilsonuEndLabel(state.endsAt);
  return (
    <Link
      href={YILSONU_PATH}
      data-yilsonu-serit
      className="yilsonu-isikli fixed inset-x-0 top-0 z-[41] flex h-10 items-center justify-center gap-2 overflow-hidden whitespace-nowrap border-b-2 px-2 text-[12px] font-semibold text-white md:px-3 md:text-[14px]"
      style={{ backgroundColor: YILSONU_COLORS.night, borderColor: YILSONU_COLORS.gold }}
    >
      {/* Hafif hareket: nabiz atan altin nokta + uzerinden gecen isik (globals.css). */}
      <span aria-hidden className="yilsonu-nabiz h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: YILSONU_COLORS.champagne }} />
      <span className="md:hidden">
        Sepette %{YILSONU_PERCENT} indirim · {end}&apos;a kadar
      </span>
      <span className="hidden md:inline">
        {YILSONU_NAME}: tüm ürünlerde sepette %{YILSONU_PERCENT} indirim · {end}&apos;a kadar
      </span>
    </Link>
  );
}

// Ana sayfanin en ustundeki dar serit (header saydam: ustune biner; ust 112px = 40px serit + 72px header).
// Altindaki hero kampanya videosu (home-hero.tsx); videoyu asagi itmesin diye tek satir (kullanici istegi, 9 Aralik).
export function YilsonuAnasayfaBandi() {
  const { active, state } = useYilsonu();
  if (!active || !state) return null;
  return (
    <section
      data-nosnippet
      className="relative border-b px-5 pb-3 pt-[124px] text-white md:px-16 md:pb-4 md:pt-[128px]"
      style={{ backgroundColor: YILSONU_COLORS.night, borderColor: `${YILSONU_COLORS.gold}66` }}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
        <div className="min-w-0 md:flex md:items-baseline md:gap-5">
          <h2 className="font-campaign text-[22px] font-normal uppercase leading-none tracking-[0.5px] md:text-[30px]">Yılsonu İndirimi</h2>
          <p className="mt-1.5 text-[12px] md:mt-0 md:text-sm" style={{ color: YILSONU_COLORS.champagne }}>
            Tüm ürünlerde sepette %{YILSONU_PERCENT} indirim · {yilsonuEndLabel(state.endsAt)}&apos;a kadar
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-5">
          <Link href={YILSONU_PATH} className="hidden text-sm text-white/80 underline underline-offset-4 hover:text-white md:inline">
            Kampanya koşulları
          </Link>
          <Link
            href="/urunler"
            className="inline-flex items-center rounded-full px-4 py-2 text-xs font-semibold transition hover:bg-white md:px-6 md:py-2.5 md:text-sm"
            style={{ backgroundColor: YILSONU_COLORS.champagne, color: YILSONU_COLORS.night }}
          >
            Alışverişe başla
          </Link>
        </div>
      </div>
    </section>
  );
}

// /yilsonu-indirimi durum notu: sayfa ISR'da oldugu icin tarayici saatiyle secilir.
export function YilsonuDurum({ state }: { state: YilsonuState }) {
  const now = useEfsaneNow();
  if (now === null) return null;
  const status = yilsonuStatusAt(state, now);
  const text = status === "AKTIF" ? "Kampanya şu an geçerli." : status === "SURESI_DOLDU" ? "Kampanya sona erdi." : "Kampanya şu anda aktif değil.";
  return (
    <p className="mt-6 border px-4 py-3 text-sm font-semibold" style={{ borderColor: YILSONU_COLORS.gold, color: YILSONU_COLORS.night }}>
      {text}
    </p>
  );
}

// Anasayfadaki kayan serit (TrustMarquee) kampanya suresince bu seritle degisir:
// gece mavisi zemin, altin cizgiler, sampanya yazilar ve uzerinden gecen isik.
// fallback: kampanya kapaliyken gosterilen normal serit (sunucu bileseni).
const MARQUEE_REPEAT = 3;

export function YilsonuMarqueeVeyaVarsayilan({ children }: { children: React.ReactNode }) {
  const { active, state } = useYilsonu();
  if (!active || !state) return <>{children}</>;
  const items = [
    YILSONU_NAME,
    `Tüm ürünlerde sepette %${YILSONU_PERCENT} indirim`,
    "Kupon gerekmez, indirim sepette",
    `${yilsonuEndLabel(state.endsAt)}'a kadar`,
    `İndirim sonrası ${formatPrice(SHIPPING_THRESHOLD_CENTS)} üzeri ücretsiz kargo`
  ];
  return (
    <Link
      href={YILSONU_PATH}
      data-nosnippet
      className="yilsonu-marquee relative mb-10 block overflow-hidden border-y py-3.5 md:mb-12 md:py-4"
      style={{ backgroundColor: YILSONU_COLORS.night, borderColor: YILSONU_COLORS.gold, color: YILSONU_COLORS.champagne }}
    >
      <div className="home-marquee__track yilsonu-marquee__track flex w-max">
        {[0, 1].map((copy) => (
          <ul key={copy} aria-hidden={copy === 1 || undefined} className="flex shrink-0 items-center">
            {Array.from({ length: MARQUEE_REPEAT }, (_, r) => items.map((item) => ({ item, r }))).flat().map(({ item, r }) => (
              <li
                key={`${r}-${item}`}
                aria-hidden={r > 0 || undefined}
                className="flex items-center whitespace-nowrap text-[12px] font-semibold uppercase tracking-[0.08em] md:text-[14px]"
              >
                <span className="yilsonu-altin-yazi px-5 md:px-8">{item}</span>
                <span aria-hidden="true" className="text-[13px] md:text-[15px]" style={{ color: YILSONU_COLORS.gold }}>
                  ✦
                </span>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </Link>
  );
}
