import { test } from "node:test";
import assert from "node:assert/strict";
import { getOrderStage, orderStageHint, type OrderStageInput } from "./order-stage";

const now = new Date("2026-12-07T12:00:00Z");
const past = new Date("2026-12-07T10:00:00Z");
const future = new Date("2026-12-07T12:20:00Z");

function order(overrides: Partial<OrderStageInput>): OrderStageInput {
  return {
    status: "PAID",
    paymentStatus: "PAID",
    paidAt: past,
    viewedAt: null,
    paymentExpiresAt: null,
    shipment: null,
    ...overrides
  };
}

test("her asama icin ornek siparis", () => {
  assert.equal(getOrderStage(order({ status: "PENDING_PAYMENT", paymentStatus: "REVIEW", paidAt: null }), now), "KONTROL");
  assert.equal(getOrderStage(order({ status: "REFUNDED", paymentStatus: "REFUNDED" }), now), "IPTAL_IADE");
  assert.equal(getOrderStage(order({ status: "CANCELLED", paymentStatus: "UNPAID", paidAt: null }), now), "ODEME_YARIM");
  assert.equal(
    getOrderStage(order({ status: "PENDING_PAYMENT", paymentStatus: "UNPAID", paidAt: null, paymentExpiresAt: future }), now),
    "ODEME_BEKLIYOR"
  );
  assert.equal(getOrderStage(order({ status: "DELIVERED", viewedAt: past }), now), "TESLIM");
  assert.equal(getOrderStage(order({ status: "SHIPPED", viewedAt: past }), now), "KARGODA");
  assert.equal(getOrderStage(order({}), now), "YENI");
  assert.equal(getOrderStage(order({ viewedAt: past }), now), "HAZIRLANACAK");
  assert.equal(getOrderStage(order({ status: "PREPARING", viewedAt: null }), now), "HAZIRLANACAK");
});

test("iptal: odenmisse IPTAL_IADE, odenmemisse ODEME_YARIM", () => {
  assert.equal(getOrderStage(order({ status: "CANCELLED", paidAt: past }), now), "IPTAL_IADE");
  assert.equal(getOrderStage(order({ status: "CANCELLED", paymentStatus: "UNPAID", paidAt: null }), now), "ODEME_YARIM");
  assert.equal(getOrderStage(order({ status: "CANCELLED", paymentStatus: "REFUNDED", paidAt: null }), now), "IPTAL_IADE");
});

test("REVIEW her seyin onunde", () => {
  assert.equal(getOrderStage(order({ status: "CANCELLED", paymentStatus: "REVIEW", paidAt: past }), now), "KONTROL");
  assert.equal(getOrderStage(order({ status: "REFUNDED", paymentStatus: "REVIEW" }), now), "KONTROL");
  assert.equal(getOrderStage(order({ paymentStatus: "REVIEW" }), now), "KONTROL");
});

test("odeme bekleyen: basarisiz ya da suresi gecmisse yarim kaldi", () => {
  const pending = { status: "PENDING_PAYMENT", paymentStatus: "UNPAID", paidAt: null };
  assert.equal(getOrderStage(order({ ...pending, paymentStatus: "FAILED", paymentExpiresAt: future }), now), "ODEME_YARIM");
  assert.equal(getOrderStage(order({ ...pending, paymentExpiresAt: past }), now), "ODEME_YARIM");
  assert.equal(getOrderStage(order({ ...pending, paymentExpiresAt: null }), now), "ODEME_BEKLIYOR");
});

test("kargo durumu siparis durumunun onune gecer", () => {
  assert.equal(getOrderStage(order({ shipment: { status: "TESLIM_EDILDI" } }), now), "TESLIM");
  assert.equal(getOrderStage(order({ status: "SHIPPED", shipment: { status: "TESLIM_EDILDI" } }), now), "TESLIM");
  assert.equal(getOrderStage(order({ status: "PREPARING", shipment: { status: "DAGITIMDA" } }), now), "KARGODA");
  assert.equal(getOrderStage(order({ shipment: { status: "HAZIRLANIYOR" } }), now), "YENI");
});

test("alt metin", () => {
  assert.equal(orderStageHint(order({}), now), "Ödendi · Kargo yok");
  assert.equal(
    orderStageHint(order({ status: "SHIPPED", shipment: { status: "KARGOYA_VERILDI", carrier: "Yurtiçi Kargo", trackingCode: "123" } }), now),
    "Yurtiçi Kargo 123"
  );
  assert.equal(
    orderStageHint(order({ status: "PENDING_PAYMENT", paymentStatus: "FAILED", paidAt: null }), now),
    "Kart reddedildi"
  );
  assert.equal(
    orderStageHint(order({ status: "PENDING_PAYMENT", paymentStatus: "UNPAID", paidAt: null, paymentExpiresAt: past }), now),
    "Süresi doldu, 2 saat önce"
  );
});
