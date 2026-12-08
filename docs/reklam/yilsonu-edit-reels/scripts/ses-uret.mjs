// Telifsiz ozgun muzik, tamamen kodla sentezlenir (disaridan ses yok, onceki videolarin muzigi kullanilmaz).
// 120 BPM, Fa majör. Bolumler src/plan.ts zamanlamasina oturur:
//   0-2,2 sn  izgara: davulsuz kalimba/marimba tinili FM pluck ostinatosu (foto karistirma hissi)
//   2,2-2,8   yaklasma: yukselen pluck kosusu, kisa nefes
//   2,8-10,8  akis: kirik deep-house groove (senkoplu kick, yankili parmak siklatma, swing shaker, sub bas,
//             elektrik piyano vuruslari); Fmaj7 > Em7 > Dm7 > Cmaj7, her foto (2 sn) bir akor, kesmeler olcu basinda
//   10,8-14   kapanis: ritim durur, elektrik piyano Fmaj9 + yavaslayan pluck arpeji, yankiyla soner. Darbe/"dong" yok.
// Cikti: public/ses-muzik.wav (-14 LUFS).
import { unlinkSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { AKIS_BAS, FPS, IZGARA_SON, KAPANIS_BAS, SURE as KARE } from "../src/plan.ts";

const SR = 48000;
const SURE = KARE / FPS;
const N = Math.round(SR * SURE);
const yeni = () => new Float32Array(N);
const L = yeni(), R = yeni(); // davul (kuru)
const mL = yeni(), mR = yeni(); // melodik (kick'e gore hafif sidechain)
const gonderim = yeni(); // yanki (reverb) gonderimi, mono
const duck = new Float32Array(N).fill(1);

let tohum = 4242;
const gurultu = () => ((tohum = (tohum * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
const ekle = (buf, t0, fn, sure) => {
  const i0 = Math.floor(t0 * SR);
  const n = Math.floor(sure * SR);
  for (let i = 0; i < n && i0 + i < N; i++) if (i0 + i >= 0) buf[i0 + i] += fn(i / SR);
};
// fn bir kez hesaplanir, iki kanala ve yankiya dagitilir
const yaz = (bL, bR, t0, fn, sure, pan = 0, gon = 0) => {
  const i0 = Math.floor(t0 * SR);
  const n = Math.floor(sure * SR);
  for (let i = 0; i < n && i0 + i < N; i++) {
    if (i0 + i < 0) continue;
    const v = fn(i / SR);
    bL[i0 + i] += v * (1 - Math.max(0, pan));
    bR[i0 + i] += v * (1 + Math.min(0, pan));
    if (gon) gonderim[i0 + i] += v * gon;
  }
};
const mf = (m) => 440 * Math.pow(2, (m - 69) / 12);
const S = 0.125; // 16'lik
const T_IZGARA = IZGARA_SON / FPS, T_AKIS = AKIS_BAS / FPS, T_KAPANIS = KAPANIS_BAS / FPS;

// ---- Calgilar ----
const pluck = (t0, m, guc, pan = 0, gon = 0.35) => {
  const f = mf(m);
  yaz(mL, mR, t0, (x) =>
    Math.sin(2 * Math.PI * f * x + 1.8 * Math.exp(-x * 25) * Math.sin(2 * Math.PI * f * 3.5 * x)) * Math.exp(-x * 7) * Math.min(1, x / 0.002) * guc,
  0.9, pan, gon);
};
const epiano = (t0, notalar, sure, guc, gon = 0.3) => {
  notalar.forEach((m, k) => {
    const f = mf(m) * (k % 2 ? 1.0015 : 0.9985);
    yaz(mL, mR, t0 + k * 0.008, (x) => {
      const tine = 0.25 * Math.exp(-x * 30) * Math.sin(2 * Math.PI * 14 * f * x);
      const v = Math.sin(2 * Math.PI * f * x + 1.2 * Math.exp(-x * 4) * Math.sin(2 * Math.PI * f * x) + tine);
      const birak = x > sure - 0.06 ? Math.max(0, (sure - x) / 0.06) : 1;
      return v * (1 + 0.15 * Math.sin(2 * Math.PI * 5 * x)) * Math.exp(-x * 1.6) * Math.min(1, x / 0.004) * birak * guc;
    }, sure, (k / (notalar.length - 1) - 0.5) * 0.5, gon);
  });
};
const bas = (t0, m, sure, guc, sonum = 0) => {
  const f = mf(m);
  yaz(mL, mR, t0, (x) => {
    const v = Math.sin(2 * Math.PI * f * x) + 0.3 * Math.sin(4 * Math.PI * f * x);
    const zarf = Math.min(1, x / 0.006) * (x > sure - 0.04 ? Math.max(0, (sure - x) / 0.04) : 1);
    return Math.tanh(v * 1.4) * zarf * Math.exp(-x * sonum) * guc;
  }, sure);
};
const kick = (t0) => {
  let faz = 0;
  yaz(L, R, t0, (x) => {
    faz += (2 * Math.PI * (45 + 120 * Math.exp(-x * 35))) / SR;
    return (Math.sin(faz) * Math.exp(-x * 7) + gurultu() * 0.15 * Math.exp(-x * 300)) * 0.8;
  }, 0.35);
  const i0 = Math.floor(t0 * SR);
  for (let i = 0; i < SR * 0.22 && i0 + i < N; i++) duck[i0 + i] = Math.min(duck[i0 + i], 0.55 + 0.45 * (i / (SR * 0.22)));
};
const snap = (t0) => {
  let lp = 0, once = 0;
  yaz(L, R, t0, (x) => {
    const g = gurultu(); const h = g - once; once = g;
    lp += 0.45 * (h - lp);
    const zarf = Math.exp(-x * 45) + (x > 0.008 ? 0.7 * Math.exp(-(x - 0.008) * 60) : 0);
    return lp * zarf * 0.42;
  }, 0.25, 0.1, 0.6);
};
const shaker = (t0, guc) => {
  let once = 0;
  yaz(L, R, t0, (x) => { const g = gurultu(); const h = g - once; once = g; return h * Math.exp(-x * 55) * guc; }, 0.07, -0.3);
};

// ---- 0-2,2 sn: izgara, pluck ostinatosu (Fmaj7) ----
{
  const motif = [65, 72, 69, 76, 72, 69, 77, 72];
  for (let k = 0; 0.05 + k * S < T_IZGARA - 0.05; k++) {
    const t = 0.05 + k * S;
    pluck(t, motif[k % 8], 0.24 + 0.1 * (t / T_IZGARA), k % 2 ? 0.3 : -0.3);
  }
  epiano(0.05, [53, 57, 60, 64], T_IZGARA, 0.1, 0.4);
}
// ---- 2,2-2,8 sn: yukselen kosu ----
[69, 72, 76, 77, 81, 84, 88, 89].forEach((m, k) => pluck(T_IZGARA + k * 0.0625, m, 0.24 + k * 0.02, (k / 7 - 0.5) * 0.8, 0.5));

// ---- 2,8-10,8 sn: groove, olcu basina bir akor ----
const OLCULER = [
  { kok: 41, akor: [53, 57, 60, 64] }, // Fmaj7
  { kok: 40, akor: [52, 55, 59, 62] }, // Em7
  { kok: 38, akor: [50, 53, 57, 60] }, // Dm7
  { kok: 36, akor: [48, 52, 55, 59] } // Cmaj7
];
OLCULER.forEach(({ kok, akor }, o) => {
  const t0 = T_AKIS + o * 16 * S;
  const st = (n) => t0 + n * S;
  for (const n of [0, 6, 10]) kick(st(n));
  for (const n of [4, 12]) snap(st(n));
  for (let n = 0; n < 16; n++) shaker(st(n) + (n % 2 ? 0.022 : 0), n % 4 === 2 ? 0.09 : 0.05);
  for (const [n, d, okt] of [[0, 0.3, 0], [3, 0.1, 12], [7, 0.2, 0], [10, 0.25, 0], [14, 0.1, 12]]) bas(st(n), kok + okt, d, 0.3);
  epiano(st(0), akor, 0.9, 0.07);
  epiano(st(7), akor, 0.2, 0.06);
  epiano(st(11), akor, 0.25, 0.06);
  const ust = [akor[3] + 12, akor[1] + 12, akor[2] + 12, akor[3] + 12, akor[0] + 24];
  [2, 5, 8, 11, 14].forEach((n, k) => pluck(st(n), ust[k], 0.07, k % 2 ? 0.35 : -0.35));
});

// ---- 10,8 sn: kapanis, Fmaj9 + yavaslayan arpej ----
epiano(T_KAPANIS, [53, 57, 60, 64, 67], SURE - T_KAPANIS, 0.12, 0.45);
bas(T_KAPANIS, 41, 2.4, 0.2, 2.2);
[[0, 77], [0.18, 72], [0.4, 76], [0.7, 69], [1.1, 79], [1.6, 72]].forEach(([dt, m], k) => pluck(T_KAPANIS + dt, m, 0.24 - k * 0.02, k % 2 ? 0.25 : -0.25, 0.5));

// ---- Yanki (Schroeder: 4 tarak + 2 tum geciren), melodik veriyoluna sidechain, karisim ----
const yanki = (gecikmeKaydir) => {
  const cikis = yeni();
  for (const d0 of [1557, 1617, 1491, 1422]) {
    const d = Math.round(((d0 + gecikmeKaydir) * SR) / 44100);
    const buf = new Float32Array(d);
    let j = 0, lp = 0;
    for (let i = 0; i < N; i++) {
      const y = buf[j];
      lp += 0.3 * (y - lp);
      buf[j] = gonderim[i] + lp * 0.8;
      cikis[i] += y * 0.25;
      j = (j + 1) % d;
    }
  }
  for (const d0 of [225, 556]) {
    const d = Math.round((d0 * SR) / 44100);
    const buf = new Float32Array(d);
    let j = 0;
    for (let i = 0; i < N; i++) {
      const b = buf[j];
      const x = cikis[i];
      const y = -0.5 * x + b;
      buf[j] = x + 0.5 * y;
      cikis[i] = y;
      j = (j + 1) % d;
    }
  }
  return cikis;
};
const yL = yanki(0), yR = yanki(23);
for (let i = 0; i < N; i++) {
  L[i] += mL[i] * duck[i] + yL[i] * 0.35;
  R[i] += mR[i] * duck[i] + yR[i] * 0.35;
}

// Son 0,4 sn yumusak kapanis, master tanh
const bitir = (bL, bR) => {
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const g = t > SURE - 0.4 ? (SURE - t) / 0.4 : 1;
    bL[i] = Math.tanh(bL[i] * 1.1) * g;
    bR[i] = Math.tanh(bR[i] * 1.1) * g;
  }
};
bitir(L, R);

const wavYaz = (dosya, bL, bR) => {
  const v = Buffer.alloc(44 + N * 4);
  v.write("RIFF", 0); v.writeUInt32LE(36 + N * 4, 4); v.write("WAVE", 8);
  v.write("fmt ", 12); v.writeUInt32LE(16, 16); v.writeUInt16LE(1, 20); v.writeUInt16LE(2, 22);
  v.writeUInt32LE(SR, 24); v.writeUInt32LE(SR * 4, 28); v.writeUInt16LE(4, 32); v.writeUInt16LE(16, 34);
  v.write("data", 36); v.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) {
    v.writeInt16LE(Math.round(Math.max(-1, Math.min(1, bL[i])) * 32767), 44 + i * 4);
    v.writeInt16LE(Math.round(Math.max(-1, Math.min(1, bR[i])) * 32767), 46 + i * 4);
  }
  writeFileSync(dosya, v);
};
// Seviye: olculen yukseklige gore tek dogrusal kazanc -> -14 LUFS.
// Olcum Remotion'in ffmpeg'indeki loudnorm ile (yalniz olcer); kazanc ve tepe sinirlama burada.
const olc = (dosya) => {
  const out = execFileSync(`npx remotion ffmpeg -hide_banner -nostats -i ${dosya} -af loudnorm=print_format=json -f null - 2>&1`, { shell: true, encoding: "utf8" });
  const j = JSON.parse(out.slice(out.lastIndexOf("{"), out.lastIndexOf("}") + 1));
  return { I: Number(j.input_i), tepe: Number(j.input_tp) };
};
const sinirla = (x) => { // 0,8 ustu yumusak diz, en fazla ~0,89 (-1 dBFS)
  const a = Math.abs(x), e = 0.8;
  return a <= e ? x : Math.sign(x) * (e + 0.09 * Math.tanh((a - e) / 0.09));
};
wavYaz("public/ham-muzik.wav", L, R);
const ham = olc("public/ham-muzik.wav");
unlinkSync("public/ham-muzik.wav");
let kazanc = 0;
for (let tur = 0; tur < 3; tur++) { // sinirlayici yuksekligi biraz dusurur; iki uc turda -14'e oturur
  const k = Math.pow(10, (-14 - ham.I + kazanc) / 20);
  const yL = L.map((x) => sinirla(x * k)), yR = R.map((x) => sinirla(x * k));
  wavYaz("public/ses-muzik.wav", yL, yR);
  const o = olc("public/ses-muzik.wav");
  if (Math.abs(o.I + 14) < 0.15) break;
  kazanc += -14 - o.I;
}
const m = olc("public/ses-muzik.wav");
console.log(`muzik: ${m.I} LUFS, tepe ${m.tepe} dBTP`);
