// Microsoft Clarity (oturum kaydi + isi haritasi). KULLANICI KARARI (2026-11-27):
// cerez rizasina BAGLI DEGIL - (site) layout'unda her ziyaretcide yuklenir
// (components/clarity.tsx). consentv2 cagrilmaz, Clarity'nin varsayilan davranisi
// gecerli. GA4 ve Meta Pixel rizaya bagli kalir (lib/consent.ts).
// Kimlik bossa (yerel / onizleme) hicbir sey yuklenmez ve bu fonksiyon hicbir sey yapmaz.
// KULLANICI KARARI (2026-12-05): kodda maske yok; panelde maskeleme modu "Relaxed".
// Kart bilgisi sitede girilmiyor (iyzico paymentPageUrl). Ileride sitede kart formu
// eklenirse o bolum data-clarity-mask="True" ile maskelenmeli.

export const CLARITY_PROJECT_ID = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID || "";

type ClarityFn = ((...args: unknown[]) => void) & { q?: unknown[] };

declare global {
  interface Window {
    clarity?: ClarityFn;
  }
}

// Clarity'nin resmi kurulum kodundaki kuyruk: betik (lazyOnload) inene kadar
// cagrilar kuyrukta bekler, betik gelince islenir. Sayfa efektleri layout'taki
// yukleyiciden once calistigi icin kuyruk burada, ilk cagrida kurulur.
// Clarity etiketi yuklendiginde window.clarity kuyrugunu hazir bekler; yoksa
// kendisi hata verir. Bu yuzden yukleyici (components/clarity.tsx) da cagirir.
export function initClarityQueue() {
  if (!CLARITY_PROJECT_ID || typeof window === "undefined") return;
  // typeof kontrolu: id="clarity" olan bir DOM elemani window.clarity'yi golgeler
  // (named access); fonksiyon degilse kuyruk kurulur.
  if (typeof window.clarity !== "function") {
    window.clarity = function () {
      (window.clarity!.q ??= []).push(arguments);
    } as ClarityFn;
  }
}

export function clarity(...args: unknown[]) {
  if (!CLARITY_PROJECT_ID || typeof window === "undefined") return;
  initClarityQueue();
  // Takip asla sepeti/odemeyi bozmasin.
  try {
    window.clarity?.(...args);
  } catch {
    // sessizce yut
  }
}
