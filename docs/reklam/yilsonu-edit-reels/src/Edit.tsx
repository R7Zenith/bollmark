import { loadFont } from "@remotion/fonts";
import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { AKIS, AKIS_ADET, AKIS_BAS, HEDEF, HUCRELER, hucreDurumu, IZGARA_SON, KAPANIS_BAS, KARE_SURE, ODAK } from "./plan";
import type { Hucre } from "./plan";
import { yatayPlan } from "./plan-yatay";
import type { YatayPlan } from "./plan-yatay";
import { MOBIL_ADET, MOBIL_AKIS, MOBIL_KARE_SURE } from "./plan-mobil";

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
// sutun x satir; kapla: izgara ekrani kaplar (kenarlardan tasabilir), degilse genislige sigar.
function izgara(W: number, H: number, sutun = 4, satir = 4, kapla = true) {
  // Baski: 2:3 foto + ince beyaz kenar. Izgara ekrani kaplar (bosluk yok), kenarlardan hafif tasabilir.
  const kenarOran = 0.03;
  const aralik = 10;
  const oran = 1.5 * (1 - 2 * kenarOran) + 2 * kenarOran; // dis yukseklik / dis genislik
  const enGore = W / sutun - aralik;
  const disW = kapla ? Math.max(enGore, (H / satir - aralik) / oran) : enGore;
  const kenar = disW * kenarOran;
  const icW = disW - 2 * kenar;
  const icH = icW * 1.5;
  const px = disW + aralik;
  const py = icH + 2 * kenar + aralik;
  const merkez = (i: number) => ({ x: W / 2 + px * ((i % sutun) - (sutun - 1) / 2), y: H / 2 + py * (Math.floor(i / sutun) - (satir - 1) / 2) });
  return { disW, disH: icH + 2 * kenar, kenar, icW, icH, merkez };
}

