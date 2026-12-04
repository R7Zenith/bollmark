"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useKalpDurum } from "@/components/kalp-topla/use-kalp-durum";

const navItems = [
  { href: "/hesap", label: "Özet" },
  { href: "/hesap/bilgilerim", label: "Hesap Bilgilerim" },
  { href: "/hesap/siparislerim", label: "Siparişlerim" },
  { href: "/hesap/iade-taleplerim", label: "İade Taleplerim" },
  { href: "/hesap/adreslerim", label: "Adreslerim" },
  { href: "/hesap/puanlarim", label: "Puanlarım" },
  { href: "/hesap/kaydedilenler", label: "Kaydedilenler" },
  { href: "/hesap/tercihler", label: "İletişim Tercihleri" }
];
// Kalp Topla (plan 6.4): yalniz kampanya bu uyeye gorunurken (INVISIBLE degil).
const kalpItems = [
  { href: "/hesap/kalplerim", label: "Kalplerim" },
  { href: "/hesap/bildirimler", label: "Bildirimler" }
];

// Mobilde yatay kaydirilan hap sekmeler (giris sayfasindaki sekmelerle ayni dil),
// masaustunde sade dikey liste; aktif sayfa soldaki siyah cizgiyle belli.
export function HesapNav() {
  const pathname = usePathname();
  const kalpState = useKalpDurum();
  const items = kalpState ? [...navItems.slice(0, 7), ...kalpItems, ...navItems.slice(7)] : navItems;
  const rowRef = useRef<HTMLDivElement>(null);
  // Mobil kaydirma ipucu: kenar solmalari, sagda ok, altta ince cubuk (iOS kendi
  // cubugunu gostermedigi icin cizilir). Tasma yoksa hicbiri gorunmez.
  const [scroll, setScroll] = useState({ overflow: false, atStart: true, atEnd: true, thumbLeft: 0, thumbWidth: 100 });

  const measure = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    const max = row.scrollWidth - row.clientWidth;
    setScroll({
      overflow: max > 1,
      atStart: row.scrollLeft <= 1,
      atEnd: row.scrollLeft >= max - 1,
      thumbLeft: (row.scrollLeft / row.scrollWidth) * 100,
      thumbWidth: (row.clientWidth / row.scrollWidth) * 100
    });
  }, []);

  // Mobilde aktif sekme gorunur alana kaysin (sayfa dikeyde oynamadan).
  useEffect(() => {
    const row = rowRef.current;
    const active = row?.querySelector<HTMLElement>("[aria-current=page]");
    if (row && active) row.scrollLeft = active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2;
    measure();
  }, [pathname, items.length, measure]);

  useEffect(() => {
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  const scrollForward = () => rowRef.current?.scrollBy({ left: rowRef.current.clientWidth * 0.6, behavior: "smooth" });
  const logout = () => signOut({ callbackUrl: "/" });

  return (
    <nav aria-label="Hesabım">
      <div className="relative -mx-9 lg:hidden">
        <div
          ref={rowRef}
          onScroll={measure}
          className="flex gap-2 overflow-x-auto px-9 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`shrink-0 rounded-full px-5 py-3 text-[10px] uppercase tracking-[1px] transition-colors ${
                  active ? "bg-ink text-white" : "border border-line text-ink hover:border-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={logout}
            className="shrink-0 px-3 py-3 text-[10px] uppercase tracking-[1px] text-ink/50 underline hover:text-ink"
          >
            Çıkış Yap
          </button>
        </div>
        {scroll.overflow && (
          <>
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute left-0 top-0 h-[41px] w-10 bg-gradient-to-r from-white to-transparent transition-opacity ${
                scroll.atStart ? "opacity-0" : "opacity-100"
              }`}
            />
            <div
              className={`absolute right-0 top-0 flex h-[41px] w-16 items-center justify-end bg-gradient-to-l from-white via-white/90 to-transparent pr-3 transition-opacity ${
                scroll.atEnd ? "pointer-events-none opacity-0" : "opacity-100"
              }`}
            >
              <button
                type="button"
                onClick={scrollForward}
                tabIndex={scroll.atEnd ? -1 : 0}
                aria-label="Diğer sekmeler"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-white text-ink shadow-sm active:scale-95"
              >
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
            <div aria-hidden="true" className="relative mx-9 mt-3 h-[2px] rounded-full bg-line">
              <div
                className="absolute top-0 h-full rounded-full bg-ink/70 transition-[left] duration-150"
                style={{ left: `${scroll.thumbLeft}%`, width: `${scroll.thumbWidth}%` }}
              />
            </div>
          </>
        )}
      </div>

      <ul className="hidden lg:block">
        {items.map((item) => {
          const active = pathname === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`block border-l-2 py-2.5 pl-5 text-sm transition-colors ${
                  active ? "border-ink font-medium text-ink" : "border-transparent text-ink/55 hover:border-line hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={logout}
        className="mt-8 hidden w-full border-t border-line pl-5 pt-6 text-left text-[10px] uppercase tracking-[1px] text-ink/50 underline hover:text-ink lg:block"
      >
        Çıkış Yap
      </button>
    </nav>
  );
}
