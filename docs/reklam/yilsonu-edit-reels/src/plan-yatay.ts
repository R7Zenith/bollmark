// 16:9 (yatay) plani: plan.ts'deki kurallarin yatay izgaraya uyarlanmis hali. Zamanlama plan.ts ile ayni
// (muzik ayni oturur). Ayni tohum (20261231), ama ayri bir uretec: plan.ts'nin (9:16, 4:5) dizisi degismez.
import { AKIS_ADET, FPS, IZGARA_SON, kadinMi, urunu } from "./plan";
import type { Hucre } from "./plan";

export type YatayPlan = { sutun: number; satir: number; hucreler: Hucre[]; hedef: number; akis: number[][] };

export function rastgele(tohum: number) {
  let a = tohum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function yatayPlan(sutun: number, satir: number): YatayPlan {
  const r = rastgele(20261231);
  const arasi = (a: number, b: number) => a + (b - a) * r();
  const N = sutun * satir;
  const yeniAci = (onceki: number) => (r() < 0.8 ? -Math.sign(onceki || 1) : Math.sign(onceki || 1)) * arasi(0.8, 2.6);
  const rc = (i: number) => [Math.floor(i / sutun), i % sutun];
  const uzaklik = (a: number, b: number) => {
    const [r1, c1] = rc(a), [r2, c2] = rc(b);
    return Math.max(Math.abs(r1 - r2), Math.abs(c1 - c2));
  };
  const komsular = (i: number) => Array.from({ length: N }, (_, j) => j).filter((j) => j !== i && uzaklik(i, j) === 1);

  // 1) Acilis: 16 fotografin her biri en az bir kez (N > 16 ise fazlasi rastgele, en fazla 2 kez); ayni urun komsu degil
  let ilk: number[];
  for (;;) {
    const s = Array.from({ length: N }, (_, i) => (i < 16 ? i + 1 : 0));
    for (let i = 16; i < N; i++) s[i] = 1 + Math.floor(r() * 16);
    for (let i = N - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [s[i], s[j]] = [s[j], s[i]];
    }
    const ikiden = [...new Set(s)].every((f) => s.filter((x) => x === f).length <= 2);
    if (ikiden && s.every((f, i) => komsular(i).every((j) => urunu(s[j]) !== urunu(f)))) { ilk = s; break; }
  }

  // 2) Degisim zamanlari (plan.ts ile ayni yavaslik): iki hucre ayni karede degismez
  const dolu = new Set<number>();
  const zamanlar: { kare: number; hucre: number }[] = [];
  for (let i = 0; i < N; i++) {
    let t = arasi(0.35, 1.5) - arasi(1.1, 1.6);
    for (;;) {
      t += arasi(1.1, 1.6);
      let kare = Math.max(1, Math.round(t * FPS));
      while (dolu.has(kare)) kare++;
      if (kare >= IZGARA_SON) break;
      dolu.add(kare);
      zamanlar.push({ kare, hucre: i });
      t = kare / FPS;
    }
  }
  zamanlar.sort((a, b) => a.kare - b.kare);

  // 3) Foto secimi (plan.ts ile ayni kurallar)
  const hucreler: Hucre[] = ilk.map((foto) => ({ durumlar: [{ kare: 0, foto, aci: (r() < 0.5 ? -1 : 1) * arasi(0.8, 2.6) }] }));
  const simdi = (i: number) => hucreler[i].durumlar[hucreler[i].durumlar.length - 1];
  const sonKonma = new Map<number, number>(ilk.map((f) => [f, 0]));
  for (const { kare, hucre } of zamanlar) {
    const once = simdi(hucre);
    const son2 = hucreler[hucre].durumlar.slice(-2).map((d) => d.foto);
    const komsuUrun = new Set(komsular(hucre).map((j) => urunu(simdi(j).foto)));
    let enIyi = 0, enIyiPuan = -Infinity;
    for (let f = 1; f <= 16; f++) {
      if (son2.includes(f) || urunu(f) === urunu(once.foto) || komsuUrun.has(urunu(f))) continue;
      const kopya = hucreler.filter((_, j) => j !== hucre && simdi(j).foto === f).length;
      if (kopya >= 2) continue; // bir foto izgarada en fazla 2 kez
      const urunUzak = Math.min(4, ...hucreler.map((_, j) => (j !== hucre && urunu(simdi(j).foto) === urunu(f) ? uzaklik(hucre, j) : 4)));
      const puan = -kopya * 100 + urunUzak * 10 + (kare - (sonKonma.get(f) ?? 0)) / 10 + r() * 3;
      if (puan > enIyiPuan) { enIyiPuan = puan; enIyi = f; }
    }
    if (!enIyi) continue;
    sonKonma.set(enIyi, kare);
    hucreler[hucre].durumlar.push({ kare, foto: enIyi, aci: yeniAci(once.aci) });
  }

  // 4) Yaklasilan hucre: ortadaki hucrelerden biri (orta satir(lar), orta dort sutun)
  const ortaSatir = satir % 2 ? [(satir - 1) / 2] : [satir / 2 - 1, satir / 2];
  const ortaSutun = [sutun / 2 - 2, sutun / 2 - 1, sutun / 2, sutun / 2 + 1];
  const adaylar = ortaSatir.flatMap((s) => ortaSutun.map((c) => s * sutun + c));
  const hedef = adaylar[Math.floor(r() * adaylar.length)];
  const hedefDurum = hucreler[hedef].durumlar.filter((d) => d.kare <= IZGARA_SON).pop()!;

  // 5) Akis: AKIS_ADET kare, her karede yan yana 3 foto. Ilk karenin ortasi yaklasilan foto.
  //    Bir karede 3 farkli urun (ayni urunun iki pozu yok); cinsiyet K-E-K / E-K-E sirayla;
  //    12 yuvada hicbir foto tekrar etmez; ayni urun art arda iki karede ayni konuma gelmez.
  let akis: number[][];
  for (;;) {
    const kullanilan = new Set<number>([hedefDurum.foto]);
    const k: number[][] = [];
    let ortaKadin = kadinMi(hedefDurum.foto);
    let olmadi = false;
    for (let a = 0; a < AKIS_ADET && !olmadi; a++) {
      const kare: number[] = [];
      for (let p = 0; p < 3; p++) {
        if (a === 0 && p === 1) { kare.push(hedefDurum.foto); continue; }
        const istenen = p === 1 ? ortaKadin : !ortaKadin;
        const aday = Array.from({ length: 16 }, (_, i) => i + 1).filter(
          (f) =>
            kadinMi(f) === istenen &&
            !kullanilan.has(f) &&
            !kare.some((x) => urunu(x) === urunu(f)) &&
            !(a === 0 && urunu(f) === urunu(hedefDurum.foto)) &&
            !(a > 0 && urunu(k[a - 1][p]) === urunu(f))
        );
        if (!aday.length) { olmadi = true; break; }
        const f = aday[Math.floor(r() * aday.length)];
        kare.push(f);
        kullanilan.add(f);
      }
      k.push(kare);
      ortaKadin = !ortaKadin;
    }
    if (!olmadi) { akis = k; break; }
  }

  return { sutun, satir, hucreler, hedef, akis };
}