// ---- 1-2) Izgara + yaklasma ----
const YAKLASMA_EGRISI = Easing.bezier(0.7, 0, 0.2, 1);
const YAKLASMA_KARE = AKIS_BAS - IZGARA_SON; // 18 kare = 0,6 sn
// cikis: dongu sonundaki geri cekilme. Izgara 0. karedeki haliyle durur, kamera cikis.hucre'den p ile geri cekilir.
type IzgaraProps = { hucreler?: Hucre[]; hedefHucre?: number; sutun?: number; satir?: number; kapla?: boolean; cikis?: { hucre: number; p: number } };
const Izgara: React.FC<IzgaraProps> = ({ hucreler = HUCRELER, hedefHucre: hedefVarsayilan = HEDEF, sutun = 4, satir = 4, kapla = true, cikis }) => {
  const frame = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const yatay = W > H;
  const g = izgara(W, H, sutun, satir, kapla);
  const kare = cikis ? 0 : Math.min(frame, IZGARA_SON); // 2,2 sn'den sonra hucreler son fotografinda durur
  const hedefHucre = cikis ? cikis.hucre : hedefVarsayilan;

  // Kamera: hedef hucreye hizla yaklasir, foto tam ekrani kaplar (akisin ilk karesiyle ayni kadraj)
  const p = cikis
    ? cikis.p
    : interpolate(frame, [IZGARA_SON, AKIS_BAS], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: YAKLASMA_EGRISI
      });
  // Yatayda foto tam yukseklige oturur ve ortada kalir (akisin ilk karesindeki orta foto ile ayni yer)
  const hedef = hucreDurumu(hucreler[hedefHucre], kare);
  const sSon = yatay ? H / g.icH : Math.max(W / g.icW, H / g.icH);
  const s = Math.exp(Math.log(sSon) * p);
  const pw = g.icW * sSon;
  const ph = g.icH * sSon;
  const od = ODAK[hedef.foto];
  const m = g.merkez(hedefHucre);
  const sonX = yatay ? W / 2 : (W - pw) * od.x + pw / 2;
  const sonY = yatay ? H / 2 : (H - ph) * od.y + ph / 2;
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
        {hucreler.map((h, i) => {
          const d = hucreDurumu(h, kare);
          const c = g.merkez(i);
          const hedefMi = i === hedefHucre;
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
                zIndex: hedefMi && (cikis || frame >= IZGARA_SON) ? 1000 : d.kare,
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

// ---- 3) Tam ekran akis: 4 foto, 2 sn'de bir sert kesme, yakinlasma yok (mobil ana sayfa: 8 foto, 1 sn) ----
const Akis: React.FC<{ liste?: number[]; sure?: number }> = ({ liste = AKIS, sure = KARE_SURE }) => {
  const frame = useCurrentFrame() - AKIS_BAS;
  const i = Math.min(liste.length - 1, Math.floor(frame / sure));
  const n = liste[i];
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

// ---- 3b) Yatay akis: her karede yan yana 3 dikey foto (~635x1080, aralari 7 px), 2 sn'de bir sert kesme ----
const AkisYatay: React.FC<{ akis: number[][] }> = ({ akis }) => {
  const frame = useCurrentFrame() - AKIS_BAS;
  const kare = akis[Math.min(AKIS_ADET - 1, Math.floor(frame / KARE_SURE))];
  return (
    <AbsoluteFill style={{ background: "#F3F0E9", flexDirection: "row", gap: 7 }}>
      {kare.map((n, i) => (
        <Img key={i} src={foto(n)} style={{ flex: 1, minWidth: 0, height: "100%", objectFit: "cover", objectPosition: odakCss(n) }} />
      ))}
    </AbsoluteFill>
  );
};

// ---- 4) Sabit yazi ----
const Yazi: React.FC = () => {
  const { width: W, height: H } = useVideoConfig();
  const dikey = H === 1920;
  const yatay = W > H;
  const golge = "0 1px 3px rgba(0,0,0,0.28), 0 2px 18px rgba(0,0,0,0.18)";
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", color: "#fff", textAlign: "center" }}>
      <div style={{ fontFamily: SERIF, fontWeight: 300, fontSize: yatay ? 210 : dikey ? 196 : 180, lineHeight: 1, letterSpacing: "0.12em", marginRight: "-0.12em", fontVariantNumeric: "lining-nums", textShadow: golge }}>
        NET %40
      </div>
      <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: yatay ? 31 : dikey ? 27 : 25, letterSpacing: "0.2em", marginRight: "-0.2em", marginTop: yatay || dikey ? 34 : 28, textShadow: golge }}>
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

// Yatay planlar bir kez uretilir (sutun x satir basina)
const yatayPlanlar = new Map<string, YatayPlan>();
const planAl = (sutun: number, satir: number) => {
  const k = `${sutun}x${satir}`;
  if (!yatayPlanlar.has(k)) yatayPlanlar.set(k, yatayPlan(sutun, satir));
  return yatayPlanlar.get(k)!;
};

// Dongu kuyrugu: kapanis yerine, bastaki yaklasmanin tersi. Son fotograf 0. karedeki izgarada hangi hucredeyse
// (yatayda son uclunun ortasi) kamera o hucreden ayni egriyle geri cekilir ve izgaranin 0. karesine iner.
// Son kare p = E(1/19); video basa dondugunde 0. kare (p = 0) geri cekilmenin bir sonraki adimidir.
export const DONGU_KARE = YAKLASMA_KARE;
const cikisHucresi = (hucreler: Hucre[], sutun: number, satir: number, foto: number) => {
  // Fotonun 0. karedeki hucreleri arasindan ortaya en yakin olan
  const aday = hucreler.map((h, i) => ({ i, f: h.durumlar[0].foto })).filter((x) => x.f === foto);
  const uzak = (i: number) => Math.abs((i % sutun) - (sutun - 1) / 2) + Math.abs(Math.floor(i / sutun) - (satir - 1) / 2);
  return aday.sort((a, b) => uzak(a.i) - uzak(b.i))[0].i;
};

export type EditProps = {
  ses: "muzik" | "yok";
  kilavuz?: boolean;
  yatay?: { sutun: number; satir: number; kapla?: boolean };
  dongu?: boolean; // kapanis yok; KAPANIS_BAS + DONGU_KARE uzunlugunda render edilir
  mobil?: boolean; // dikeyde 4 yerine 8 urun, her biri 1 sn (ana sayfa mobil)
};

export const Edit: React.FC<EditProps> = ({ ses, kilavuz, yatay, dongu, mobil }) => {
  const frame = useCurrentFrame();
  const yp = yatay ? planAl(yatay.sutun, yatay.satir) : null;
  const mb = mobil && !yp;
  const izgaraOz = yp ? { hucreler: yp.hucreler, hedefHucre: yp.hedef, sutun: yp.sutun, satir: yp.satir, kapla: yatay?.kapla ?? true } : {};
  const sonFoto = yp ? yp.akis[AKIS_ADET - 1][1] : mb ? MOBIL_AKIS[MOBIL_ADET - 1] : AKIS[AKIS_ADET - 1];
  const t = (frame - KAPANIS_BAS + 1) / (DONGU_KARE + 1);
  const cikis = dongu && frame >= KAPANIS_BAS
    ? { hucre: cikisHucresi(yp ? yp.hucreler : HUCRELER, yp ? yp.sutun : 4, yp ? yp.satir : 4, sonFoto), p: YAKLASMA_EGRISI(1 - t) }
    : undefined;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {frame < AKIS_BAS && <Izgara {...izgaraOz} />}
      {frame >= AKIS_BAS && frame < KAPANIS_BAS && (
        <>
          {yp ? <AkisYatay akis={yp.akis} /> : mb ? <Akis liste={MOBIL_AKIS} sure={MOBIL_KARE_SURE} /> : <Akis />}
          <Yazi />
        </>
      )}
      {frame >= KAPANIS_BAS && !dongu && <Kapanis />}
      {cikis && <Izgara {...izgaraOz} cikis={cikis} />}
      {kilavuz && <Kilavuz />}
      {ses === "muzik" && <Audio src={staticFile("ses-muzik.wav")} />}
    </AbsoluteFill>
  );
};
