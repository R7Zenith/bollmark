import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Thumb } from "@/components/admin/bundle-product-picker";
import { OrderStageBadge } from "@/components/admin/order-stage-badge";
import { Badge, type BadgeTone } from "@/components/admin/badge";
import { formatDateTime, formatPrice } from "@/lib/format";
import { getOrderStage, type OrderStageInput } from "@/lib/order-stage";

// Sanal POS "Ödeme Günlüğü": ardışık aynı müşteri hareketleri tek grupta, art arda
// tekrar eden aynı mesaj tek satırda (×N) gösterilir. Sunucu bileşeni; açılıp
// kapanma <details>, sipariş kartı CSS hover ile (istemci JS'i yok).

export type PaymentLogEntry = {
  id: string;
  createdAt: Date;
  kind: string;
  ok: boolean;
  errorCode: string | null;
  summary: string;
  orderId: string | null;
};

export type PaymentLogOrder = OrderStageInput & {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  totalCents: number;
  createdAt: Date;
  items: { id: string; name: string; quantity: number; totalCents: number; image: string | null }[];
};

const kindLabel: Record<string, string> = {
  INIT: "Ödeme başlatıldı",
  CALLBACK: "iyzico dönüşü",
  RETRIEVE: "Sorgulama",
  WEBHOOK: "iyzico bildirimi",
  REFUND: "İade",
  CANCEL: "İptal",
  TEST: "Bağlantı testi",
  RECONCILE: "Otomatik kontrol",
  EXPIRE: "Süre doldu",
  SETTINGS: "Ayarlar"
};

const sourceLabel: Record<string, string> = {
  poll: "müşterinin ödeme sayfası sordu",
  cron: "otomatik kontrol sordu",
  callback: "iyzico dönüşünde soruldu",
  webhook: "iyzico bildiriminde soruldu",
  admin: "admin sordu"
};

// Bankanın kartı reddetme sebepleri (admin için, bkz. lib/payment/iyzico/errors.ts).
const cardDeclineReason: Record<string, string> = {
  "10051": "kartın limiti/bakiyesi yetersiz",
  "10054": "kartın son kullanma tarihi hatalı",
  "10084": "kartın güvenlik kodu (CVC) hatalı",
  "10093": "kart internet alışverişine kapalı",
  "10012": "banka işlemi reddetti",
  "10005": "banka işlemi reddetti",
  "10201": "banka işlemi reddetti",
  "10220": "banka işlemi reddetti",
  "10215": "kart bilgileri geçersiz",
  "10217": "banka kartı 3D Secure olmadan kullanılamıyor",
  "10218": "banka kartına taksit yapılamıyor",
  "10221": "yurt dışı kartı kabul edilmiyor",
  "10034": "güvenlik (dolandırıcılık) şüphesi",
  "10041": "kart kayıp olarak bildirilmiş",
  "10043": "kart çalıntı olarak bildirilmiş"
};

// reconcileToken sonuç türleri (callback/webhook özetlerinde "→ kind").
const resultLabel: Record<string, string> = {
  paid: "ödeme alındı",
  double: "ÇİFT ÖDEME, iade edilmeli",
  late: "süresi dolmuş siparişe geç ödeme geldi",
  review: "ödeme güvenlik incelemesine alındı",
  failed: "ödeme başarısız",
  pending: "ödeme henüz tamamlanmadı",
  invalid: "ödeme doğrulanamadı",
  error: "iyzico'dan sonuç alınamadı",
  unknown: "eşleşen ödeme bulunamadı",
  already: "sonuç zaten kayıtlıydı",
  expired: "ödeme süresi dolmuştu"
};

const kurusToPrice = (text: string) => text.replace(/(\d+) kuruş/g, (_, n: string) => formatPrice(Number(n)));

