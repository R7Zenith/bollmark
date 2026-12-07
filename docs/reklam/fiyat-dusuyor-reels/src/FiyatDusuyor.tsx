import { loadFont } from "@remotion/fonts";
import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig
} from "remotion";
import veri from "./urunler.json";

// ---- Zamanlama (30 fps, 120 BPM: 1 vurus = 15 kare) ----
export const SURE = 420; // 14,0 sn
const GIRIS_SON = 45; // 1,5 sn
const URUN_SURE = 75; // 2,5 sn
const KAPANIS_BAS = GIRIS_SON + 4 * URUN_SURE; // 345 = 11,5 sn
const GECIS = 10; // sagdan kayarak gecis
const SAYAC_BAS = 16; // urun girdikten sonra sayac baslangici (kare); 60. kare (kapak) sayactan once, net
const SAYAC_SURE = 24; // 0,8 sn

// ---- Renkler ----
const KREM = "#FAF6EE";
const SAMPANYA = "#E9D4A4";
const ALTIN = "linear-gradient(180deg, #FFF1C2 0%, #F7D57A 38%, #E2B24A 62%, #C8952E 100%)";

// ---- Fontlar (Bebas Neue; Turkce harfler latin-ext dosyasinda) ----
const LATIN = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
const LATIN_EXT = "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";
for (const [family, dosya] of [["Bebas Neue", "bebas-neue"], ["Anton", "anton"]]) {
  loadFont({ family, url: staticFile(`${dosya}-latin-400-normal.woff2`), unicodeRange: LATIN, weight: "400" });
  loadFont({ family, url: staticFile(`${dosya}-latin-ext-400-normal.woff2`), unicodeRange: LATIN_EXT, weight: "400" });
}
const BEBAS = "'Bebas Neue', sans-serif";
const ANTON = "'Anton', sans-serif";

type Urun = (typeof veri.urunler)[number];
const URUNLER: Urun[] = veri.urunler;

const tr = (s: string) => s.toLocaleUpperCase("tr-TR");
const sikis = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// ---- Guvenli alan ----
type Alan = { x: number; y: number; w: number; h: number };
function guvenliAlan(W: number, H: number): Alan {
  if (H === 1920) return { x: 65, y: 270, w: W - 130, h: H - 270 - 670 }; // 9:16: ust 270, alt 670, yan 65
  const mx = Math.round(W * 0.06);
  const my = Math.round(H * 0.06);
  return { x: mx, y: my, w: W - 2 * mx, h: H - 2 * my }; // 4:5: kenarlardan %6
}

const altinYazi: React.CSSProperties = {
  backgroundImage: ALTIN,
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent"
};

// ---- Zemin: mat koyu zumrut, hafif gren ----
const Zemin: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "radial-gradient(120% 90% at 50% 30%, #0E5C40 0%, #073A28 55%, #021E14 100%)" }}>
      <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, opacity: 0.09, mixBlendMode: "overlay" }}>
        <filter id="gren">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={frame % 12} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#gren)" />
      </svg>
    </AbsoluteFill>
  );
};

// ---- Sayac (odometre): her basamak ayri doner ----
const BINLIK = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

const Odometre: React.FC<{ deger: number; hiz: number; boyut: number; stil: React.CSSProperties }> = ({ deger, hiz, boyut, stil }) => {
  const tam = Math.floor(deger);
  const n = String(tam).length;
  const sutunlar: React.ReactNode[] = [];
  for (let k = n - 1; k >= 0; k--) {
    const p = 10 ** k;
    const rakam = Math.floor(deger / p) % 10;
    const kalan = deger % p;
    const kayma = k === 0 ? deger - tam : Math.max(0, kalan - (p - 1));
    const bulanik = Math.min(7, (hiz / p) * 1.2);
    sutunlar.push(
      <span key={k} style={{ display: "inline-block", width: "0.44em", height: "1em", overflow: "hidden", position: "relative", verticalAlign: "top" }}>
        <span style={{ position: "absolute", left: 0, right: 0, top: 0, translate: `0 ${-kayma}em`, filter: bulanik > 0.3 ? `blur(${bulanik}px)` : undefined, textAlign: "center" }}>
          <span style={{ display: "block", height: "1em", lineHeight: "1em", ...stil }}>{rakam}</span>
          <span style={{ display: "block", height: "1em", lineHeight: "1em", ...stil }}>{(rakam + 1) % 10}</span>
        </span>
      </span>
    );
    if (k === 3 || k === 6) sutunlar.push(<span key={`n${k}`} style={{ display: "inline-block", height: "1em", lineHeight: "1em", ...stil }}>.</span>);
  }
  return (
    <span style={{ fontFamily: BEBAS, fontSize: boyut, lineHeight: "1em", display: "inline-flex", alignItems: "flex-start", whiteSpace: "nowrap" }}>
      {sutunlar}
      <span style={{ display: "inline-block", height: "1em", lineHeight: "1em", marginLeft: "0.2em", ...stil }}>TL</span>
    </span>
  );
};

