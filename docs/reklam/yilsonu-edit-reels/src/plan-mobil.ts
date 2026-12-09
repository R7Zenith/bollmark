// Mobil ana sayfa (9:16) akisi: tam ekran tek foto, ama 4 yerine 8 urun, her biri 1 sn (akisin toplam suresi ayni).
// Izgara ve yaklasma plan.ts'deki 9:16 ile ayni; ilk foto yaklasilan hucre. Ayri uretec, ayni tohum.
import { AKIS_BAS, HEDEF, HUCRELER, hucreDurumu, IZGARA_SON, KAPANIS_BAS, kadinMi, urunu } from "./plan";
import { rastgele } from "./plan-yatay";

export const MOBIL_ADET = 8;
export const MOBIL_KARE_SURE = (KAPANIS_BAS - AKIS_BAS) / MOBIL_ADET; // 30 kare = 1 sn

// 8 urunun her biri bir kez (pozu rastgele), kadin/erkek sirayla
const r = rastgele(20261231);
function akis(): number[] {
  const s = [hucreDurumu(HUCRELER[HEDEF], IZGARA_SON).foto];
  while (s.length < MOBIL_ADET) {
    const son = s[s.length - 1];
    const aday = Array.from({ length: 16 }, (_, i) => i + 1).filter(
      (f) => kadinMi(f) !== kadinMi(son) && !s.some((x) => urunu(x) === urunu(f))
    );
    s.push(aday[Math.floor(r() * aday.length)]);
  }
  return s;
}
export const MOBIL_AKIS = akis();