// Teknik günlük metnini sade Türkçeye çevirir (kayıt değişmez, yalnız gösterim).
// Bilinmeyen kalıp olduğu gibi (kuruşlar TL'ye çevrilerek) gösterilir.
function friendlyText(kind: string, text: string, errorCode: string | null): string {
  const decline = errorCode ? cardDeclineReason[errorCode] : undefined;
  let m: RegExpExecArray | null;

  if (kind === "INIT") {
    if (text.startsWith("Ödeme başlatıldı")) return "Müşteri ödeme ekranını açtı";
    if ((m = /^Başlatma reddedildi: (.*)$/.exec(text))) return `Ödeme ekranı açılamadı: ${m[1]}`;
    if (text.startsWith("Başlatma isteği başarısız")) return "Ödeme ekranı açılamadı (iyzico'ya bağlanılamadı)";
    if (text.startsWith("Sepet oluşturulamadı")) return "Ödeme ekranı açılamadı (sepet bilgisi hazırlanamadı)";
  }
  if (kind === "CALLBACK") {
    if ((m = /→ (\w+)$/.exec(text))) return `Müşteri ödeme ekranından döndü: ${resultLabel[m[1]] ?? m[1]}`;
    if (text.startsWith("Callback token olmadan")) return "Ödeme dönüşü eksik bilgiyle geldi";
  }
  if (kind === "WEBHOOK") {
    if ((m = /→ (\w+)$/.exec(text))) return `iyzico bildirim gönderdi: ${resultLabel[m[1]] ?? m[1]}`;
    if (text.includes("yok sayıldı")) return "iyzico bildirimi geldi, işlem gerektirmedi";
    if (text.includes("imzası") || text.includes("gövdesi")) return "iyzico bildirimi doğrulanamadı, işlenmedi";
    if (text.includes("geçici hata")) return "iyzico bildirimi işlenirken geçici hata oluştu";
  }
  if (kind === "RETRIEVE") {
    if (text.startsWith("PAID — başka")) return "Ödeme alındı (zaten kaydedilmişti)";
    if ((m = /^PAID → (\w+)(?:; not: (.*))?$/.exec(text))) {
      const base = m[1] === "paid" ? "Ödeme alındı" : (resultLabel[m[1]] ?? m[1]).replace(/^./, (c) => c.toUpperCase());
      return m[2] ? `${base} — not: ${m[2]}` : base;
    }
    if (text.startsWith("REVIEW")) return "iyzico ödemeyi güvenlik incelemesine aldı (kargolamayın)";
    if (text.startsWith("FAILURE görüldü")) return "Müşteri 3D Secure (SMS) ekranında, sonuç bekleniyor";
    if (text.startsWith("FAILED")) return decline ? `Ödeme başarısız: ${decline}` : "Ödeme başarısız";
    if ((m = /^INVALID — (.*)$/.exec(text))) return `Ödeme doğrulanamadı: ${m[1]}`;
    if (text.startsWith("PENDING")) return "Ödeme henüz tamamlanmadı";
    if (text.startsWith("token süresi doldu")) return "Müşteri ödeme yapmadan ayrıldı (ödeme ekranının süresi doldu)";
    if (text.startsWith("anahtarlar çözülemedi")) return "iyzico API anahtarları okunamadı";
    if (text.startsWith("iyzico hatası")) {
      if (decline) return `Ödeme başarısız: ${decline}`;
      if (errorCode === "5122") return "Bu ödeme ekranında ödeme yapılmamış";
      return "iyzico'dan sonuç alınamadı";
    }
  }
  if (kind === "EXPIRE" && text.startsWith("Ödeme süresi doldu")) {
    return `Ödeme yapılmadı, sipariş otomatik iptal edildi${text.slice(text.indexOf(";") >= 0 ? text.indexOf(";") : text.length).replace(/;/g, ",")}`;
  }
  if (kind === "RECONCILE" && (m = /^Süpürme: (\d+) deneme sorgulandı, (\d+) süresi dolan sipariş incelendi, (\d+) iptal(?:, ertelenen: (.*))?$/.exec(text))) {
    const parts = [`${m[1]} ödeme denemesi kontrol edildi`];
    if (m[2] !== "0") parts.push(`${m[2]} süresi dolan sipariş incelendi`);
    if (m[3] !== "0") parts.push(`${m[3]} sipariş iptal edildi`);
    if (m[4]) parts.push(`${m[4].split(",").length} sipariş sonuç netleşmediği için beklemede`);
    return `Otomatik kontrol: ${parts.join(", ")}`;
  }
  return kurusToPrice(text);
}

