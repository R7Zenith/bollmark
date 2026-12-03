// Yilsonu Indirimi: priceCart'in gercek urunlerle sinanmasi. SALT OKUMA: DB'ye
// hicbir sey yazmaz (PREVIEW modu; yazma metodu cagrilirsa betik hata verir).
// Kampanya durumu DB'den degil, priceCart'a verilen test penceresinden gelir.
// Kalp kuponu olan uye senaryosunda kupon sahte DB katmaniyla verilir.
//
//   npx tsx scripts/yilsonu-fiyat-testi.ts
import { config } from "dotenv";
config({ path: ".env", quiet: true });
config({ path: ".env.local", override: true, quiet: true });
import assert from "node:assert/strict";
import type { EfsaneWindow } from "../src/lib/efsane-cuma";

const WRITE = /^(create|createMany|update|updateMany|upsert|delete|deleteMany|\$executeRaw|\$executeRawUnsafe)$/;

async function main() {
  const { prisma } = await import("../src/lib/prisma");
  const { loadPriceLines, priceCart, withCurrentBest } = await import("../src/lib/pricing/price-cart");
  const { getKalpSettings } = await import("../src/lib/kalp-topla/settings");
  const { yilsonuUnitCents, YILSONU_DEFAULT_END, YILSONU_LABEL, YILSONU_CODE_NOTE } = await import("../src/lib/yilsonu");

  // Yazmayi engelleyen DB sarmalayicisi; kalpCoupon istege gore sahte.
  function readOnlyDb(fakeCoupons: object[] = []) {
    return new Proxy(prisma, {
      get(target, model: string) {
        const delegate = (target as unknown as Record<string, unknown>)[model];
        if (model === "kalpCoupon") {
          return { findUnique: async () => null, findMany: async () => fakeCoupons };
        }
        if (typeof delegate !== "object" || delegate === null) {
          if (WRITE.test(model)) throw new Error(`Yazma engellendi: ${model}`);
          return typeof delegate === "function" ? (delegate as (...a: unknown[]) => unknown).bind(target) : delegate;
        }
        return new Proxy(delegate, {
          get(d, method: string) {
            if (WRITE.test(method)) throw new Error(`Yazma engellendi: ${model}.${method}`);
            const fn = (d as Record<string, unknown>)[method];
            return typeof fn === "function" ? (fn as (...a: unknown[]) => unknown).bind(d) : fn;
          }
        });
      }
    }) as typeof prisma;
  }

  const efsaneOver = { enabled: true, kalpPause: true, startsAt: "2026-11-26T00:00:00+03:00", endsAt: "2026-11-29T23:59:59+03:00" };
  const start = "2026-12-05T10:00:00+03:00";
  const active: EfsaneWindow = { ...efsaneOver, yilsonu: { active: true, startedAt: start, endsAt: YILSONU_DEFAULT_END.toISOString() } };
  const closed: EfsaneWindow = { ...efsaneOver, yilsonu: { active: false, startedAt: null, endsAt: YILSONU_DEFAULT_END.toISOString() } };
  const during = new Date("2026-12-10T12:00:00+03:00");
  const before = new Date("2026-12-05T09:59:00+03:00");
  const after = new Date("2027-01-01T00:00:30+03:00");

  // Test urunleri: normal (kampanyasiz), zaten indirimli (compareAt), otomatik %20'li ayakkabi.
  const products = await prisma.product.findMany({
    where: { status: "PUBLISHED" },
    include: { variants: { where: { stock: { gt: 0 } }, take: 1 }, category: { include: { parent: true } } },
    orderBy: { createdAt: "desc" }
  });
  const withVariant = products.filter((p) => p.variants.length > 0);
  const best = async (p: (typeof withVariant)[number]) => {
    const lines = await loadPriceLines(prisma, [{ productId: p.id, variantId: p.variants[0].id, quantity: 1 }]);
    const [b] = await withCurrentBest(prisma, lines!);
    return { line: lines![0], currentBest: b.currentBestCents };
  };
  const pick = async (pred: (p: (typeof withVariant)[number], b: Awaited<ReturnType<typeof best>>) => boolean) => {
    for (const p of withVariant) {
      const b = await best(p);
      if (pred(p, b)) return { product: p, ...b };
    }
    throw new Error("uygun urun yok");
  };
  const normal = await pick((p, b) => b.currentBest === b.line.priceCents && b.line.compareAtCents === null && b.line.priceCents >= 250000);
  const cheap = await pick((p, b) => b.currentBest === b.line.priceCents && b.line.compareAtCents === null && b.line.priceCents < 200000);
  const sale = await pick((p, b) => b.line.compareAtCents !== null && b.line.compareAtCents > b.line.priceCents);
  const auto = await pick((p, b) => b.currentBest < b.line.priceCents && b.line.compareAtCents === null);
  const show = (x: { product: { name: string }; line: { priceCents: number; compareAtCents: number | null }; currentBest: number }) =>
    `${x.product.name} (fiyat ${x.line.priceCents / 100}, compareAt ${x.line.compareAtCents ?? "-"}, guncel satis ${x.currentBest / 100})`;
  console.log("Normal:", show(normal));
  console.log("Ucuz:", show(cheap));
  console.log("Zaten indirimli:", show(sale));
  console.log("Otomatik kampanyali:", show(auto));

  const db = readOnlyDb();
  const run = (lines: (typeof normal.line)[], window: EfsaneWindow, now: Date, extra: Partial<Parameters<typeof priceCart>[1]> = {}) =>
    priceCart(db, { customerId: null, lines, couponCode: null, defaultShippingCents: 15000, mode: "PREVIEW", window, now, ...extra });
  const results: string[] = [];
  const ok = (name: string, fn: () => void) => {
    fn();
    results.push(`OK  ${name}`);
  };

  const closedPrice = await run([normal.line, sale.line], closed, during);
  ok("kampanya kapali: fiyatlar degismez, kampanya satiri yok", () => {
    assert.equal(closedPrice.campaignKind, null);
    assert.equal(closedPrice.efsane.length, 0);
    assert.equal(closedPrice.efsaneDiscountCents, 0);
    assert.equal(closedPrice.subtotalCents, normal.line.priceCents + sale.line.priceCents);
  });

  const one = await run([normal.line], active, during);
  ok("aktif, tek urun: x 0,60, kargo esige gore", () => {
    assert.equal(one.campaignKind, "yilsonu");
    assert.equal(one.campaignLabel, YILSONU_LABEL);
    assert.equal(one.efsaneDiscountCents, normal.line.priceCents - yilsonuUnitCents(normal.line.priceCents));
    assert.equal(one.subtotalCents, yilsonuUnitCents(normal.line.priceCents));
    assert.equal(one.shippingCents, yilsonuUnitCents(normal.line.priceCents) >= 150000 ? 0 : 15000);
  });

  const two = await run([normal.line, { ...cheap.line, quantity: 2 }], active, during);
  ok("aktif, 2 urun (biri 2 adet): her adet %40", () => {
    const expected = yilsonuUnitCents(normal.line.priceCents) + 2 * yilsonuUnitCents(cheap.line.priceCents);
    assert.equal(two.totalCents - two.shippingCents, expected);
    assert.equal(two.efsane.find((a) => a.variantId === cheap.line.variantId)?.count, 2);
  });

  const onSale = await run([sale.line], active, during);
  ok("zaten indirimli urun: %40 indirimli satis fiyatindan", () => {
    assert.equal(onSale.efsane[0].originalUnitCents, sale.currentBest);
    assert.equal(onSale.efsane[0].unitCents, yilsonuUnitCents(sale.currentBest));
  });

  const autoP = await run([auto.line], active, during);
  ok("otomatik kampanyali urun: %40 guncel satis fiyatindan, otomatik pay Indirim satirinda", () => {
    assert.equal(autoP.efsane[0].unitCents, yilsonuUnitCents(auto.currentBest));
    assert.equal(autoP.efsaneAutoShareCents, auto.line.priceCents - auto.currentBest);
    assert.equal(autoP.best.discountCents, 0);
    assert.equal(autoP.totalCents - autoP.shippingCents, yilsonuUnitCents(auto.currentBest));
  });

  ok("kuruslu sonuc yuvarlanmaz", () => {
    const kurus = [two, onSale, autoP, one].flatMap((r) => r.efsane).find((a) => a.unitCents % 100 !== 0);
    if (kurus) assert.equal(kurus.unitCents, Math.round((kurus.originalUnitCents * 60) / 100));
  });

  // 1.500 TL esigi: ucuz urunu esigin hemen altinda/ustunde kalacak adetle.
  const qtyBelow = Math.max(1, Math.floor((150000 - 1) / yilsonuUnitCents(cheap.currentBest)));
  const below = await run([{ ...cheap.line, quantity: qtyBelow }], active, during);
  const above = await run([{ ...cheap.line, quantity: qtyBelow + 1 }], active, during);
  ok("1.500 TL esigi indirim sonrasi tutara gore (alti 150 TL, ustu 0)", () => {
    const belowNet = below.totalCents - below.shippingCents;
    const aboveNet = above.totalCents - above.shippingCents;
    assert.ok(belowNet < 150000);
    assert.equal(below.shippingCents, 15000);
    assert.ok(aboveNet >= 150000);
    assert.equal(above.shippingCents, 0);
    // Kampanya kapaliyken ayni sepet esigi asiyorsa kargo ucretsizdi.
  });

  const coded = await run([normal.line], active, during, { couponCode: "HERHANGI" });
  ok("kupon kodu kapali", () => {
    assert.equal(coded.best.codeMessage, YILSONU_CODE_NOTE);
    assert.equal(coded.best.discountCents, 0);
  });
  ok("puan kapali", () => assert.equal(one.pointsCapCents, 0));
  ok("kombin kapali", () => assert.equal(two.bundleDiscountCents, 0));

  const stopped = await run([normal.line], { ...active, yilsonu: { ...active.yilsonu!, active: false } }, during);
  ok("durdurma: aktif:false -> indirim yok", () => assert.equal(stopped.efsaneDiscountCents, 0));

  const expired = await run([normal.line], active, after);
  ok("bitis gecti: indirim yok", () => assert.equal(expired.efsaneDiscountCents, 0));

  const cartBefore = await run([normal.line], active, before);
  const cartDuring = await run([normal.line], active, during);
  ok("sepetteyken basladi/bitti: tutar odeme anina gore (siparis rotasi farkta PRICE_CHANGED doner)", () => {
    assert.equal(cartBefore.efsaneDiscountCents, 0);
    assert.ok(cartDuring.efsaneDiscountCents > 0);
    assert.notEqual(cartBefore.efsaneDiscountCents, cartDuring.efsaneDiscountCents);
  });

  // Kalp kuponu olan uye: %50 kupon tek adede (sahte kupon, DB'ye yazilmaz).
  const kalpSettings = await getKalpSettings();
  console.log("Kalp Topla modu:", kalpSettings.mode);
  if (kalpSettings.mode === "LIVE") {
    const coupon = (percent: number) => ({
      id: `test-${percent}`,
      code: `KALP-TEST${percent}`,
      customerId: "test-uye",
      roundId: "r",
      discountPercent: percent,
      expiresAt: new Date("2027-01-31T00:00:00Z"),
      status: "AVAILABLE"
    });
    const kalpRun = (percent: number, lines: (typeof normal.line)[]) =>
      priceCart(readOnlyDb([coupon(percent)]), {
        customerId: "test-uye",
        lines,
        couponCode: null,
        defaultShippingCents: 15000,
        mode: "PREVIEW",
        window: active,
        now: during
      });
    const kalpBig = await kalpRun(70, [normal.line]);
    ok("Kalp kuponu (%70, tek urun) daha avantajli: Kalp uygulanir, %40 uygulanmaz", () => {
      assert.equal(kalpBig.efsane.length, 0);
      assert.equal(kalpBig.assignments.length, 1);
      assert.ok(kalpBig.combineNote?.includes("Yılsonu"));
    });
    const kalpSmall = await kalpRun(30, [normal.line, cheap.line]);
    ok("Kalp kuponu (%30) daha az avantajli: %40 uygulanir, kupon kullanilmaz", () => {
      assert.equal(kalpSmall.assignments.length, 0);
      assert.equal(kalpSmall.efsane.length, 2);
      assert.ok(kalpSmall.combineNote?.includes("Yılsonu"));
    });
  } else {
    results.push(`ATLANDI Kalp kuponu senaryosu (Kalp Topla modu ${kalpSettings.mode}, LIVE degil)`);
  }

  console.log("\n" + results.join("\n"));
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
