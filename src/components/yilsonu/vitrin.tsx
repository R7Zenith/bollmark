"use client";

import Link from "next/link";
import { YILSONU_NAME, YILSONU_PATH, YILSONU_PERCENT, yilsonuEndLabel, yilsonuStatusAt, type YilsonuState } from "@/lib/yilsonu";
import { CampaignCountdown } from "@/components/home/campaign-countdown";
import { formatPrice } from "@/lib/format";
import { SHIPPING_THRESHOLD_CENTS } from "@/lib/shipping";
import { useEfsaneNow, useYilsonu } from "@/components/efsane-cuma/efsane-context";
import { YilsonuMuhur, YILSONU_COLORS } from "./muhur";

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

// Ana sayfanin en ustundeki genis bant (header saydam: hero gibi ustune biner).
// Metin sola yasli; muhur sagda (mobilde ustte sagda) ve sayfa acilisinda bir kez "basilir".
export function YilsonuAnasayfaBandi() {
  const { active, state } = useYilsonu();
  if (!active || !state) return null;
  return (
    <section
      data-nosnippet
      className="relative overflow-hidden px-6 pb-14 pt-[128px] text-white md:px-16 md:pb-20 md:pt-[160px]"
      style={{ backgroundColor: YILSONU_COLORS.night }}
    >
      {/* Ince sampanya cerceve: bandi bir hediye kartina benzetir. Ustu saydam header'in (serit + 72px) altindan baslar. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-3 bottom-3 top-[120px] border md:inset-x-5 md:bottom-5 md:top-[132px]"
        style={{ borderColor: `${YILSONU_COLORS.gold}66` }}
      />
      <div className="relative mx-auto flex max-w-6xl flex-col-reverse gap-6 md:flex-row md:items-center md:justify-between md:gap-12">
        <div className="max-w-2xl">
          <p className="text-sm" style={{ color: YILSONU_COLORS.champagne }}>
            {yilsonuEndLabel(state.endsAt)}&apos;a kadar
          </p>
          <h2 className="mt-3 font-campaign text-[64px] font-normal uppercase leading-[1.08] tracking-[0.5px] md:text-[128px]">Yılsonu İndirimi</h2>
          <p className="mt-4 font-campaign text-[26px] font-normal uppercase leading-tight tracking-[0.5px] md:text-[40px]" style={{ color: YILSONU_COLORS.champagne }}>
            Tüm ürünlerde sepette %{YILSONU_PERCENT} indirim
          </p>
          <div style={{ color: YILSONU_COLORS.ice }}>
            <CampaignCountdown endsAt={state.endsAt} listClassName="justify-start" mutedClassName="text-white/60" />
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              href="/urunler"
              className="inline-flex items-center rounded-full px-8 py-3.5 text-sm font-semibold transition hover:bg-white"
              style={{ backgroundColor: YILSONU_COLORS.champagne, color: YILSONU_COLORS.night }}
            >
              Alışverişe başla
            </Link>
            <Link href={YILSONU_PATH} className="text-sm text-white/80 underline underline-offset-4 hover:text-white">
              Kampanya koşulları
            </Link>
          </div>
        </div>
        <YilsonuMuhur size="xl" stamp className="self-end md:self-center" />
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
