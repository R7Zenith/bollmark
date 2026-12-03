import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assignYilsonu,
  istanbulIsoMinute,
  withYilsonuPrice,
  yilsonuActiveAt,
  yilsonuEndLabel,
  yilsonuStatusAt,
  yilsonuUnitCents,
  YILSONU_DEFAULT_END,
  type YilsonuState
} from "./yilsonu";
import { kalpPausedAt, kalpPauseNoteAt, KALP_PAUSE_NOTE, type EfsaneWindow } from "./efsane-cuma";
import { calculateShippingCents } from "./shipping";
import { splitOrderItems } from "./kalp-topla/pricing";

const at = (iso: string) => new Date(iso);
const started: YilsonuState = { active: true, startedAt: "2026-12-05T10:00:00+03:00", endsAt: YILSONU_DEFAULT_END.toISOString() };
const closed: YilsonuState = { active: false, startedAt: null, endsAt: YILSONU_DEFAULT_END.toISOString() };

test("kapali: hicbir fiyat degismez", () => {
  const now = at("2026-12-10T12:00:00+03:00");
  assert.equal(yilsonuStatusAt(closed, now), "KAPALI");
  assert.equal(yilsonuActiveAt(closed, now), false);
  assert.equal(yilsonuActiveAt(null, now), false);
  const price = { finalPriceCents: 199200, originalPriceCents: 249000, badgePercent: 20 };
  assert.deepEqual(withYilsonuPrice(price, yilsonuActiveAt(closed, now)), price);
});

test("varsayilan bitis 31.12.2026 23:59 Istanbul", () => {
  assert.equal(YILSONU_DEFAULT_END.toISOString(), "2026-12-31T20:59:59.000Z");
  assert.equal(yilsonuEndLabel(YILSONU_DEFAULT_END.toISOString()), "31 Aralık 23:59");
});

test("aktif, tek urun: x 0,60", () => {
  assert.equal(yilsonuActiveAt(started, at("2026-12-05T10:00:00+03:00")), true);
  assert.deepEqual(assignYilsonu([{ variantId: "a", unitCents: 100000, quantity: 1 }]), [
    { variantId: "a", count: 1, unitCents: 60000, originalUnitCents: 100000 }
  ]);
});

test("aktif, 2 urun (biri 2 adet): her adet indirimli", () => {
  const result = assignYilsonu([
    { variantId: "a", unitCents: 129900, quantity: 2 },
    { variantId: "b", unitCents: 49900, quantity: 1 }
  ]);
  assert.deepEqual(result, [
    { variantId: "a", count: 2, unitCents: 77940, originalUnitCents: 129900 },
    { variantId: "b", count: 1, unitCents: 29940, originalUnitCents: 49900 }
  ]);
  const discount = result.reduce((s, a) => s + (a.originalUnitCents - a.unitCents) * a.count, 0);
  assert.equal(discount, 2 * 51960 + 19960);
});

test("zaten indirimli urun: %40 indirimli fiyattan", () => {
  // Liste 2.490 TL, guncel satis 1.992 TL -> 1.195,20 TL (2.490'dan degil).
  assert.equal(yilsonuUnitCents(199200), 119520);
  const shown = withYilsonuPrice({ finalPriceCents: 199200, originalPriceCents: 249000, badgePercent: 20 }, true);
  assert.deepEqual(shown, { finalPriceCents: 119520, originalPriceCents: 199200, badgePercent: 40 });
});

test("kuruslu sonuc yuvarlanmaz, ...90'a cekilmez", () => {
  assert.equal(yilsonuUnitCents(99990), 59994); // 999,90 -> 599,94
  assert.equal(yilsonuUnitCents(74950), 44970); // 749,50 -> 449,70
  assert.equal(yilsonuUnitCents(100001), 60001); // kurusun alti: 600,006 -> 600,01
});

test("1.500 TL esigi indirim sonrasi tutara gore", () => {
  // 2.400 TL urun -> 1.440 TL: esik alti, kargo 150 TL.
  assert.equal(calculateShippingCents(yilsonuUnitCents(240000), false, 15000), 15000);
  // 2.500 TL urun -> 1.500 TL: esikte, kargo ucretsiz.
  assert.equal(calculateShippingCents(yilsonuUnitCents(250000), false, 15000), 0);
});

test("durdurma: active=false aninda kapanir", () => {
  const stopped = { ...started, active: false };
  assert.equal(yilsonuStatusAt(stopped, at("2026-12-10T12:00:00+03:00")), "KAPALI");
});

test("bitis zamani gecince kendiliginden kapanir", () => {
  assert.equal(yilsonuStatusAt(started, at("2026-12-31T23:59:00+03:00")), "AKTIF");
  assert.equal(yilsonuStatusAt(started, at("2026-12-31T23:59:59+03:00")), "AKTIF");
  assert.equal(yilsonuStatusAt(started, at("2027-01-01T00:00:00+03:00")), "SURESI_DOLDU");
  assert.equal(yilsonuActiveAt(started, at("2027-01-01T00:00:00+03:00")), false);
});

test("sepetteyken baslama/bitme: ayni sepet, odeme anina gore", () => {
  const lines = [{ variantId: "a", unitCents: 150000, quantity: 1 }];
  const pay = (now: Date) =>
    yilsonuActiveAt(started, now) ? assignYilsonu(lines).reduce((s, a) => s + a.unitCents * a.count, 0) : 150000;
  assert.equal(pay(at("2026-12-05T09:59:00+03:00")), 150000); // sepete eklendi, kampanya yok
  assert.equal(pay(at("2026-12-05T10:01:00+03:00")), 90000); // odeme aninda basladi
  assert.equal(pay(at("2027-01-01T00:00:30+03:00")), 150000); // odeme aninda bitti
});

test("Kalp Topla arasi: Yilsonu aktifken ara, durunca devam", () => {
  const efsaneOver: EfsaneWindow = {
    enabled: true,
    kalpPause: true,
    startsAt: "2026-11-26T00:00:00+03:00",
    endsAt: "2026-11-29T23:59:59+03:00"
  };
  const now = at("2026-12-10T12:00:00+03:00");
  assert.equal(kalpPausedAt(efsaneOver, now), false);
  assert.equal(kalpPausedAt({ ...efsaneOver, yilsonu: started }, now), true);
  assert.equal(kalpPausedAt({ ...efsaneOver, yilsonu: { ...started, active: false } }, now), false);
  assert.match(kalpPauseNoteAt({ ...efsaneOver, yilsonu: started }, now), /Yılsonu İndirimi/);
  assert.equal(kalpPauseNoteAt(efsaneOver, now), KALP_PAUSE_NOTE);
});

test("siparis satirlari: orijinal birim fiyat ve etiket", () => {
  const units = assignYilsonu([{ variantId: "v", unitCents: 199200, quantity: 2 }]);
  const items = splitOrderItems([{ productId: "p", variantId: "v", quantity: 2, priceCents: 249000 }], [], {
    units,
    label: "Yılsonu İndirimi"
  });
  assert.deepEqual(items, [
    {
      productId: "p",
      variantId: "v",
      quantity: 2,
      unitPriceCents: 119520,
      totalCents: 239040,
      campaignOriginalUnitCents: 199200,
      campaignLabel: "Yılsonu İndirimi"
    }
  ]);
});

test("merchant akisi tarih bicimi +03:00", () => {
  assert.equal(istanbulIsoMinute("2026-12-05T07:00:00.000Z"), "2026-12-05T10:00+03:00");
  assert.equal(istanbulIsoMinute(YILSONU_DEFAULT_END.toISOString()), "2026-12-31T23:59+03:00");
});