// Teknik ayrıntı: sade metinden farklı bilgi taşıyorsa (ham iyzico mesajı vb.) ayrıca gösterilir.
function technicalDetail(kind: string, text: string, ok: boolean): string | null {
  if (ok && kind !== "RECONCILE") return null;
  const m = /^(?:iyzico hatası|Başlatma reddedildi|Başlatma isteği başarısız|Sepet oluşturulamadı|INVALID —): ?(.*)$/.exec(text);
  if (m && m[1]) return m[1];
  if (kind === "RECONCILE" && text.includes("ertelenen:")) return text.slice(text.indexOf("ertelenen:"));
  return ok ? null : text;
}

// Grup başlığında siparişin aşaması değil ödeme sonucu gösterilir.
function PaymentBadge({ order }: { order: PaymentLogOrder }) {
  const [tone, label]: [BadgeTone, string] =
    order.paymentStatus === "PAID"
      ? ["green", "Ödeme başarılı"]
      : order.paymentStatus === "PARTIALLY_REFUNDED"
        ? ["green", "Ödeme başarılı · kısmi iade"]
        : order.paymentStatus === "REFUNDED"
          ? ["gray", "İade edildi"]
          : order.paymentStatus === "REVIEW"
            ? ["amber", "Ödeme incelemede"]
            : order.paymentStatus === "FAILED"
              ? ["red", "Ödeme başarısız"]
              : order.status === "CANCELLED"
                ? ["gray", "Ödenmedi · iptal"]
                : ["yellow", "Ödeme bekleniyor"];
  return <Badge tone={tone}>{label}</Badge>;
}

type Row = {
  key: string;
  kind: string;
  ok: boolean;
  errorCode: string | null;
  text: string;
  orderId: string | null;
  count: number;
  firstAt: Date;
  lastAt: Date;
  sources: Set<string>;
};

type Group = { key: string; orderIds: string[]; rows: Row[]; okCount: number; failCount: number; firstAt: Date; lastAt: Date };

// "(cron) iyzico hatası: ..." -> kaynak ayrı, metin ayrı (tekrarlar kaynaktan bağımsız birleşsin).
function splitSource(summary: string): { source: string | null; text: string } {
  const match = /^\((\w+)\)\s*([\s\S]*)$/.exec(summary);
  return match ? { source: match[1], text: match[2] } : { source: null, text: summary };
}

// Sayfadaki tüm kayıtlarda müşteri başına TEK grup (arada başka kayıt olsa da), grup
// içinde aynı mesaj tek satır. Loglar yeniden eskiye geldiği için Map ekleme sırası
// grupları ve satırları en son hareketlerine göre sıralar.
function groupLogs(logs: PaymentLogEntry[], orders: Map<string, PaymentLogOrder>): Group[] {
  const groups = new Map<string, Group & { rowMap: Map<string, Row> }>();
  for (const log of logs) {
    const order = log.orderId ? orders.get(log.orderId) : undefined;
    const groupKey = order ? `c:${order.customerEmail.trim().toLowerCase()}` : "sistem";
    let group = groups.get(groupKey);
    if (!group) {
      group = { key: groupKey, orderIds: [], rows: [], rowMap: new Map(), okCount: 0, failCount: 0, firstAt: log.createdAt, lastAt: log.createdAt };
      groups.set(groupKey, group);
    }
    if (log.ok) group.okCount += 1;
    else group.failCount += 1;
    group.firstAt = log.createdAt;
    if (log.orderId && !group.orderIds.includes(log.orderId)) group.orderIds.push(log.orderId);

    const { source, text } = splitSource(log.summary);
    const rowKey = [log.kind, log.ok, log.errorCode, log.orderId, text].join("|");
    const existing = group.rowMap.get(rowKey);
    if (existing) {
      existing.count += 1;
      existing.firstAt = log.createdAt;
      if (source) existing.sources.add(source);
      continue;
    }
    const row: Row = {
      key: rowKey,
      kind: log.kind,
      ok: log.ok,
      errorCode: log.errorCode,
      text,
      orderId: log.orderId,
      count: 1,
      firstAt: log.createdAt,
      lastAt: log.createdAt,
      sources: new Set(source ? [source] : [])
    };
    group.rowMap.set(rowKey, row);
    group.rows.push(row);
  }
  return [...groups.values()];
}

