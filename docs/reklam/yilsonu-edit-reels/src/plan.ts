// Video plani: zamanlama, izgara degisimleri, akis sirasi. Sabit tohumla uretilir (her render ayni).
// Kompozisyon (src/Edit.tsx) ve ses betigi (scripts/ses-uret.mjs, zamanlama icin) bu dosyayi okur.
// Not: Node'un tip ayiklamasiyla calisir; yalniz silinebilir TS sozdizimi kullan (enum yok).

export const FPS = 30;
export const IZGARA_SON = 66; // 2,2 sn: hucreler durur
export const AKIS_BAS = 84; // 2,8 sn: tam ekran akis
export const AKIS_ADET = 4; // tam ekranda 4 urun
export const KARE_SURE = 60; // 2 sn (bir olcu)
export const KAPANIS_BAS = AKIS_BAS + AKIS_ADET * KARE_SURE; // 324 = 10,8 sn
export const SURE = 420; // 14,0 sn (kapanis 3,2 sn)

// Fotograflar 1..16: (2k-1, 2k) = k. urun; tek = boydan, cift = yakin. Urun 1-4 kadin, 5-8 erkek.
export const urunu = (foto: number) => Math.ceil(foto / 2);
export const kadinMi = (foto: number) => urunu(foto) <= 4;

// Kirpma odagi (object-position). 9:16'da yanlardan, 4:5'te ust/alttan kirpilir.
// Boydan pozlarda bas kesilmesin diye odak yukarida; kesilen pay alttan (ayak) gider.
export const ODAK: Record<number, { x: number; y: number }> = {
  1: { x: 0.5, y: 0.15 }, 2: { x: 0.5, y: 0.0 },
  3: { x: 0.5, y: 0.15 }, 4: { x: 0.5, y: 0.5 },
  5: { x: 0.5, y: 0.15 }, 6: { x: 0.5, y: 0.0 },
  7: { x: 0.5, y: 0.15 }, 8: { x: 0.5, y: 0.0 },
  9: { x: 0.5, y: 0.15 }, 10: { x: 0.5, y: 0.0 },
  11: { x: 0.5, y: 0.15 }, 12: { x: 0.5, y: 0.0 },
  13: { x: 0.5, y: 0.15 }, 14: { x: 0.5, y: 0.0 },
  15: { x: 0.5, y: 0.15 }, 16: { x: 0.5, y: 0.5 }
};

