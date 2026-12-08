import { loadFont } from "@remotion/fonts";
import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { AKIS, AKIS_ADET, AKIS_BAS, HEDEF, HUCRELER, hucreDurumu, IZGARA_SON, KAPANIS_BAS, KARE_SURE, ODAK } from "./plan";

// ---- Fontlar: Cormorant Garamond (serif, OFL), Inter (sans, OFL). Turkce harfler latin-ext dosyasinda ----
const LATIN = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
const LATIN_EXT = "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";
for (const [family, dosya, weight] of [
  ["Cormorant Garamond", "cormorant-garamond", "300"],
  ["Cormorant Garamond", "cormorant-garamond", "400"],
  ["Inter", "inter", "500"],
  ["Jost", "jost", "500"]
]) {
  loadFont({ family, url: staticFile(`${dosya}-latin-${weight}-normal.woff2`), unicodeRange: LATIN, weight });
  loadFont({ family, url: staticFile(`${dosya}-latin-ext-${weight}-normal.woff2`), unicodeRange: LATIN_EXT, weight });
}
const SERIF = "'Cormorant Garamond', serif";
const SANS = "'Inter', sans-serif";
const JOST = "'Jost', sans-serif";

const foto = (n: number) => staticFile(`foto-${n}.jpg`);
const odakCss = (n: number) => `${ODAK[n].x * 100}% ${ODAK[n].y * 100}%`;

// ---- Izgara olculeri ----
function izgara(W: number, H: number) {
  // Baski: 2:3 foto + ince beyaz kenar. Izgara ekrani kaplar (bosluk yok), kenarlardan hafif tasabilir.
  const kenarOran = 0.03;
  const aralik = 10;
  const oran = 1.5 * (1 - 2 * kenarOran) + 2 * kenarOran; // dis yukseklik / dis genislik
  const disW = Math.max(W / 4 - aralik, (H / 4 - aralik) / oran);
  const kenar = disW * kenarOran;
  const icW = disW - 2 * kenar;
  const icH = icW * 1.5;
  const px = disW + aralik;
  const py = icH + 2 * kenar + aralik;
  const merkez = (i: number) => ({ x: W / 2 + px * ((i % 4) - 1.5), y: H / 2 + py * (Math.floor(i / 4) - 1.5) });
  return { disW, disH: icH + 2 * kenar, kenar, icW, icH, merkez };
}

// ---- 1-2) Izgara + yaklasma ----
const Izgara: React.FC = () => {
  const frame = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const g = izgara(W, H);
  const kare = Math.min(frame, IZGARA_SON); // 2,2 sn'den sonra hucreler son fotografinda durur

  // Kamera: hedef hucreye hizla yaklasir, foto tam ekrani kaplar (akisin ilk karesiyle ayni kadraj)
  const p = interpolate(frame, [IZGARA_SON, AKIS_BAS], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.7, 0, 0.2, 1)
  });
  const hedef = hucreDurumu(HUCRELER[HEDEF], IZGARA_SON);
  const sSon = Math.max(W / g.icW, H / g.icH);
  const s = Math.exp(Math.log(sSon) * p);
  const pw = g.icW * sSon;
  const ph = g.icH * sSon;
  const od = ODAK[hedef.foto];
  const m = g.merkez(HEDEF);
  const sonX = (W - pw) * od.x + pw / 2;
  const sonY = (H - ph) * od.y + ph / 2;
  const P = { x: m.x + (sonX - m.x) * p, y: m.y + (sonY - m.y) * p };

  return (
    <AbsoluteFill style={{ background: "#F3F0E9" }}>
      <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, opacity: 0.35, mixBlendMode: "multiply" }}>
        <filter id="kagit">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={7} stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.47  0 0 0 0 0.42  0 0 0 0.25 0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#kagit)" />
      </svg>
      <div
        style={{
          position: "absolute",
          inset: 0,
          transformOrigin: "0 0",
          transform: `translate(${P.x}px, ${P.y}px) scale(${s}) translate(${-m.x}px, ${-m.y}px)`
        }}
      >
        {HUCRELER.map((h, i) => {
          const d = hucreDurumu(h, kare);
          const c = g.merkez(i);
          const hedefMi = i === HEDEF;
          const aci = hedefMi ? d.aci * (1 - p) : d.aci;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: c.x - g.disW / 2,
                top: c.y - g.disH / 2,
                width: g.disW,
                height: g.disH,
                padding: g.kenar,
                boxSizing: "border-box",
                background: "#FDFCF8",
                transform: `rotate(${aci}deg)`,
                zIndex: hedefMi && frame >= IZGARA_SON ? 1000 : d.kare,
                boxShadow: hedefMi && p > 0 ? "none" : "0 1px 2px rgba(40,30,20,0.22), 0 6px 16px rgba(40,30,20,0.18)"
              }}
            >
              <Img src={foto(d.foto)} style={{ width: g.icW, height: g.icH, objectFit: "cover", display: "block" }} />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---- 3) Tam ekran akis: 4 foto, 2 sn'de bir sert kesme, yakinlasma yok ----