function time(date: Date) {
  return formatDateTime(date, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function timeRange(first: Date, last: Date) {
  if (last.getTime() - first.getTime() < 60_000) return time(last);
  const sameDay = time(first).slice(0, 5) === time(last).slice(0, 5);
  return `${time(first)} – ${sameDay ? formatDateTime(last, { hour: "2-digit", minute: "2-digit" }) : time(last)}`;
}

function OrderHoverCard({ order }: { order: PaymentLogOrder }) {
  return (
    <span className="group/order relative inline-block">
      <Link
        href={`/admin/siparisler/${order.id}`}
        className="font-mono text-xs text-admin-accent underline-offset-2 hover:underline"
      >
        {order.orderNumber}
      </Link>
      <span className="invisible absolute left-0 top-full z-30 w-80 pt-2 opacity-0 transition-opacity group-hover/order:visible group-hover/order:opacity-100">
        <span className="block rounded-lg border border-admin-border bg-admin-surface p-4 text-left shadow-lg">
          <span className="flex items-center justify-between gap-2">
            <span className="font-mono text-sm font-medium text-admin-text">{order.orderNumber}</span>
            <OrderStageBadge stage={getOrderStage(order)} />
          </span>
          <span className="mt-1 block text-xs text-admin-text-muted">
            {order.customerName} · {formatDateTime(order.createdAt, { dateStyle: "short", timeStyle: "short" })}
          </span>
          <span className="mt-3 block space-y-2">
            {order.items.map((item) => (
              <span key={item.id} className="flex items-center gap-3">
                <Thumb image={item.image} className="h-12 w-9" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs text-admin-text">{item.name}</span>
                  <span className="block text-xs text-admin-text-muted">
                    {item.quantity} adet · {formatPrice(item.totalCents)}
                  </span>
                </span>
              </span>
            ))}
          </span>
          <span className="mt-3 flex items-center justify-between border-t border-admin-border pt-3 text-sm">
            <span className="text-admin-text-muted">Toplam</span>
            <span className="font-semibold text-admin-text">{formatPrice(order.totalCents)}</span>
          </span>
        </span>
      </span>
    </span>
  );
}

export function PaymentLogGroups({ logs, orders }: { logs: PaymentLogEntry[]; orders: PaymentLogOrder[] }) {
  const orderMap = new Map(orders.map((o) => [o.id, o]));
  const groups = groupLogs(logs, orderMap);

  return (
    <div className="divide-y divide-admin-border rounded-md border border-admin-border">
      {groups.map((group, index) => {
        const groupOrders = group.orderIds.map((id) => orderMap.get(id)).filter((o): o is PaymentLogOrder => Boolean(o));
        const main = groupOrders[0];
        return (
          <details key={`${group.key}-${index}`} className="group/row">
            <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5 text-sm hover:bg-admin-bg [&::-webkit-details-marker]:hidden">
              <ChevronRight size={16} className="shrink-0 text-admin-text-muted transition-transform group-open/row:rotate-90" />
              <span className="w-36 shrink-0 text-xs tabular-nums text-admin-text-muted">
                {timeRange(group.firstAt, group.lastAt)}
              </span>
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${group.failCount > 0 ? "bg-red-500" : "bg-green-500"}`}
                aria-hidden="true"
              />
              <span className="w-44 shrink-0 truncate font-medium text-admin-text">
                {main ? main.customerName : "Sistem"}
              </span>
              <span className="flex min-w-0 flex-1 items-center gap-2">
                {groupOrders.length > 0 ? (
                  groupOrders.map((o) => <OrderHoverCard key={o.id} order={o} />)
                ) : (
                  <span className="truncate text-admin-text-muted">Otomatik kontroller</span>
                )}
                {main && <span className="text-admin-text-muted">· {formatPrice(main.totalCents)}</span>}
                {main && <PaymentBadge order={main} />}
              </span>
              <span className="hidden shrink-0 text-xs text-admin-text-muted sm:inline">
                {group.okCount + group.failCount} hareket
                {group.failCount > 0 && <span className="text-red-600"> · {group.failCount} hata</span>}
              </span>
            </summary>
            <ul className="border-t border-admin-border bg-admin-bg/50 px-4 py-1">
              {group.rows.map((row) => {
                const rowOrder = row.orderId ? orderMap.get(row.orderId) : undefined;
                const friendly = friendlyText(row.kind, row.text, row.errorCode);
                const technical = technicalDetail(row.kind, row.text, row.ok);
                const sources = [...row.sources].map((s) => sourceLabel[s] ?? s).join(", ");
                // Satır tek satırda kısalır; tıklayınca tam metin altta açılır.
                const detailLines: [string, string][] = [
                  ["Açıklama", friendly],
                  ...(technical ? ([["Teknik", technical]] as [string, string][]) : []),
                  ...(row.errorCode ? ([["Hata kodu", row.errorCode]] as [string, string][]) : []),
                  ...(sources ? ([["Kaynak", sources]] as [string, string][]) : []),
                  ...(row.count > 1 ? ([["Tekrar", `${row.count} kez`]] as [string, string][]) : []),
                  ["Kayıt", row.text]
                ];
                return (
                  <li key={`${row.key}-${row.lastAt.getTime()}`}>
                    <details className="group/line">
                    <summary className="flex cursor-pointer list-none items-center gap-3 rounded py-1.5 pl-7 text-sm hover:bg-admin-surface [&::-webkit-details-marker]:hidden">
                    <span className="w-36 shrink-0 text-xs tabular-nums text-admin-text-muted">
                      {timeRange(row.firstAt, row.lastAt)}
                    </span>
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${row.ok ? "bg-green-500" : "bg-red-500"}`}
                      aria-hidden="true"
                    />
                    <span className="w-32 shrink-0 text-admin-text">{kindLabel[row.kind] ?? row.kind}</span>
                    {groupOrders.length > 1 && rowOrder && (
                      <span className="shrink-0 font-mono text-xs text-admin-text-muted">{rowOrder.orderNumber}</span>
                    )}
                    <span className="min-w-0 flex-1 truncate" title="Tamamını görmek için tıklayın">
                      <span className="text-admin-text">{friendly}</span>
                      {technical && <span className="text-xs text-admin-text-muted"> · Teknik: {technical}</span>}
                      {sources && <span className="text-xs text-admin-text-muted"> · {sources}</span>}
                    </span>
                    {row.errorCode && <Badge tone="red-muted">Kod {row.errorCode}</Badge>}
                    {row.count > 1 && (
                      <span className="shrink-0 rounded bg-admin-surface px-1.5 py-0.5 text-xs font-medium text-admin-text-muted ring-1 ring-admin-border">
                        ×{row.count}
                      </span>
                    )}
                    </summary>
                    <dl className="mb-2 ml-[13.5rem] mr-2 grid grid-cols-[6rem_1fr] gap-x-3 gap-y-1 rounded-md border border-admin-border bg-admin-surface px-3 py-2 text-xs">
                      {detailLines.map(([label, value]) => (
                        <div key={label} className="contents">
                          <dt className="text-admin-text-muted">{label}</dt>
                          <dd className="whitespace-pre-wrap break-words text-admin-text">{value}</dd>
                        </div>
                      ))}
                    </dl>
                    </details>
                  </li>
                );
              })}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
