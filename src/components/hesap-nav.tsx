"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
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

  // Mobilde aktif sekme gorunur alana kaysin (sayfa dikeyde oynamadan).
  useEffect(() => {
    const row = rowRef.current;
    const active = row?.querySelector<HTMLElement>("[aria-current=page]");
    if (row && active) row.scrollLeft = active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2;
  }, [pathname, items.length]);

  const logout = () => signOut({ callbackUrl: "/" });

  return (
    <nav aria-label="Hesabım">
      <div ref={rowRef} className="-mx-9 flex gap-2 overflow-x-auto px-9 pb-1 [scrollbar-width:none] lg:hidden">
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
