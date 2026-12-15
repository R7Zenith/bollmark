"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams, usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCart } from "@/lib/cart";
import { hasCatalogBanner } from "@/lib/catalog-banner";
import { catalogHref, parseCatalogPath } from "@/lib/catalog-url";
import { MEGA_MENU_CARDS, type MegaMenuCard } from "@/lib/mega-menu-cards";
import { CartDrawer } from "@/components/cart-drawer";
import { SearchOverlay, type SearchChip } from "@/components/search-overlay";
import { BildirimZili } from "@/components/kalp-topla/bildirim-zili";
import { MenuKalpToplaLink } from "@/components/kalp-topla/menu-kalp-topla-link";
import type { MegaMenuData, MenuCategory } from "@/lib/site-nav";

// logo.png / logo-white.png dosyalarinin gercek en-boy orani (1400x273px).
const LOGO_ASPECT_RATIO = 1400 / 273;

type GenderKey = "kadin" | "erkek";

const GENDER_LABEL: Record<GenderKey, "Kadın" | "Erkek"> = {
  kadin: "Kadın",
  erkek: "Erkek"
};

// Release temasinda olculen mega-menu grup basligi/alt link tipografisi
// (bkz. RELEASE_TEMA_BIREBIR_UYUM_PLANI.md 1.1) - hem GenderPanel hem
// AksesuarPanel ayni siniflari kullanir.
const GROUP_HEADING_CLASS = "mb-4 text-sm font-semibold tracking-[0.28px] text-ink";
const GROUP_LINK_CLASS =
  "nav-underline inline-block text-sm uppercase leading-[21px] tracking-[-0.56px] text-ink/80 hover:text-clay";
const GROUP_LINK_ACTIVE_CLASS = "nav-underline inline-block text-sm uppercase leading-[21px] tracking-[-0.56px] text-clay";

function PromoCard({
  category,
  href,
  headline
}: {
  category: MenuCategory;
  href: string;
  headline: string;
}) {
  return (
    <Link href={href} className="group relative block aspect-[3/4] flex-1 overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={category.imageUrl!}
        alt=""
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
        <span className="text-sm uppercase text-cream">{category.name}</span>
        <span className="mt-2 text-4xl font-normal leading-[45px] tracking-[-1.44px] text-cream">{headline}</span>
      </div>
    </Link>
  );
}

// Masaustu Kadin/Erkek/Aksesuar mega menusunun sag tarafindaki portre gorsel
// karti (icerik lib/mega-menu-cards.ts'te; Aksesuar'inki lib/site-nav.ts'te). Mobil menu bunu kullanmaz. Hover efekti
// bilincli olarak yok.
function MegaMenuImageCard({ card }: { card: MegaMenuCard }) {
  return (
    <Link href={card.href} className="relative block aspect-[3/4] min-w-0 flex-1 overflow-hidden">
      <Image
        src={card.image}
        alt={card.alt}
        fill
        sizes="(min-width: 1280px) 480px, 0px"
        loading="eager"
        className="object-cover object-top"
      />
      <div
        className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white"
        style={{ backgroundColor: `rgba(0, 0, 0, ${card.overlayOpacity ?? 0.2})` }}
      >
        <span className="text-xs uppercase tracking-[1.2px]">{card.label}</span>
        <span className="mt-2 text-[28px] font-medium leading-tight">{card.title}</span>
      </div>
    </Link>
  );
}

// Hamburger <-> X arasinda geçiş animasyonlu tek ikon: 3 çizgi, açılınca üst
// ve alt çizgi merkeze gelip ±45° dönerek X'i oluşturuyor, orta çizgi
// solukluyor. Hem header'daki ac butonu hem drawer'in kendi kapat butonu
// AYNI bileseni kullanir (bkz. kullanim yerleri) - kullanicinin "sağ üstteki
// menü ikonu" olarak tek bir ikon algilamasi bu tutarlilikla saglaniyor.
function AnimatedMenuIcon({ open }: { open: boolean }) {
  const bar = "absolute left-0 h-[1.75px] w-6 origin-center bg-current transition-all duration-300 ease-in-out";
  return (
    <span className="relative block h-6 w-6" aria-hidden="true">
      <span className={`${bar} ${open ? "top-[11px] rotate-45" : "top-[6px] rotate-0"}`} />
      <span className={`${bar} top-[11px] ${open ? "opacity-0" : "opacity-100"}`} />
      <span className={`${bar} ${open ? "top-[11px] -rotate-45" : "top-[16px] rotate-0"}`} />
    </span>
  );
}

function ChevronIcon({ open, size = 16 }: { open: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

// Mobil drill-down ekranlari icin - geri (sola) ve alt ekrana gir (saga) oklari
// (bkz. RELEASE_TEMA_BIREBIR_UYUM_PLANI.md 1.2 - Release'in "icon--rotate-180"
// deseniyle ayni: tek bir ok, geri butonunda ters yone donuk).
function BackIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
      <polyline points="15 6 9 12 15 18" />
    </svg>
  );
}

function ForwardIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
      <polyline points="9 6 15 12 9 18" />
    </svg>
  );
}

// Release'de ikonlar ~22-24px; mobilde 20px'e iner. Tiklama alani her yerde
// 40x40 (HEADER_ICON_LINK_CLASS). Stroke 1.5: viewBox 24 oldugu icin 24px'te
// 1.5px cizgi - eski 18px/1.75'in (1.31px) yaninda kalinlasma minimumda.
const HEADER_ICON_CLASS = "h-5 w-5 xl:h-6 xl:w-6";
const HEADER_ICON_LINK_CLASS = "h-10 w-10 items-center justify-center hover:text-clay";

function SearchIcon() {
  return (
    <svg className={HEADER_ICON_CLASS} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

// Arama acikken ikon X'e donusur (AnimatedMenuIcon'daki hamburger <-> X gibi):
// iki ikon ust uste, biri donerek solarken digeri donerek belirir.
function AnimatedSearchIcon({ open }: { open: boolean }) {
  const layer = "absolute inset-0 transition-all duration-300 ease-in-out motion-reduce:transition-none";
  return (
    <span className={`relative block ${HEADER_ICON_CLASS}`} aria-hidden="true">
      <span className={`${layer} ${open ? "rotate-90 opacity-0" : "rotate-0 opacity-100"}`}>
        <SearchIcon />
      </span>
      <span className={`${layer} ${open ? "rotate-0 opacity-100" : "-rotate-90 opacity-0"}`}>
        <svg className={HEADER_ICON_CLASS} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <line x1="6" y1="6" x2="18" y2="18" />
          <line x1="18" y1="6" x2="6" y2="18" />
        </svg>
      </span>
    </span>
  );
}

function AccountIcon() {
  return (
    <svg className={HEADER_ICON_CLASS} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
    </svg>
  );
}

function CartIcon() {
  return (
    <svg className={HEADER_ICON_CLASS} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M6 8h12l-1 12H7L6 8Z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </svg>
  );
}

// Menude aktif gorunecek kategori/cinsiyet: once temiz yoldan (/erkek/gomlek),
// arama sayfasinda (/urunler?ara=&kategori=) sorgudan.
function useActiveCatalog() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const parsed = parseCatalogPath(pathname);
  return {
    activeSlug: parsed?.category ?? searchParams.get("kategori"),
    activeGender: parsed?.gender ?? searchParams.get("cinsiyet")
  };
}

// Kadin/Erkek mega menusundeki kategori gruplari (kategori slug'ina gore).
// Grup ici sira admin'deki kategori sirasindan gelir; o cinsiyette bos kalan
// grup gizlenir, burada olmayan yeni bir kategori "Diğer" altina duser.
const MENU_GROUPS = [
  { title: "Üst Giyim", slugs: ["bluz", "gomlek", "tisort", "crop", "sweatshirt", "kazak-suveter", "hirka"] },
  { title: "Alt Giyim", slugs: ["pantolon", "kot-pantolon", "etek", "sort", "esofman-alti"] },
  { title: "Dış Giyim", slugs: ["ceket", "mont-kaban", "trenckot", "yelek"] },
  { title: "Elbise & Takım", slugs: ["elbise", "takim"] },
  { title: "Aksesuar", slugs: ["canta", "ayakkabi", "parfum"] }
];

// Kadin menusunde yelek Dis Giyim yerine Ust Giyim altinda.
const KADIN_MENU_GROUPS = MENU_GROUPS.map((g) =>
  g.title === "Üst Giyim"
    ? { ...g, slugs: [...g.slugs, "yelek"] }
    : g.title === "Dış Giyim"
      ? { ...g, slugs: g.slugs.filter((s) => s !== "yelek") }
      : g
);

function groupMenuCategories(gender: GenderKey, categories: MenuCategory[]): { title: string; categories: MenuCategory[] }[] {
  const menuGroups = gender === "kadin" ? KADIN_MENU_GROUPS : MENU_GROUPS;
  const grouped = new Set(menuGroups.flatMap((g) => g.slugs));
  return [
    ...menuGroups.map((g) => ({ title: g.title, categories: categories.filter((c) => g.slugs.includes(c.slug)) })),
    { title: "Diğer", categories: categories.filter((c) => !grouped.has(c.slug)) }
  ].filter((g) => g.categories.length > 0);
}

function GenderPanel({ gender, categories }: { gender: GenderKey; categories: MenuCategory[] }) {
  const genderLabel = GENDER_LABEL[gender];
  const { activeSlug, activeGender } = useActiveCatalog();
  // Release'de "Featured" grubu kuratorlu 3 linke kadar yer aciyor, ama
  // katalogda gercekten kullanilabilir bir "yeni gelenler/cok satanlar"
  // sort/filtre parametresi yok (bkz. urunler/page.tsx, catalog.ts) - sahte
  // bir param icat etmek yerine bu grup su an sadece "Tum Urunler" ile
  // sinirli (bkz. RELEASE_TEMA_BIREBIR_UYUM_PLANI.md 1.1).
  const allProductsHref = catalogHref({ gender: genderLabel });
  const isAllProductsActive = !activeSlug && activeGender === genderLabel;
  const cards = MEGA_MENU_CARDS[gender];
  const groups = groupMenuCategories(gender, categories);

  // Release'de panel iceriginin max-width'i YOK: her ekran genisliginde tam
  // viewport, yan bosluk sabit 36px (px-9), dikey 32px (py-8). Solda kategori
  // gruplari 3 sutunlu izgarada ("Öne Çıkanlar" en sonda), sagda (varsa) 2
  // portre kart: aralarinda 20px bosluk, toplam genislik en fazla 710px (kart
  // basi ~345px) - gruplar sayesinde panel kisaldigi icin kartlar da kucuk.
  return (
    <div className="absolute inset-x-0 top-full w-full border-b border-line bg-cream">
      <div className="flex gap-10 px-9 py-8">
        <div className={`grid grid-cols-3 content-start gap-x-6 gap-y-9 ${cards.length > 0 ? "flex-1" : "w-3/4"}`}>
          {groups.map((group) => (
            <div key={group.title}>
              <p className={GROUP_HEADING_CLASS}>{group.title}</p>
              <ul className="space-y-2">
                {group.categories.map((category) => {
                  const isActive = activeSlug === category.slug && activeGender === genderLabel;
                  return (
                    <li key={category.id}>
                      <Link
                        href={catalogHref({ gender: genderLabel, category: category.slug })}
                        className={isActive ? GROUP_LINK_ACTIVE_CLASS : GROUP_LINK_CLASS}
                      >
                        {category.name}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          <div>
            <p className={GROUP_HEADING_CLASS}>Öne Çıkanlar</p>
            <ul className="space-y-2">
              <li>
                <Link href={allProductsHref} className={isAllProductsActive ? GROUP_LINK_ACTIVE_CLASS : GROUP_LINK_CLASS}>
                  Tüm Ürünler
                </Link>
              </li>
            </ul>
          </div>
        </div>
        {cards.length > 0 && (
          <div className="flex w-[45%] max-w-[710px] gap-5">
            {cards.map((card) => (
              <MegaMenuImageCard key={card.href} card={card} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function AksesuarPanel({ categories, cards }: { categories: MenuCategory[]; cards: MegaMenuCard[] }) {
  const { activeSlug } = useActiveCatalog();

  return (
    <div className="absolute inset-x-0 top-full w-full border-b border-line bg-cream">
      <div className="flex px-9 py-8">
        <div className={cards.length > 0 ? "flex-1" : "w-1/2"}>
          <p className={GROUP_HEADING_CLASS}>Kategoriler</p>
          <ul className="space-y-2">
            {categories.map((category) => {
              const isActive = activeSlug === category.slug;
              return (
                <li key={category.id}>
                  <Link
                    href={catalogHref({ category: category.slug })}
                    className={isActive ? GROUP_LINK_ACTIVE_CLASS : GROUP_LINK_CLASS}
                  >
                    {category.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
        {cards.length > 0 && (
          <div className="flex w-[70%] max-w-[970px] gap-5">
            {cards.map((card) => (
              <MegaMenuImageCard key={card.href} card={card} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Cocuk menusunun sutunlari: Kiz/Erkek Cocuk, yalniz yayinda urunu olanlar.
// Hic sutun yoksa (urunlerin cinsiyeti henuz ayrilmamissa) tum cocuk
// urunlerinin kategorileri tek sutunda /cocuk altinda listelenir.
type ChildMenuColumn = { heading: string; gender: string; categories: MenuCategory[] };

function childMenuColumns(menuData: MegaMenuData): ChildMenuColumn[] {
  const columns = [
    { heading: "Kız Çocuk", gender: "Kız Çocuk", categories: menuData.kizCocuk },
    { heading: "Erkek Çocuk", gender: "Erkek Çocuk", categories: menuData.erkekCocuk }
  ].filter((column) => column.categories.length > 0);
  return columns.length > 0 ? columns : [{ heading: "Kategoriler", gender: "Çocuk", categories: menuData.cocuk }];
}

// GenderPanel ile ayni duzen: solda "Tum Cocuk", yaninda cinsiyet sutunlari
// (her birinin sonunda "Tumunu Gor"), sagda varsa gorsel kartlar.
function CocukPanel({ menuData }: { menuData: MegaMenuData }) {
  const { activeSlug, activeGender } = useActiveCatalog();
  const columns = childMenuColumns(menuData);
  const cards = MEGA_MENU_CARDS.cocuk;
  const linkClass = (active: boolean) => (active ? GROUP_LINK_ACTIVE_CLASS : GROUP_LINK_CLASS);

  return (
    <div className="absolute inset-x-0 top-full w-full border-b border-line bg-cream">
      <div className="flex px-9 py-8">
        <div
          className={`grid content-start gap-x-3 gap-y-3 ${columns.length > 1 ? "grid-cols-3" : "grid-cols-2"} ${
            cards.length > 0 ? "flex-1" : columns.length > 1 ? "w-3/4" : "w-1/2"
          }`}
        >
          <div>
            <p className={GROUP_HEADING_CLASS}>Öne Çıkanlar</p>
            <ul className="space-y-2">
              <li>
                <Link href={catalogHref({ gender: "Çocuk" })} className={linkClass(!activeSlug && activeGender === "Çocuk")}>
                  Tüm Çocuk
                </Link>
              </li>
            </ul>
          </div>
          {columns.map((column) => (
            <div key={column.gender}>
              <p className={GROUP_HEADING_CLASS}>{column.heading}</p>
              <ul className="space-y-2">
                {column.categories.map((category) => (
                  <li key={category.id}>
                    <Link
                      href={catalogHref({ gender: column.gender, category: category.slug })}
                      className={linkClass(activeSlug === category.slug && activeGender === column.gender)}
                    >
                      {category.name}
                    </Link>
                  </li>
                ))}
                {column.gender !== "Çocuk" && (
                  <li>
                    <Link
                      href={catalogHref({ gender: column.gender })}
                      className={linkClass(!activeSlug && activeGender === column.gender)}
                    >
                      Tümünü Gör
                    </Link>
                  </li>
                )}
              </ul>
            </div>
          ))}
        </div>
        {cards.length > 0 && (
          <div className="flex w-[70%] max-w-[970px] gap-5">
            {cards.map((card) => (
              <MegaMenuImageCard key={card.href} card={card} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

type TabKey = "kadin" | "erkek" | "cocuk" | "aksesuar";

function DesktopNav({
  menuData,
  openMenu,
  setOpenMenu,
  transparent
}: {
  menuData: MegaMenuData;
  openMenu: TabKey | null;
  setOpenMenu: (key: TabKey | null) => void;
  transparent: boolean;
}) {
  const tabs: { key: TabKey; label: string; href: string }[] = [
    { key: "kadin", label: "Kadın", href: catalogHref({ gender: "Kadın" }) },
    { key: "erkek", label: "Erkek", href: catalogHref({ gender: "Erkek" }) },
    // Yayinda cocuk urunu yoksa sekme gizlenir.
    ...(menuData.cocuk.length > 0 ? [{ key: "cocuk" as const, label: "Çocuk", href: catalogHref({ gender: "Çocuk" }) }] : []),
    { key: "aksesuar", label: "Aksesuar", href: catalogHref({ category: "aksesuar" }) }
  ];

  // Release temasinda olculen degerler (bkz. RELEASE_TEMA_BIREBIR_UYUM_PLANI.md
  // Adim 0d): 10px, normal agirlik, 1.4px harf araligi, buyuk harf - "ince ve
  // pahali" his buradan geliyor, siradan text-sm ile karistirilmamali.
  const linkClassName = "flex items-center gap-1 text-[10px] font-normal uppercase tracking-[1.4px] hover:text-clay";

  return (
    <nav className="hidden items-center gap-3 whitespace-nowrap xl:flex xl:gap-6">
      <Link href="/urunler" className={linkClassName}>
        <span className="nav-underline inline-block">Tüm Ürünler</span>
      </Link>
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          className={linkClassName}
          aria-expanded={openMenu === tab.key}
          onMouseEnter={() => setOpenMenu(tab.key)}
          onFocus={() => setOpenMenu(tab.key)}
        >
          <span className="nav-underline inline-block">{tab.label}</span>
          <ChevronIcon open={openMenu === tab.key} size={12} />
        </Link>
      ))}
      <MenuKalpToplaLink
        transparent={transparent}
        className={`${linkClassName} km-grow`}
      />
    </nav>
  );
}

// Kok ekrandan sonraki alt ekranlar (Kadin/Erkek/Aksesuar) - Release'de
// olculdugu gibi (bkz. RELEASE_TEMA_BIREBIR_UYUM_PLANI.md 1.2) accordion
// DEGIL, kendi tam ekranini kaplayan bir "drill" ekrani: duz kategori listesi
// + varsa masaustuyle ayni promosyon karti/kartlari.
type MobileScreen = "root" | "kadin" | "erkek" | "cocuk" | "aksesuar";

const MOBILE_SCREEN_LABEL: Record<Exclude<MobileScreen, "root">, string> = {
  kadin: "Kadın",
  erkek: "Erkek",
  cocuk: "Çocuk",
  aksesuar: "Aksesuar"
};

function MobileDrillScreen({
  categories,
  buildHref,
  allProductsHref,
  promoImages,
  promoHeadline,
  onNavigate
}: {
  categories: MenuCategory[];
  buildHref: (category: MenuCategory) => string;
  allProductsHref: string;
  promoImages: MenuCategory[];
  promoHeadline: string;
  onNavigate: () => void;
}) {
  return (
    <div className="flex-1 overflow-y-auto px-6 py-4">
      <Link href={allProductsHref} onClick={onNavigate} className="block border-b border-line py-4 text-sm uppercase tracking-wide">
        Tüm Ürünler
      </Link>
      <ul>
        {categories.map((category) => (
          <li key={category.id} className="border-b border-line">
            <Link href={buildHref(category)} onClick={onNavigate} className="block py-4 text-sm uppercase tracking-wide">
              {category.name}
            </Link>
          </li>
        ))}
      </ul>
      {promoImages.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-4 pb-6">
          {promoImages.map((category) => (
            <PromoCard key={category.id} category={category} href={buildHref(category)} headline={promoHeadline} />
          ))}
        </div>
      )}
    </div>
  );
}

// Mobil Cocuk ekrani: "Tum Cocuk", ardindan masaustuyle ayni sutunlar alt
// alta bolum olarak (baslik + "Tumunu Gor" + kategoriler).
function MobileCocukScreen({ menuData, onNavigate }: { menuData: MegaMenuData; onNavigate: () => void }) {
  const rowClass = "block py-4 text-sm uppercase tracking-wide";
  return (
    <div className="flex-1 overflow-y-auto px-6 py-4">
      <Link href={catalogHref({ gender: "Çocuk" })} onClick={onNavigate} className={`border-b border-line ${rowClass}`}>
        Tüm Çocuk
      </Link>
      {childMenuColumns(menuData).map((column) => (
        <div key={column.gender}>
          <p className="pb-2 pt-6 text-sm font-semibold tracking-[0.28px] text-ink">{column.heading}</p>
          <ul>
            {column.gender !== "Çocuk" && (
              <li className="border-b border-line">
                <Link href={catalogHref({ gender: column.gender })} onClick={onNavigate} className={rowClass}>
                  Tümünü Gör
                </Link>
              </li>
            )}
            {column.categories.map((category) => (
              <li key={category.id} className="border-b border-line">
                <Link
                  href={catalogHref({ gender: column.gender, category: category.slug })}
                  onClick={onNavigate}
                  className={rowClass}
                >
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function MobileMenu({
  menuData,
  open,
  onClose,
  session
}: {
  menuData: MegaMenuData;
  open: boolean;
  onClose: () => void;
  session: ReturnType<typeof useSession>["data"];
}) {
  // Tek seviyeli openSection state'i yerine bir "panel yigini" - drill-down'da
  // geri okuna basinca stack'ten pop edilir, kok ekrana kadar geri gidilebilir
  // (bkz. RELEASE_TEMA_BIREBIR_UYUM_PLANI.md 1.2).
  const [screenStack, setScreenStack] = useState<MobileScreen[]>(["root"]);
  const [mounted, setMounted] = useState(false);
  // Panel eskiden `open` false olur olmaz aninda DOM'dan kalkiyordu - X'in
  // hamburger'a donus animasyonunu (ve panelin kendisini) gormeye firsat
  // kalmiyordu. Simdi `open` false oldugunda hemen kaldirmiyoruz, CSS
  // gecisinin suresi kadar (300ms) bekleyip ondan sonra unmount ediyoruz -
  // bu sure boyunca panel opacity/scale ile solarak kapanir, arkasindaki
  // header butonu de ayni anda X'ten hamburger'a donuyor.
  const [shouldRender, setShouldRender] = useState(false);
  // `shouldRender` DOM'a girer girmez CSS siniflari zaten "acik" hedef
  // degerinde olursa tarayici geciş yapacak bir onceki kareyi hic gormez
  // (mount + hedef durum ayni frame'de olursa transition tetiklenmez).
  // `visible` bir sonraki animasyon karesinde true'ya cekilerek gercek bir
  // "kapali -> acik" sinif degisikligi olusturuyor, boylece opacity/scale
  // gecisi gercekten animasyonlu oynuyor.
  const [visible, setVisible] = useState(false);
  const currentScreen = screenStack[screenStack.length - 1];

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open) {
      setShouldRender(true);
      document.body.style.overflow = "hidden";
    } else {
      setVisible(false);
      document.body.style.overflow = "";
      const timeout = setTimeout(() => {
        setShouldRender(false);
        // Menu kapaninca yigin sifirlanir - bir dahaki acilista hep kok ekrandan
        // baslanir, kullanicinin kaldigi alt ekranda kalmaz.
        setScreenStack(["root"]);
      }, 300);
      return () => clearTimeout(timeout);
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (!shouldRender) return;
    const raf = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(raf);
  }, [shouldRender]);

  if (!shouldRender || !mounted) return null;

  const pushScreen = (screen: MobileScreen) => setScreenStack((s) => [...s, screen]);
  const popScreen = () => setScreenStack((s) => (s.length > 1 ? s.slice(0, -1) : s));

  // Header'daki backdrop-blur bir containing block olusturdugu icin (backdrop-filter,
  // CSS'te fixed konumlanmayi ata elemente gore sinirlar), bu overlay body'ye
  // portal ile tasinir - aksi halde tam ekran degil header yuksekliginde kirpilir.
  return createPortal(
    <div
      className={`fixed inset-0 z-50 xl:hidden transition-opacity duration-300 ease-in-out ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      <button
        type="button"
        aria-label="Menüyü kapat"
        className="absolute inset-0 bg-ink/40"
        onClick={onClose}
      />
      {/* Release'de oldugu gibi tam ekran, kosesiz panel (eskiden %85 genislik +
          yuvarlak sol kose - artik degil, bkz. 1.2). Panel ayrica hafif bir
          olcek gecisiyle (scale-95 -> 100) aciliyor - opacity'ye ek "iceri
          giriyor" hissi katmak icin. */}
      <div
        className={`absolute inset-0 flex w-full flex-col bg-cream transition-transform duration-300 ease-in-out ${
          visible ? "scale-100" : "scale-95"
        }`}
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-5">
          {currentScreen === "root" ? (
            <Image
              src="/logo.png"
              alt="Bollmark"
              width={Math.round(22 * LOGO_ASPECT_RATIO)}
              height={22}
              priority
            />
          ) : (
            <button
              type="button"
              onClick={popScreen}
              className="flex items-center gap-2 text-sm uppercase tracking-wide"
            >
              <BackIcon />
              {MOBILE_SCREEN_LABEL[currentScreen]}
            </button>
          )}
          <button type="button" aria-label="Kapat" onClick={onClose} className="p-1">
            <AnimatedMenuIcon open />
          </button>
        </div>

        {currentScreen === "root" && (
          <div className="flex-1 overflow-y-auto px-6 py-4">
            <Link href="/urunler" onClick={onClose} className="block border-b border-line py-4 text-sm uppercase tracking-wide">
              Tüm Ürünler
            </Link>
            {(["kadin", "erkek", ...(menuData.cocuk.length > 0 ? (["cocuk"] as const) : []), "aksesuar"] as const).map((screen) => (
              <button
                key={screen}
                type="button"
                onClick={() => pushScreen(screen)}
                aria-label={`${MOBILE_SCREEN_LABEL[screen]} kategorilerini gör`}
                className="flex w-full items-center justify-between border-b border-line py-4 text-sm uppercase tracking-wide"
              >
                {MOBILE_SCREEN_LABEL[screen]}
                <ForwardIcon />
              </button>
            ))}
            <MenuKalpToplaLink
              transparent={false}
              onClick={onClose}
              className="flex items-center gap-2 border-b border-line py-4 text-sm uppercase tracking-wide"
            />
            <Link
              href={session?.user ? "/hesap" : "/hesap/giris"}
              onClick={onClose}
              className="block border-b border-line py-4 text-sm uppercase tracking-wide"
            >
              <span>{session?.user?.name ?? "Giriş Yap"}</span>
            </Link>
            <Link href="/sepet" onClick={onClose} className="block py-4 text-sm uppercase tracking-wide">
              Sepet
            </Link>
          </div>
        )}

        {(currentScreen === "kadin" || currentScreen === "erkek") && (
          <MobileDrillScreen
            categories={menuData[currentScreen]}
            buildHref={(c) => catalogHref({ gender: MOBILE_SCREEN_LABEL[currentScreen], category: c.slug })}
            allProductsHref={catalogHref({ gender: MOBILE_SCREEN_LABEL[currentScreen] })}
            promoImages={menuData[currentScreen].filter((c) => c.imageUrl).slice(0, 2)}
            promoHeadline={`${MOBILE_SCREEN_LABEL[currentScreen]} Koleksiyonu`}
            onNavigate={onClose}
          />
        )}

        {currentScreen === "cocuk" && <MobileCocukScreen menuData={menuData} onNavigate={onClose} />}

        {currentScreen === "aksesuar" && (
          <MobileDrillScreen
            categories={menuData.aksesuar}
            buildHref={(c) => catalogHref({ category: c.slug })}
            allProductsHref={catalogHref({ category: "aksesuar" })}
            promoImages={menuData.aksesuar.filter((c) => c.imageUrl).slice(0, 1)}
            promoHeadline="Aksesuar Koleksiyonu"
            onNavigate={onClose}
          />
        )}
      </div>
    </div>,
    document.body
  );
}

export function SiteHeader({ menuData }: { menuData: MegaMenuData }) {
  const { totalCount, openDrawer } = useCart();
  const { data: session } = useSession();
  const pathname = usePathname();
  const isHome = pathname === "/";
  // Katalog sayfasi (urunler/page.tsx) her gorunumde tepede bir banner
  // render ediyor - "banner var mi" karari lib/catalog-banner.ts'te tek
  // yerde, header'in saydamligi banner'in ekranda olup olmamasiyla birebir
  // eslessin diye ayni yardimciyi kullaniyor.
  const hasBanner = hasCatalogBanner(pathname);
  const isTransparentPage = isHome || hasBanner;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<TabKey | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  const toggleSearch = () => {
    setOpenMenu(null);
    setMobileOpen(false);
    setSearchOpen((v) => !v);
  };

  // Masaustu kisayolu: bir input/textarea icinde degilken "/" aramayi acar.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      e.preventDefault();
      setOpenMenu(null);
      setMobileOpen(false);
      setSearchOpen(true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Bos arama panelindeki "Populer kategoriler" chip'leri - mega menu verisinden.
  const searchChips: SearchChip[] = [
    ...menuData.kadin.slice(0, 3).map((c) => ({ label: `Kadın ${c.name}`, href: catalogHref({ gender: "Kadın", category: c.slug }) })),
    ...menuData.erkek.slice(0, 3).map((c) => ({ label: `Erkek ${c.name}`, href: catalogHref({ gender: "Erkek", category: c.slug }) })),
    ...menuData.aksesuar.slice(0, 2).map((c) => ({ label: c.name, href: catalogHref({ category: c.slug }) }))
  ];

  // Ana sayfada ve banner'li koleksiyon sayfalarinda, hero/banner gorseli
  // uzerindeyken header saydam + beyaz metinli gorunur (Aritzia'daki gibi) -
  // scroll edildiginde veya menu acildiginda krem zemine gecer. Diger
  // sayfalarda body ile ayni renkte oldugu icin saydamligin bir anlami yok,
  // o yuzden hep katı baslar. Banner yuksekligi 50svh (bkz. urunler/page.tsx)
  // oldugu icin ayni esik (scrollY > 60) banner'dan cikmadan once tetiklenir
  // - bu, anasayfadaki hero'da da ayni sekilde erken tetiklenen mevcut
  // davranis, bilincli olarak korundu.
  useEffect(() => {
    if (!isTransparentPage) return;
    const onScroll = () => setScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isTransparentPage]);

  const transparent = isTransparentPage && !scrolled && openMenu === null && !mobileOpen && !searchOpen;

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-40 h-[72px] xl:h-[60px] transition-colors duration-300 [body:has([data-efsane-serit])_&]:top-8 [body:has([data-yilsonu-serit])_&]:top-10 ${
          transparent
            ? "border-b border-white/[0.12] bg-transparent text-cream"
            : "border-b border-line bg-cream text-ink"
        }`}
        onMouseLeave={() => setOpenMenu(null)}
      >
        {/* 3 esit sutunlu grid - logo, sol/sag icerigin genisliginden bagimsiz
            olarak her zaman container'in tam ortasinda kalir (flex
            justify-between'de sol/sag esit genislikte olmadigi surece logo
            merkezden kayar - bkz. RELEASE_TEMA_BIREBIR_UYUM_PLANI.md Adim 0c).
            Release'de header'in max-width'i yok, yan bosluk masaustunde sabit
            36px (bkz. 1.1) - bu yuzden max-w-7xl kaldirildi. xl altinda mevcut
            24px'lik bosluk korunuyor.
            Sutunlar esit ucte bir (grid-cols-3) DEGIL "1fr auto 1fr": esit
            uctebirde dar ekranlarda logo sutunu logodan (143px) kucuk kaliyor
            ve yanindaki sutunlar logonun ustune biniyordu (390px'te sepet
            butonu logoyu kapatiyordu). "auto" orta sutun logoya tam genisligini
            verir, iki yandaki 1fr birbirine esit kaldigi icin logo yine tam
            ortada durur (Adim 0c'nin garantisi korunuyor). */}
        <div className="grid h-full w-full grid-cols-[1fr_auto_1fr] items-center px-6 xl:px-9">
          <div className="flex items-center">
            {/* Mobil (xl alti): sol sutun bos oldugu icin arama ikonu burada.
                -ml-3 44px'lik dokunma alaninin ikonu gorsel olarak kenardan
                iceri itmesini telafi ediyor. */}
            <button
              type="button"
              aria-label="Ürün ara"
              aria-expanded={searchOpen}
              onClick={toggleSearch}
              className="-ml-3 inline-flex h-11 w-11 items-center justify-center hover:text-clay xl:hidden"
            >
              <SearchIcon />
            </button>
            {/* Mobilde sag sutun dolu: zil aramanin yaninda (logo ortada kalsin). */}
            <BildirimZili desktop={false} />
            {/* Arama acikken hover mega menuyu acmasin (panel arkada kalirdi). */}
            <DesktopNav
              menuData={menuData}
              openMenu={openMenu}
              setOpenMenu={searchOpen ? () => {} : setOpenMenu}
              transparent={transparent}
            />
          </div>

          <Link href="/" aria-label="Bollmark anasayfa" className="flex justify-center">
            <Image
              src={transparent ? "/logo-white.png" : "/logo.png"}
              alt="Bollmark"
              width={Math.round(28 * LOGO_ASPECT_RATIO)}
              height={28}
              priority
            />
          </Link>

          <div className="-my-1 flex items-center justify-end gap-1 xl:-my-1.5 xl:gap-1.5">
            {/* Masaustu (xl+): Release'deki gibi kompakt ikon satiri - arama,
                hesap, sepet. Arama, canli oneri gosteren SearchOverlay'i acar
                (bkz. search-overlay.tsx); acikken ikon X'e doner. */}
            <button
              type="button"
              aria-label={searchOpen ? "Aramayı kapat" : "Ürün ara"}
              aria-expanded={searchOpen}
              onClick={toggleSearch}
              className={`hidden xl:inline-flex ${HEADER_ICON_LINK_CLASS}`}
            >
              <span className="nav-underline inline-block">
                <AnimatedSearchIcon open={searchOpen} />
              </span>
            </button>
            <BildirimZili desktop />
            <Link
              href={session?.user ? "/hesap" : "/hesap/giris"}
              aria-label="Hesabım"
              className={`hidden xl:inline-flex ${HEADER_ICON_LINK_CLASS}`}
            >
              <span className="nav-underline inline-block">
                <AccountIcon />
              </span>
            </Link>
            {/* Sepet ikonu her genislikte gorunur. xl altinda daha once genis
                bir "SEPET" hap butonu duruyordu; 390px'te sag sutun bu butonla
                hamburgeri yan yana sigdiramayip logonun ustune biniyordu.
                Ikon, arama/hesaptan farkli olarak mobilde de gerekli - sepete
                tek erisim yolu menuyu acmak olmasin diye. Artik tiklaninca
                /sepet'e gitmiyor, sagdan kayan cart-drawer'i aciyor (href
                no-JS fallback icin korunuyor). */}
            <Link
              href="/sepet"
              aria-label="Sepetim"
              className={`relative inline-flex ${HEADER_ICON_LINK_CLASS}`}
              onClick={(e) => {
                e.preventDefault();
                openDrawer();
              }}
            >
              <span className="nav-underline inline-block">
                <CartIcon />
              </span>
              {totalCount > 0 && (
                <span className="absolute right-0 top-0 flex h-4 w-4 items-center justify-center rounded-full bg-clay text-[10px] text-cream">
                  {totalCount}
                </span>
              )}
            </Link>
            <button
              type="button"
              aria-label={mobileOpen ? "Menüyü kapat" : "Menüyü aç"}
              aria-expanded={mobileOpen}
              className="p-1 xl:hidden"
              onClick={() => {
                setSearchOpen(false);
                setMobileOpen((v) => !v);
              }}
            >
              <AnimatedMenuIcon open={mobileOpen} />
            </button>
          </div>
        </div>

        {openMenu === "aksesuar" && <AksesuarPanel categories={menuData.aksesuar} cards={menuData.aksesuarCards} />}
        {openMenu === "cocuk" && <CocukPanel menuData={menuData} />}
        {(openMenu === "kadin" || openMenu === "erkek") && (
          <GenderPanel gender={openMenu} categories={menuData[openMenu]} />
        )}

        <MobileMenu menuData={menuData} open={mobileOpen} onClose={() => setMobileOpen(false)} session={session} />
        <SearchOverlay open={searchOpen} onClose={closeSearch} chips={searchChips} />
        <CartDrawer />
      </header>
      {!isTransparentPage && <div aria-hidden className="h-[72px] xl:h-[60px] [body:has([data-efsane-serit])_&]:h-[104px] [body:has([data-yilsonu-serit])_&]:h-[112px] xl:[body:has([data-efsane-serit])_&]:h-[92px] xl:[body:has([data-yilsonu-serit])_&]:h-[100px]" />}
    </>
  );
}