function rastgele(tohum: number) {
  let a = tohum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r = rastgele(20261231);
const arasi = (a: number, b: number) => a + (b - a) * r();

// ---- Izgara: her hucre bagimsiz zamanlarda degisir ----
export type Durum = { kare: number; foto: number; aci: number };
export type Hucre = { durumlar: Durum[] };

const yeniAci = (onceki: number) => {
  const yon = r() < 0.8 ? -Math.sign(onceki || 1) : Math.sign(onceki || 1); // genelde ters yone
  return yon * arasi(0.8, 2.6); // hafif egim
};

// Komsuluk: 8 yon (capraz dahil). Ayni urun komsu hucrelerde hic yan yana gelmez.
const satirSutun = (i: number) => [Math.floor(i / 4), i % 4];
const uzaklik = (a: number, b: number) => {
  const [r1, c1] = satirSutun(a), [r2, c2] = satirSutun(b);
  return Math.max(Math.abs(r1 - r2), Math.abs(c1 - c2));
};
const komsular = (i: number) => Array.from({ length: 16 }, (_, j) => j).filter((j) => j !== i && uzaklik(i, j) === 1);

// 1) Acilis: 16 fotografin her biri bir kez; ayni urunun iki pozu komsu degil
function acilis(): number[] {
  for (;;) {
    const s = Array.from({ length: 16 }, (_, i) => i + 1);
    for (let i = 15; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [s[i], s[j]] = [s[j], s[i]];
    }
    if (s.every((f, i) => komsular(i).every((j) => urunu(s[j]) !== urunu(f)))) return s;
  }
}
const ilk = acilis();

// 2) Degisim zamanlari: iki hucre ayni karede degismez
const doluKareler = new Set<number>();
const zamanlar: { kare: number; hucre: number }[] = [];
for (let i = 0; i < 16; i++) {
  // Olabildigince yavas: hucre basina 2,2 sn'de 1-2 degisim, ilk degisim 0,35-1,5 sn arasi dagitilir
  let t = arasi(0.35, 1.5) - arasi(1.1, 1.6);
  for (;;) {
    t += arasi(1.1, 1.6);
    let kare = Math.max(1, Math.round(t * FPS));
    while (doluKareler.has(kare)) kare++;
    if (kare >= IZGARA_SON) break;
    doluKareler.add(kare);
    zamanlar.push({ kare, hucre: i });
    t = kare / FPS;
  }
}
zamanlar.sort((a, b) => a.kare - b.kare);

// 3) Zaman sirasiyla foto secimi, tum izgaraya bakarak:
//    sart: komsularda ve hucrenin kendisinde ayni urun yok, hucrenin son iki fotosu degil;
//    tercih: izgarada en az gorunen foto, ayni urune en uzak, en uzun suredir konmamis.
export const HUCRELER: Hucre[] = ilk.map((foto) => ({ durumlar: [{ kare: 0, foto, aci: (r() < 0.5 ? -1 : 1) * arasi(0.8, 2.6) }] }));
const simdi = (i: number) => HUCRELER[i].durumlar[HUCRELER[i].durumlar.length - 1];
const sonKonma = new Map<number, number>(ilk.map((f) => [f, 0]));
for (const { kare, hucre } of zamanlar) {
  const once = simdi(hucre);
  const son2 = HUCRELER[hucre].durumlar.slice(-2).map((d) => d.foto);
  const komsuUrun = new Set(komsular(hucre).map((j) => urunu(simdi(j).foto)));
  let enIyi = 0, enIyiPuan = -Infinity;
  for (let f = 1; f <= 16; f++) {
    if (son2.includes(f) || urunu(f) === urunu(once.foto) || komsuUrun.has(urunu(f))) continue;
    const kopya = HUCRELER.filter((_, j) => j !== hucre && simdi(j).foto === f).length;
    const urunUzak = Math.min(4, ...HUCRELER.map((_, j) => (j !== hucre && urunu(simdi(j).foto) === urunu(f) ? uzaklik(hucre, j) : 4)));
    const puan = -kopya * 100 + urunUzak * 10 + (kare - (sonKonma.get(f) ?? 0)) / 10 + r() * 3;
    if (puan > enIyiPuan) { enIyiPuan = puan; enIyi = f; }
  }
  if (!enIyi) continue; // uygun foto yoksa bu degisim atlanir
  sonKonma.set(enIyi, kare);
  HUCRELER[hucre].durumlar.push({ kare, foto: enIyi, aci: yeniAci(once.aci) });
}

export const hucreDurumu = (h: Hucre, kare: number) => {
  let d = h.durumlar[0];
  for (const x of h.durumlar) if (x.kare <= kare) d = x;
  return d;
};

// ---- Yaklasilan hucre: ortadaki dort hucreden biri ----
export const HEDEF = [5, 6, 9, 10][Math.floor(r() * 4)];
const hedefFoto = hucreDurumu(HUCRELER[HEDEF], IZGARA_SON).foto;

// ---- Akis: ilk kare yaklasilan foto, sonra 3 urun daha; 4 farkli urun, kadin/erkek sirayla ----
function akisSirasi(): number[] {
  const s = [hedefFoto];
  while (s.length < AKIS_ADET) {
    const son = s[s.length - 1];
    const aday = Array.from({ length: 16 }, (_, i) => i + 1).filter(
      (f) => kadinMi(f) !== kadinMi(son) && !s.some((x) => urunu(x) === urunu(f))
    );
    s.push(aday[Math.floor(r() * aday.length)]);
  }
  return s;
}
export const AKIS = akisSirasi();