const Akis: React.FC = () => {
  const frame = useCurrentFrame() - AKIS_BAS;
  const i = Math.min(AKIS_ADET - 1, Math.floor(frame / KARE_SURE));
  const n = AKIS[i];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Img
        src={foto(n)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: odakCss(n)
        }}
      />
    </AbsoluteFill>
  );
};

// ---- 4) Sabit yazi ----
const Yazi: React.FC = () => {
  const { height: H } = useVideoConfig();
  const dikey = H === 1920;
  const golge = "0 1px 3px rgba(0,0,0,0.28), 0 2px 18px rgba(0,0,0,0.18)";
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", color: "#fff", textAlign: "center" }}>
      <div style={{ fontFamily: SERIF, fontWeight: 300, fontSize: dikey ? 196 : 180, lineHeight: 1, letterSpacing: "0.12em", marginRight: "-0.12em", fontVariantNumeric: "lining-nums", textShadow: golge }}>
        NET %40
      </div>
      <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: dikey ? 27 : 25, letterSpacing: "0.2em", marginRight: "-0.2em", marginTop: dikey ? 34 : 28, textShadow: golge }}>
        TÜM ÜRÜNLERDE · 31 ARALIK'A KADAR
      </div>
    </AbsoluteFill>
  );
};

// ---- 5) Kapanis ----
const Kapanis: React.FC = () => {
  const frame = useCurrentFrame() - KAPANIS_BAS;
  const { height: H } = useVideoConfig();
  const dikey = H === 1920;
  const gir = (gecikme: number) => interpolate(frame, [gecikme, gecikme + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const satir = (gecikme: number): React.CSSProperties => ({ opacity: gir(gecikme), translate: `0 ${(1 - gir(gecikme)) * 14}px` });
  return (
    <AbsoluteFill style={{ background: "#F3F0E9", alignItems: "center", justifyContent: "center", color: "#111", textAlign: "center" }}>
      <Img src={staticFile("logo.png")} style={{ width: dikey ? 780 : 700, ...satir(0) }} />
      <div style={{ fontFamily: JOST, fontWeight: 500, color: "#C8102E", fontSize: dikey ? 118 : 104, lineHeight: 1, letterSpacing: "0.08em", marginRight: "-0.08em", marginTop: dikey ? 90 : 64, ...satir(6) }}>
        %40 İNDİRİM
      </div>
      <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: dikey ? 30 : 27, letterSpacing: "0.2em", marginRight: "-0.2em", marginTop: dikey ? 56 : 40, ...satir(12) }}>BOLLMARK.COM</div>
      <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: dikey ? 24 : 22, letterSpacing: "0.02em", marginTop: dikey ? 18 : 14, opacity: 0.6 * gir(16) }}>
        1.500 TL ve üzeri siparişte kargo ücretsiz
      </div>
    </AbsoluteFill>
  );
};

// Guvenli alan kilavuzu (yalniz Studio onizlemesi)
const Kilavuz: React.FC = () => {
  const { height: H } = useVideoConfig();
  if (H !== 1920) return null;
  const cizgi: React.CSSProperties = { position: "absolute", left: 0, right: 0, borderTop: "3px dashed #ff2d55" };
  return (
    <AbsoluteFill style={{ zIndex: 5000 }}>
      <div style={{ ...cizgi, top: 250 }} />
      <div style={{ ...cizgi, top: H - 400 }} />
    </AbsoluteFill>
  );
};

export type EditProps = { ses: "muzik" | "yok"; kilavuz?: boolean };

export const Edit: React.FC<EditProps> = ({ ses, kilavuz }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {frame < AKIS_BAS && <Izgara />}
      {frame >= AKIS_BAS && frame < KAPANIS_BAS && (
        <>
          <Akis />
          <Yazi />
        </>
      )}
      {frame >= KAPANIS_BAS && <Kapanis />}
      {kilavuz && <Kilavuz />}
      {ses === "muzik" && <Audio src={staticFile("ses-muzik.wav")} />}
    </AbsoluteFill>
  );
};
