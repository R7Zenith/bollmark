// Telifsiz ses: muzik ve efektler tamamen kodla sentezlenir (disaridan ses yok).
// 120 BPM hafif ritim + fiyat inerken "tik tik" sayac + inis bitince "ding".
// Cikti: public/muzik-ham.wav -> (ffmpeg loudnorm, ~-14 LUFS) public/muzik.wav
// Zamanlar src/FiyatDusuyor.tsx ile ayni: giris 1,5 sn, urun 2,5 sn, sayac urun+16 kare, 24 kare.
import { unlinkSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const SR = 48000;
const SURE = 14;
const N = SR * SURE;
const L = new Float32Array(N);
const R = new Float32Array(N);
const muzikL = new Float32Array(N);
const muzikR = new Float32Array(N);
const duck = new Float32Array(N).fill(1);

let tohum = 12345;
const gurultu = () => ((tohum = (tohum * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
const ekle = (buf, t0, fn, sure) => {
  const i0 = Math.floor(t0 * SR);
  const n = Math.floor(sure * SR);
  for (let i = 0; i < n && i0 + i < N; i++) if (i0 + i >= 0) buf[i0 + i] += fn(i / SR);
};
const ikisine = (bL, bR, t0, fn, sure, pan = 0) => {
  ekle(bL, t0, (t) => fn(t) * (1 - Math.max(0, pan)), sure);
  ekle(bR, t0, (t) => fn(t) * (1 + Math.min(0, pan)), sure);
};

const BPM = 120;
const VURUS = 60 / BPM; // 0,5 sn
const MUZIK_SON = 13.6;

// Kick + sidechain
for (let t = 0; t < MUZIK_SON; t += VURUS) {
  let faz = 0;
  ikisine(L, R, t, (x) => {
    const f = 48 + 110 * Math.exp(-x * 28);
    faz += (2 * Math.PI * f) / SR;
    return Math.sin(faz) * Math.exp(-x * 9) * 0.9;
  }, 0.4);
  const i0 = Math.floor(t * SR);
  for (let i = 0; i < SR * 0.3 && i0 + i < N; i++) duck[i0 + i] = Math.min(duck[i0 + i], 0.35 + 0.65 * Math.min(1, i / (SR * 0.3)));
}
// Hat (8'lik arkasi) ve clap (2. ve 4. vurus)
for (let t = VURUS / 2; t < MUZIK_SON; t += VURUS) {
  let once = 0;
  ikisine(L, R, t, (x) => { const g = gurultu(); const h = g - once; once = g; return h * Math.exp(-x * 60) * 0.16; }, 0.08, 0.25);
}
for (let t = VURUS; t < MUZIK_SON; t += 2 * VURUS) {
  let once = 0;
  ikisine(L, R, t, (x) => {
    const g = gurultu(); const b = g - once * 0.6; once = g;
    const pat = Math.exp(-x * 30) + 0.6 * Math.exp(-Math.max(0, x - 0.012) * 40) * (x > 0.012 ? 1 : 0);
    return b * pat * 0.22;
  }, 0.2, -0.15);
}

// Akorlar: Am - F - C - G (olcu = 2 sn)
const AKOR = [
  { kok: 55.0, notalar: [220.0, 261.63, 329.63] },
  { kok: 43.65, notalar: [174.61, 220.0, 261.63] },
  { kok: 65.41, notalar: [261.63, 329.63, 392.0] },
  { kok: 49.0, notalar: [196.0, 246.94, 293.66] }
];
for (let olcu = 0; olcu * 2 < MUZIK_SON; olcu++) {
  const a = AKOR[olcu % 4];
  const t0 = olcu * 2;
  // Pad: detune testere, tek kutuplu alcak geciren
  for (const [ti, f] of a.notalar.entries()) {
    for (const [kanal, det] of [[muzikL, 0.997], [muzikR, 1.003]]) {
      let lp = 0;
      ekle(kanal, t0, (x) => {
        const s = 2 * ((x * f * det) % 1) - 1;
        lp += 0.06 * (s - lp);
        const zarf = Math.min(1, x / 0.15) * Math.min(1, (2 - x) / 0.2);
        return lp * zarf * 0.07 * (ti === 0 ? 1 : 0.8);
      }, 2);
    }
  }
  // Bas: 8'lik arkasi
  for (let k = 0; k < 4; k++) {
    const tb = t0 + k * VURUS + VURUS / 2;
    if (tb >= MUZIK_SON) break;
    ikisine(muzikL, muzikR, tb, (x) => (Math.sin(2 * Math.PI * a.kok * 2 * x) + 0.3 * Math.sin(4 * Math.PI * a.kok * 2 * x)) * Math.exp(-x * 7) * 0.32, 0.24);
  }
}
// Muzik veriyoluna sidechain
for (let i = 0; i < N; i++) { L[i] += muzikL[i] * duck[i]; R[i] += muzikR[i] * duck[i]; }

// Giris: dusen ton (fiyat dusuyor) + darbe
{
  let faz = 0;
  ikisine(L, R, 0, (x) => { const f = 900 * Math.exp(-x * 2.2) + 120; faz += (2 * Math.PI * f) / SR; return Math.sin(faz) * Math.exp(-x * 2.5) * 0.12; }, 1.2);
}
const darbe = (t, guc) => {
  let faz = 0;
  ikisine(L, R, t, (x) => { const f = 30 + 60 * Math.exp(-x * 10); faz += (2 * Math.PI * f) / SR; return (Math.sin(faz) * 0.8 + gurultu() * 0.25 * Math.exp(-x * 25)) * Math.exp(-x * 4) * guc; }, 1.0);
};
darbe(0, 0.7);

// Sahne gecisi: kisa "whoosh"
const whoosh = (t) => {
  let lp = 0;
  ikisine(L, R, t - 0.12, (x) => { lp += 0.15 * (gurultu() - lp); return lp * Math.sin(Math.PI * Math.min(1, x / 0.32)) * 0.35; }, 0.32);
};

// Sayac tiklari + ding (her urun)
const FPS = 30;
for (let u = 0; u < 4; u++) {
  const bas = 1.5 + u * 2.5;
  whoosh(bas);
  const sBas = bas + 16 / FPS;
  const sSure = 24 / FPS;
  const TIK = 14;
  for (let k = 1; k < TIK; k++) {
    // easeOutCubic(t) = k/TIK aninda tik: basta sik, sona dogru seyrek
    const tt = 1 - Math.cbrt(1 - k / TIK);
    ikisine(L, R, sBas + tt * sSure, (x) => (Math.sin(2 * Math.PI * 2600 * x) * 0.6 + gurultu() * 0.4) * Math.exp(-x * 400) * 0.35, 0.02, k % 2 ? 0.2 : -0.2);
  }
  // Ding: yumusak can
  const d = sBas + sSure;
  ikisine(L, R, d, (x) =>
    (Math.sin(2 * Math.PI * 1568 * x) + 0.45 * Math.sin(2 * Math.PI * 2349 * x) * Math.exp(-x * 3) + 0.2 * Math.sin(2 * Math.PI * 3951 * x) * Math.exp(-x * 6)) *
      Math.min(1, x / 0.004) * Math.exp(-x * 3.2) * 0.2, 1.2);
}
// Kapanis: gecis + darbe + parlak akor
whoosh(11.5);
darbe(11.5, 0.55);
for (const f of [523.25, 659.25, 783.99, 1046.5]) ikisine(L, R, 11.55, (x) => Math.sin(2 * Math.PI * f * x) * Math.min(1, x / 0.01) * Math.exp(-x * 1.6) * 0.06, 2.4);

// Son 0,4 sn yumusak kapanis, master tanh
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const g = t > SURE - 0.4 ? (SURE - t) / 0.4 : 1;
  L[i] = Math.tanh(L[i] * 1.1) * g;
  R[i] = Math.tanh(R[i] * 1.1) * g;
}

// 16 bit WAV yaz
const veri = Buffer.alloc(44 + N * 4);
veri.write("RIFF", 0); veri.writeUInt32LE(36 + N * 4, 4); veri.write("WAVE", 8);
veri.write("fmt ", 12); veri.writeUInt32LE(16, 16); veri.writeUInt16LE(1, 20); veri.writeUInt16LE(2, 22);
veri.writeUInt32LE(SR, 24); veri.writeUInt32LE(SR * 4, 28); veri.writeUInt16LE(4, 32); veri.writeUInt16LE(16, 34);
veri.write("data", 36); veri.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  veri.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4);
  veri.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4);
}
writeFileSync("public/muzik-ham.wav", veri);

// Ses seviyesi: ~-14 LUFS, tepe -1,5 dBTP (Remotion'in kendi ffmpeg'i)
execFileSync("npx", ["remotion", "ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", "public/muzik-ham.wav", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "public/muzik.wav"], { stdio: "inherit", shell: true });
unlinkSync("public/muzik-ham.wav");
console.log("public/muzik.wav yazildi");
