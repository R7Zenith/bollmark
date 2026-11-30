// Tek seferlik veri duzeltmesi: BLM261127-3083 iyzico panelinden (sistem disinda)
// tamamen iade edildi (6.778 TL). Panelden iade 5117 (bakiye yetersiz), sonra 5093
// (zaten iade edilmis) ile reddedilmisti; sistemde basarili iade kaydi yok.
// iyzico CAGRILMAZ. Mevcut akis kullanilir: PENDING bir CANCEL kaydi acilir ve
// resolvePendingRefund(SUCCESS) ile sonuclandirilir (kalemler + kargo iade sayilir,
// stok geri eklenir, odeme durumu REFUNDED olur). Kullanici karariyla siparis
// durumu da CANCELLED -> REFUNDED yapilir ve audit log yazilir. Once yedek alinir.
//
//   npx tsx scripts/blm261127-3083-iade-kaydet.ts            -> dry-run
//   npx tsx scripts/blm261127-3083-iade-kaydet.ts --uygula   -> yazar
import { config } from "dotenv";
config({ path: ".env" });
config({ path: ".env.local", override: true });
import { mkdirSync, writeFileSync } from "node:fs";
import Module from "node:module";
import path from "node:path";

// "server-only" Next'in icinde gelir; script disinda bos modul yuklenir.
const moduleWithResolve = Module as unknown as { _resolveFilename: (request: string, ...rest: unknown[]) => string };
const originalResolve = moduleWithResolve._resolveFilename;
moduleWithResolve._resolveFilename = function (request: string, ...rest: unknown[]) {
  if (request === "server-only") return path.resolve("node_modules/next/dist/compiled/server-only/empty.js");
  return originalResolve.call(this, request, ...rest);
};

const ORDER_NUMBER = "BLM261127-3083";
const ACTOR = "iyzico-panel-elle-iade";
const apply = process.argv.includes("--uygula");

(async () => {
  const { prisma } = await import("../src/lib/prisma");
  const { resolvePendingRefund } = await import("../src/lib/payment/orders/refund");

  const order = await prisma.order.findUniqueOrThrow({
    where: { orderNumber: ORDER_NUMBER },
    include: { items: true, paymentAttempts: true, paymentRefunds: true }
  });
  const attempt = order.paymentAttempts.find((a) => a.status === "SUCCESS");
  const variantIds = order.items.map((i) => i.variantId).filter((v): v is string => !!v);
  const variants = await prisma.productVariant.findMany({ where: { id: { in: variantIds } }, select: { id: true, sku: true, stock: true } });

  console.log({ status: order.status, paymentStatus: order.paymentStatus, paidCents: order.paidCents, items: order.items.length });
  console.log("Stok (once):", variants.map((v) => `${v.sku}=${v.stock}`).join(", "));

  if (!attempt) throw new Error("Basarili odeme denemesi yok");
  if (order.paymentStatus !== "PAID" || order.status !== "CANCELLED") throw new Error("Beklenmeyen durum, durduruldu");
  if (order.paymentRefunds.some((r) => r.status !== "FAILED")) throw new Error("Basarili/bekleyen iade kaydi var, durduruldu");

  if (!apply) {
    console.log("DRY-RUN: --uygula ile calistirilirsa 1 CANCEL kaydi (6.778 TL, stok iadeli) islenir ve siparis REFUNDED olur.");
    await prisma.$disconnect();
    return;
  }

  mkdirSync("scripts/output", { recursive: true });
  const backup = `scripts/output/blm261127-3083-yedek-${Date.now()}.json`;
  writeFileSync(backup, JSON.stringify({ order, variants }, null, 1));
  console.log("Yedek:", backup);

  const refund = await prisma.paymentRefund.create({
    data: {
      orderId: order.id,
      attemptId: attempt.id,
      paymentTransactionId: attempt.paymentId ?? "iyzico-panel",
      amountCents: order.paidCents ?? 0,
      kind: "CANCEL",
      reason: "OTHER",
      description: "iyzico panelinden elle iade edildi (sistem disi); kayit sonradan islendi",
      restock: true,
      createdByEmail: ACTOR
    }
  });
  const result = await resolvePendingRefund(refund.id, "SUCCESS");
  console.log("resolvePendingRefund:", result);
  if (!result.ok) throw new Error("Iade kaydi islenemedi");

  await prisma.order.update({ where: { id: order.id }, data: { status: "REFUNDED" } });
  await prisma.auditLog.create({
    data: { actorEmail: ACTOR, actorRole: "ADMIN", action: "ORDER_STATUS_CHANGED", targetType: "Order", targetId: order.id, detail: "CANCELLED -> REFUNDED (iyzico panelinden elle iade, betikle islendi)" }
  });

  const after = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, select: { status: true, paymentStatus: true } });
  const vAfter = await prisma.productVariant.findMany({ where: { id: { in: variantIds } }, select: { sku: true, stock: true } });
  console.log("Sonra:", after);
  console.log("Stok (sonra):", vAfter.map((v) => `${v.sku}=${v.stock}`).join(", "));
  await prisma.$disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