// ---- Giris: FIYAT DUSUYOR ----
const Giris: React.FC<{ alan: Alan; dikey: boolean }> = ({ alan, dikey }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const dus = (gecikme: number) => spring({ frame: frame - gecikme, fps, config: { damping: 13, stiffness: 260 } });
  const k1 = dus(0);
  const k2 = dus(5);
  const alt = interpolate(frame, [10, 18], [0, 1], { ...sikis, easing: Easing.out(Easing.cubic) });
  const buyuk = dikey ? 250 : 230;
  const logo = interpolate(frame, [0, 8], [0, 1], { ...sikis, easing: Easing.out(Easing.cubic) });
  return (
    <div style={{ position: "absolute", left: alan.x, top: alan.y, width: alan.w, height: alan.h, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <Img src={staticFile("logo.png")} style={{ width: dikey ? 360 : 320, marginBottom: dikey ? 44 : 30, opacity: logo, translate: `0 ${(1 - logo) * -20}px` }} />
      {/* lineHeight 1.15: İ ve Ü noktalari altin dolgunun (background-clip) icinde kalsin */}
      <div style={{ fontFamily: BEBAS, fontSize: buyuk, lineHeight: 1.15, textAlign: "center" }}>
        <div style={{ ...altinYazi, marginBottom: "-0.22em", translate: `0 ${(1 - k1) * -260}px`, opacity: Math.min(1, k1 * 2) }}>{tr("Fiyat")}</div>
        <div style={{ ...altinYazi, translate: `0 ${(1 - k2) * -260}px`, opacity: Math.min(1, k2 * 2) }}>{tr("Düşüyor")}</div>
      </div>
      <div style={{ marginTop: 34, display: "flex", alignItems: "center", gap: 22, opacity: alt, translate: `0 ${(1 - alt) * 24}px` }}>
        <span style={{ width: 60, height: 3, background: SAMPANYA }} />
        <span style={{ fontFamily: BEBAS, fontSize: dikey ? 78 : 70, letterSpacing: "0.08em", color: SAMPANYA }}>{tr("Yılsonu İndirimi")}</span>
        <span style={{ width: 60, height: 3, background: SAMPANYA }} />
      </div>
    </div>
  );
};

// ---- Urun sahnesi ----
const UrunSahnesi: React.FC<{ urun: Urun; alan: Alan; dikey: boolean }> = ({ urun, alan, dikey }) => {
  const frame = useCurrentFrame(); // sahne basindan itibaren
  // 9:16'da guvenli alan 980 px: ad ve fiyat sikistirildi, kalan yukseklik fotografa
  const adH = dikey ? 104 : 132;
  const eskiH = dikey ? 46 : 56;
  const buyukBoyut = dikey ? 122 : 140;
  const fiyatH = eskiH + (dikey ? 4 : 8) + buyukBoyut;
  const bosluk = dikey ? 12 : 20;
  const kartH = alan.h - adH - fiyatH - 2 * bosluk;
  const pad = dikey ? 14 : 22;
  const oran = urun.gorselEn / urun.gorselBoy;
  let fotoH = kartH - 2 * pad;
  let fotoW = fotoH * oran;
  if (fotoW + 2 * pad > alan.w) {
    fotoW = alan.w - 2 * pad;
    fotoH = fotoW / oran;
  }
  const kartW = fotoW + 2 * pad;

  // Sayac
  const t = interpolate(frame, [SAYAC_BAS, SAYAC_BAS + SAYAC_SURE], [0, 1], { ...sikis, easing: Easing.out(Easing.cubic) });
  const eski = urun.eskiCents / 100;
  const yeni = urun.yeniCents / 100;
  const deger = eski + (yeni - eski) * t;
  const tOnce = interpolate(frame - 1, [SAYAC_BAS, SAYAC_BAS + SAYAC_SURE], [0, 1], { ...sikis, easing: Easing.out(Easing.cubic) });
  const hiz = Math.abs((t - tOnce) * (eski - yeni));
  const indi = frame >= SAYAC_BAS + SAYAC_SURE;
  const sonra = frame - (SAYAC_BAS + SAYAC_SURE);
  const kucukGir = interpolate(sonra, [0, 8], [0, 1], { ...sikis, easing: Easing.out(Easing.cubic) });
  const cizgi = interpolate(sonra, [3, 11], [0, 100], sikis);
  const rozet = spring({ frame: sonra - 4, fps: 30, config: { damping: 12, stiffness: 240 } });
  const vurgu = indi ? interpolate(sonra, [0, 4, 12], [1, 1.1, 1], sikis) : 1;
  const tamSayi = urun.yeniCents % 100 === 0 && urun.eskiCents % 100 === 0;

  // Sayacin son hali sitedeki yazimla birebir olmali (veritabanindan okunan formatExactPrice)
  if (tamSayi && `${BINLIK(urun.yeniCents / 100)} TL` !== urun.yeniYazi) throw new Error(`Fiyat yazimi uyusmuyor: ${urun.kod}`);

  return (
    <div style={{ position: "absolute", left: alan.x, top: alan.y, width: alan.w, height: alan.h }}>
      {/* Urun adi */}
      <div style={{ height: adH, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
        <div
          style={{
            fontFamily: BEBAS,
            fontSize: dikey ? 50 : 62,
            lineHeight: 1.02,
            color: KREM,
            textAlign: "center",
            letterSpacing: "0.02em",
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            maxWidth: alan.w
          }}
        >
          {tr(urun.ad)}
        </div>
      </div>
      {/* Krem kart */}
      <div style={{ height: kartH, marginTop: bosluk, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ width: kartW, height: fotoH + 2 * pad, background: KREM, borderRadius: dikey ? 24 : 30, padding: pad, boxShadow: "0 28px 60px rgba(0,0,0,0.38), 0 4px 14px rgba(0,0,0,0.2)" }}>
          <Img src={staticFile(urun.gorsel)} style={{ width: fotoW, height: fotoH, objectFit: "contain", borderRadius: 14, display: "block" }} />
        </div>
      </div>
      {/* Fiyat */}
      <div style={{ height: fiyatH, marginTop: bosluk, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end" }}>
        <div style={{ height: eskiH, position: "relative", opacity: kucukGir, translate: `0 ${(1 - kucukGir) * 30}px` }}>
          <span style={{ fontFamily: BEBAS, fontSize: eskiH - 2, lineHeight: `${eskiH}px`, color: SAMPANYA, opacity: 0.8 }}>{urun.eskiYazi}</span>
          <span style={{ position: "absolute", left: -4, top: "50%", height: 4, width: `calc(${cizgi}% + 8px)`, background: SAMPANYA, borderRadius: 2 }} />
        </div>
        <div style={{ display: "flex", alignItems: "center", marginTop: dikey ? 4 : 8 }}>
          <div style={{ scale: String(vurgu) }}>
            {tamSayi ? (
              <Odometre deger={indi ? yeni : deger} hiz={indi ? 0 : hiz} boyut={buyukBoyut} stil={indi ? altinYazi : { color: KREM }} />
            ) : (
              <span style={{ fontFamily: BEBAS, fontSize: buyukBoyut, lineHeight: "1em", ...(indi ? altinYazi : { color: KREM }) }}>
                {indi ? urun.yeniYazi : urun.eskiYazi}
              </span>
            )}
          </div>
          {/* Rozet yerini acarak gelir: inisten once fiyat tam ortada */}
          <div style={{ width: 216 * Math.min(1, rozet), flexShrink: 0, display: "flex", justifyContent: "flex-start" }}>
          <div
            style={{
              flexShrink: 0,
              marginLeft: 26,
              opacity: Math.min(1, rozet * 1.5),
              scale: String(0.6 + 0.4 * rozet),
              border: `3px solid ${SAMPANYA}`,
              borderRadius: 14,
              padding: "8px 16px 4px",
              fontFamily: BEBAS,
              fontSize: 42,
              lineHeight: 1,
              color: SAMPANYA,
              textAlign: "center",
              letterSpacing: "0.04em"
            }}
          >
            {tr("Sepette")}
            <br />
            <span style={{ ...altinYazi, fontSize: 52 }}>{tr("Net %40")}</span>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---- Kapanis ----
const Kapanis: React.FC<{ alan: Alan; dikey: boolean }> = ({ alan, dikey }) => {
  const frame = useCurrentFrame();
  const gir = (g: number) => interpolate(frame - g, [0, 9], [0, 1], { ...sikis, easing: Easing.out(Easing.cubic) });
  const satir = (g: number): React.CSSProperties => ({ opacity: gir(g), translate: `0 ${(1 - gir(g)) * 30}px` });
  return (
    <div style={{ position: "absolute", left: alan.x, top: alan.y, width: alan.w, height: alan.h, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
      <div style={{ ...satir(6), fontFamily: BEBAS, fontSize: dikey ? 104 : 96, lineHeight: 1, color: KREM, letterSpacing: "0.03em" }}>{tr("Tüm ürünlerde")}</div>
      <div style={{ ...satir(10), fontFamily: BEBAS, fontSize: dikey ? 270 : 240, lineHeight: 0.95, ...altinYazi }}>{tr("Net %40")}</div>
      <div style={{ ...satir(16), fontFamily: BEBAS, fontSize: dikey ? 72 : 66, lineHeight: 1, color: SAMPANYA, marginTop: 12, letterSpacing: "0.04em" }}>
        {tr("31 Aralık 23:59'a kadar")}
      </div>
      <div style={{ ...satir(22), marginTop: dikey ? 46 : 36, background: KREM, borderRadius: 999, padding: "10px 46px 14px", boxShadow: "0 18px 40px rgba(0,0,0,0.35)" }}>
        <span style={{ fontFamily: ANTON, fontSize: dikey ? 70 : 64, lineHeight: 1.1, color: "#06301F" }}>bollmark.com</span>
      </div>
      <div style={{ ...satir(28), marginTop: dikey ? 34 : 28, fontFamily: BEBAS, fontSize: 40, color: SAMPANYA, opacity: 0.9 * gir(28), letterSpacing: "0.04em" }}>
        {tr("1.500 TL ve üzeri siparişte kargo ücretsiz")}
      </div>
      <Img src={staticFile("logo.png")} style={{ ...satir(30), marginTop: dikey ? 40 : 32, width: 190, opacity: 0.85 * gir(30) }} />
    </div>
  );
};

// ---- Sagdan kayan sahne kabi ----
const Kayan: React.FC<{ bas: number; son: number; ilk?: boolean; children: React.ReactNode }> = ({ bas, son, ilk, children }) => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  if (frame < bas || frame >= son + GECIS) return null;
  const egri = Easing.bezier(0.16, 1, 0.3, 1);
  const gir = ilk ? 0 : interpolate(frame, [bas, bas + GECIS], [width, 0], { ...sikis, easing: egri });
  const cik = interpolate(frame, [son, son + GECIS], [0, -width], { ...sikis, easing: egri });
  return <AbsoluteFill style={{ translate: `${gir + cik}px 0` }}>{children}</AbsoluteFill>;
};

export const FiyatDusuyor: React.FC = () => {
  const { width, height } = useVideoConfig();
  const alan = guvenliAlan(width, height);
  const dikey = height === 1920;
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Zemin />
      <Kayan bas={0} son={GIRIS_SON} ilk>
        <Giris alan={alan} dikey={dikey} />
      </Kayan>
      {URUNLER.map((u, i) => {
        const bas = GIRIS_SON + i * URUN_SURE;
        return (
          <Kayan key={u.kod} bas={bas} son={i === URUNLER.length - 1 ? KAPANIS_BAS : bas + URUN_SURE}>
            <Kaydir bas={bas}>
              <UrunSahnesi urun={u} alan={alan} dikey={dikey} />
            </Kaydir>
          </Kayan>
        );
      })}
      <Kayan bas={KAPANIS_BAS} son={SURE + 100}>
        <Kaydir bas={KAPANIS_BAS}>
          <Kapanis alan={alan} dikey={dikey} />
        </Kaydir>
      </Kayan>
      <Audio src={staticFile("muzik.wav")} />
    </AbsoluteFill>
  );
};

// Sahne icindeki bilesenlerin kare sayaci sahne basindan baslasin
const Kaydir: React.FC<{ bas: number; children: React.ReactNode }> = ({ bas, children }) => (
  <Sequence from={bas} layout="none">
    {children}
  </Sequence>
);

// ---- Studio icin guvenli alan kilavuzu (render edilmez) ----
export const GuvenliAlanOnizleme: React.FC = () => {
  const { width, height } = useVideoConfig();
  const a = guvenliAlan(width, height);
  const golge = "rgba(255,40,40,0.28)";
  return (
    <AbsoluteFill>
      <FiyatDusuyor />
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width, height: a.y, background: golge }} />
        <div style={{ position: "absolute", left: 0, top: a.y + a.h, width, height: height - a.y - a.h, background: golge }} />
        <div style={{ position: "absolute", left: 0, top: a.y, width: a.x, height: a.h, background: golge }} />
        <div style={{ position: "absolute", left: a.x + a.w, top: a.y, width: width - a.x - a.w, height: a.h, background: golge }} />
        <div style={{ position: "absolute", left: a.x, top: a.y, width: a.w, height: a.h, outline: "4px dashed #ff3b3b" }} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
