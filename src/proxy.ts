import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { PREVIEW_COOKIE_MAX_AGE, PREVIEW_COOKIE_NAME, PREVIEW_GATE_PATH } from "@/lib/preview-gate";
import { isPathAllowedForRole } from "@/lib/roles";
import { catalogHref, LEGACY_CATEGORY_SLUGS } from "@/lib/catalog-url";
import { RESET_COOKIE, RESET_COOKIE_MAX_AGE, RESET_PATH } from "@/lib/password-reset-cookie";

// /admin altındaki tüm sayfaları giriş yapmış yönetici ile sınırlar, ayrıca
// PERSONEL rolünün sadece kendisine izinli yollara erişebilmesini sağlar -
// asıl route koruması burada (sayfa içindeki requireAdmin() ikinci katman).
async function guardAdmin(request: NextRequest) {
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
  if (!token) {
    const signInUrl = new URL("/admin/login", request.url);
    signInUrl.searchParams.set("callbackUrl", request.nextUrl.pathname);
    return NextResponse.redirect(signInUrl);
  }

  const role = typeof token.role === "string" ? token.role : "ADMIN";
  if (!isPathAllowedForRole(role, request.nextUrl.pathname)) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  return NextResponse.next();
}

// Mağaza için şifreli önizleme kapısı.
// - ?preview=DOGRU_SIFRE ile gelinirse 30 günlük cookie bırakıp aynı sayfanın
//   temiz (preview parametresi silinmiş) haline yönlendirir.
// - Geçerli cookie varsa dokunmadan geçirir. Cookie değeri şifrenin kendisi
//   olduğu için PREVIEW_PASSWORD değişince eski cookie'lerin hepsi geçersiz olur.
// - Cookie yoksa/yanlışsa mağaza sayfasını yapim-asamasinda sayfasına rewrite eder
//   (adres çubuğundaki URL değişmez, sadece gösterilen içerik değişir).
// - PREVIEW_PASSWORD tanımlı değilse koruma tamamen devre dışı kalır (yanlışlıkla
//   herkesi kilitlememek için).
// - PREVIEW_GATE="off" ise kapı hiç çalışmaz, site herkese açık olur (değer yoksa
//   veya "on" ise yukarıdaki davranış geçerli).
function isPreviewGateActive() {
  return process.env.PREVIEW_GATE?.trim().toLowerCase() !== "off" && Boolean(process.env.PREVIEW_PASSWORD);
}

function guardPreview(request: NextRequest) {
  if (!isPreviewGateActive()) return passStorefront(request);

  const previewPassword = process.env.PREVIEW_PASSWORD!;

  const suppliedPassword = request.nextUrl.searchParams.get("preview");
  if (suppliedPassword && suppliedPassword === previewPassword) {
    const destination = new URL(request.nextUrl);
    destination.searchParams.delete("preview");

    const response = NextResponse.redirect(destination);
    response.cookies.set(PREVIEW_COOKIE_NAME, previewPassword, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: PREVIEW_COOKIE_MAX_AGE,
      path: "/"
    });
    return response;
  }

  const cookiePassword = request.cookies.get(PREVIEW_COOKIE_NAME)?.value;
  if (cookiePassword === previewPassword) return passStorefront(request);

  return NextResponse.rewrite(new URL(PREVIEW_GATE_PATH, request.url));
}

// Onizleme kapisi gecildikten sonra: /urunler/<slug>?renk=X istegi renk secili
// ic rotaya (/urunler/<slug>/renk/<X>) rewrite edilir - adres cubugu degismez,
// her renk kendi onbellekli (ISR) sayfasindan sunulur (bkz.
// CPU_KULLANIMI_AZALTMA_PLANI.md). pathname zaten %XX kacisli geldigi icin slug
// yeniden encode edilmez; renk query'den cozulmus geldigi icin bir kez edilir.
function passStorefront(request: NextRequest) {
  const renk = request.nextUrl.searchParams.get("renk");
  const match = renk ? /^\/urunler\/([^/]+)$/.exec(request.nextUrl.pathname) : null;
  if (!renk || !match) return NextResponse.next();
  return NextResponse.rewrite(new URL(`/urunler/${match[1]}/renk/${encodeURIComponent(renk)}`, request.url));
}

