import { formatPrice } from "@/lib/format";
import { orderStatusLabel, type OrderStatus } from "@/lib/status";
import { emailKindLabel, isEmailKind } from "@/lib/email/log";

// Admin siparis detayi "Zaman Cizelgesi": siparisin, odemenin, kargonun, maillerin ve
// denetim kaydinin olaylari tek listede, tarihe gore.

export type TimelineTone = "default" | "error" | "mail";

export interface TimelineEvent {
  label: string;
  date: Date;
  detail?: string;
  tone?: TimelineTone;
}

interface TimelineInput {
  order: {
    createdAt: Date;
    paidAt: Date | null;
    paidCents: number | null;
    shipment: {
      ykSentAt: Date | null;
      hjSentAt: Date | null;
      shippedAt: Date | null;
      deliveredAt: Date | null;
    } | null;
  };
  audits: { action: string; actorEmail: string; detail: string | null; createdAt: Date }[];
  emails: { kind: string; to: string; subject: string; sent: boolean; error: string | null; createdAt: Date }[];
  failedAttempts: { errorMessage: string | null; createdAt: Date; completedAt: Date | null }[];
  refunds: { kind: string; amountCents: number; status: string; isShipping: boolean; createdByEmail: string; createdAt: Date }[];
  returnRequests: { type: string; reason: string; createdAt: Date }[];
}

const carrierName = (action: string) => (action.startsWith("HEPSIJET") ? "HepsiJET" : "Yurtiçi");

// "PAID -> PREPARING (Yurtiçi ISR)" -> "Ödendi → Hazırlanıyor (Yurtiçi ISR)"
function statusDetail(detail: string | null): string {
  return (detail ?? "")
    .replace(/[A-Z_]{4,}/g, (code) => orderStatusLabel[code as OrderStatus] ?? code)
    .replace("->", "→");
}

const withActor = (text: string | null | undefined, actor: string) => [text, actor].filter(Boolean).join(" · ");

const auditLabels: Record<string, (a: TimelineInput["audits"][number]) => TimelineEvent | null> = {
  ORDER_STATUS_CHANGED: (a) => ({ label: "Durum değişti", date: a.createdAt, detail: withActor(statusDetail(a.detail), a.actorEmail) }),
  YURTICI_GONDERILDI: (a) => ({ label: `Kargo etiketi oluşturuldu (${carrierName(a.action)})`, date: a.createdAt, detail: withActor(a.detail, a.actorEmail) }),
  YURTICI_IPTAL: (a) => ({ label: `Kargo kaydı iptal edildi (${carrierName(a.action)})`, date: a.createdAt, detail: withActor(a.detail, a.actorEmail) }),
  YURTICI_GONDERIM_HATASI: (a) => ({ label: `Kargoya gönderim hatası (${carrierName(a.action)})`, date: a.createdAt, detail: withActor(a.detail, a.actorEmail), tone: "error" }),
  ORDER_RECIPIENT_UPDATED: (a) => ({ label: "Alıcı bilgileri düzenlendi", date: a.createdAt, detail: withActor(a.detail, a.actorEmail) }),
  ORDER_DELETED: (a) => ({ label: "Sipariş silindi", date: a.createdAt, detail: a.actorEmail, tone: "error" }),
  ORDER_RESTORED: (a) => ({ label: "Sipariş geri yüklendi", date: a.createdAt, detail: a.actorEmail }),
  PAYMENT_ATTENTION_CLEARED: (a) => ({ label: "Ödeme uyarısı kapatıldı", date: a.createdAt, detail: a.actorEmail }),
  PAYMENT_MANUAL_RECONCILE: (a) => ({ label: "Ödeme iyzico'dan sorgulandı", date: a.createdAt, detail: withActor(a.detail, a.actorEmail) })
};
auditLabels.HEPSIJET_GONDERILDI = auditLabels.YURTICI_GONDERILDI;
auditLabels.HEPSIJET_IPTAL = auditLabels.YURTICI_IPTAL;
auditLabels.HEPSIJET_GONDERIM_HATASI = auditLabels.YURTICI_GONDERIM_HATASI;

export function buildOrderTimeline(input: TimelineInput): TimelineEvent[] {
  const { order, audits } = input;
  const events: TimelineEvent[] = [{ label: "Sipariş oluşturuldu", date: order.createdAt }];

  if (order.paidAt) {
    events.push({ label: "Ödeme alındı", date: order.paidAt, detail: order.paidCents != null ? formatPrice(order.paidCents) : undefined });
  }
  for (const attempt of input.failedAttempts) {
    events.push({ label: "Ödeme denemesi başarısız", date: attempt.completedAt ?? attempt.createdAt, detail: attempt.errorMessage ?? undefined, tone: "error" });
  }

  for (const audit of audits) {
    const event = auditLabels[audit.action]?.(audit);
    if (event) events.push(event);
  }

  // Denetim kaydi tutulmadan once kargoya verilmis siparisler icin etiket tarihi kargo kaydindan.
  const shipment = order.shipment;
  const hasSendAudit = (prefix: string) => audits.some((a) => a.action === `${prefix}_GONDERILDI`);
  if (shipment?.ykSentAt && !hasSendAudit("YURTICI")) events.push({ label: "Kargo etiketi oluşturuldu (Yurtiçi)", date: shipment.ykSentAt });
  if (shipment?.hjSentAt && !hasSendAudit("HEPSIJET")) events.push({ label: "Kargo etiketi oluşturuldu (HepsiJET)", date: shipment.hjSentAt });
  if (shipment?.shippedAt) events.push({ label: "Kargo firması paketi teslim aldı", date: shipment.shippedAt });
  if (shipment?.deliveredAt) events.push({ label: "Müşteriye teslim edildi", date: shipment.deliveredAt });

  for (const refund of input.refunds) {
    const what = refund.kind === "CANCEL" ? "Ödeme iptal edildi" : "Para iadesi yapıldı";
    const failed = refund.status === "FAILED";
    events.push({
      label: failed ? `${what} (başarısız)` : refund.status === "PENDING" ? `${what} (bekliyor)` : what,
      date: refund.createdAt,
      detail: withActor(`${formatPrice(refund.amountCents)}${refund.isShipping ? " · kargo" : ""}`, refund.createdByEmail),
      tone: failed ? "error" : "default"
    });
  }

  for (const rr of input.returnRequests) {
    events.push({ label: `${rr.type === "DEGISIM" ? "Değişim" : "İade"} talebi oluşturuldu`, date: rr.createdAt, detail: rr.reason });
  }

  for (const mail of input.emails) {
    const kind = isEmailKind(mail.kind) ? emailKindLabel[mail.kind] : mail.kind;
    events.push({
      label: mail.sent ? `E-posta gönderildi: ${kind}` : `E-posta gönderilemedi: ${kind}`,
      date: mail.createdAt,
      detail: [mail.subject, mail.to, mail.sent ? null : mail.error].filter(Boolean).join(" · "),
      tone: mail.sent ? "mail" : "error"
    });
  }

  return events.sort((a, b) => a.date.getTime() - b.date.getTime());
}