// Eski katalog adresleri (/urunler?kategori=gomlek&cinsiyet=Erkek) temiz
// yollara 301 ile yonlenir (bkz. SEO_FAZ3_KATEGORI_URL_PLANI.md). Diger
// parametreler (siralama, filtre) korunur. Arama (?ara=) /urunler'de kalir.
function redirectLegacyCatalog(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  if (params.has("ara") || (!params.has("kategori") && !params.has("cinsiyet"))) return null;
  const rawCategory = params.get("kategori") || null;
  const category = rawCategory ? (LEGACY_CATEGORY_SLUGS[rawCategory] ?? rawCategory) : null;
  const destination = new URL(catalogHref({ gender: params.get("cinsiyet"), category }), request.url);
  params.forEach((value, key) => {
    if (key !== "kategori" && key !== "cinsiyet") destination.searchParams.append(key, value);
  });
  return NextResponse.redirect(destination, 301);
}

// Sifre sifirlama linki (?token=): token httpOnly cereze alinir, adres parametresiz
// hale getirilir - token iceren sayfa hic cizilmez, analitik URL'de gormez.
function stashResetToken(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");
  if (!token) return null;
  const response = NextResponse.redirect(new URL(RESET_PATH, request.url), 303);
  response.cookies.set(RESET_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: RESET_COOKIE_MAX_AGE,
    path: "/"
  });
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === RESET_PATH) {
    const stashed = stashResetToken(request);
    if (stashed) return stashed;
  }

  if (pathname === "/urunler") {
    const legacyRedirect = redirectLegacyCatalog(request);
    if (legacyRedirect) return legacyRedirect;
  }

  // Yapim-asamasinda sayfasina dogrudan gelen istek. Kapi kapaliyken ana
  // sayfaya kalici yonlenir (Google'daki "Çok yakında" sonucu dussun). Kapi
  // acikken dizine girmesin diye X-Robots-Tag verilir. noindex bilerek sayfanin
  // metadata'sinda DEGIL: kapi acikken tum magaza adresleri bu sayfaya rewrite
  // edilir, metadata'daki noindex butun siteyi Google'dan dusururdu (bkz.
  // GOOGLE_ARAMA_SONUCLARI_DUZELTME_PLANI.md bolum 6).
  if (pathname === PREVIEW_GATE_PATH) {
    if (!isPreviewGateActive()) return NextResponse.redirect(new URL("/", request.url), 301);
    const response = NextResponse.next();
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  }

  // /admin/login, arama motoru
  // dosyaları (robots.txt/sitemap.xml), Google Merchant feed'i ve public/ altındaki statik varlıklar
  // (logo vb.) her zaman erişilebilir - aksi halde önizleme şifresi
  // arkasındaki bir mağazada bu dosyalar da gizlenir ve tarayıcılar/arama
  // motorları hiç erişemez (bkz. Faz C.8), admin login/sidebar logosu da
  // bozuk görünür.
  if (
    pathname.startsWith("/admin/login") ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/feed/google.xml" ||
    /\.(png|jpe?g|svg|webp|ico|gif|woff2?|ttf)$/.test(pathname)
  ) {
    return NextResponse.next();
  }

  // /banner-onizleme: panelin banner onizleme cercevesi (panel kabugu disinda
  // tam ekran cizilsin diye /admin altinda degil), yine yalniz yoneticiye acik.
  if (pathname === "/admin" || pathname.startsWith("/admin/") || pathname === "/banner-onizleme") {
    return guardAdmin(request);
  }

  return guardPreview(request);
}

export const config = {
  // "Servis" (buyuk S) haric tutuluyor: Vega'nin Ticimax taklidi SOAP
  // entegrasyonu (bkz. src/app/Servis) gercek Ticimax magazalarinin URL
  // yapisiyla ("www.<domain>/Servis/<Servis>.svc", path yok) birebir
  // eslesmesi icin site kokune yerlestirildi - onizleme sifresi kapisina
  // takilirsa Vega SOAP istegi yerine HTML gate sayfasi alir.
  // Statik dosya uzantilari da haric: public/ gorselleri, robots.txt,
  // sitemap.xml ve feed/google.xml icin proxy hic calismaz (zaten her zaman
  // serbest birakiliyorlardi).
  matcher: ["/((?!api|Servis|_next|favicon.ico|.*\\.(?:png|jpe?g|svg|webp|ico|gif|woff2?|ttf|txt|xml)$).*)"]
};
