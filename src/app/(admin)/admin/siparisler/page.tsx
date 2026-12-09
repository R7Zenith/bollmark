import Link from "next/link";
import { Package, ShoppingCart, RotateCcw, Truck, Clock, Download, Trash2, AlertTriangle } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { EmptyState } from "@/components/admin/empty-state";
import { OrdersFilters } from "@/components/admin/orders-filters";
import { OrdersTable, type OrderRow } from "@/components/admin/orders-table";
import { OrdersPeriodSelect } from "@/components/admin/orders-period-select";
import { OrdersTabs } from "@/components/admin/orders-tabs";
import { OrderStageLegend } from "@/components/admin/order-stage-badge";
import { StatCard } from "@/components/admin/stat-card";
import { Pagination } from "@/components/admin/pagination";
import { resolvePeriodRange } from "@/lib/order-period";
import { buildOrdersWhere, resolveTab, resolveUnpaidSubFilter, tabStages, type OrderTabKey } from "@/lib/order-query";
import { getOrderStage, orderStageHint, orderStages, orderStageWhere, type OrderStage } from "@/lib/order-stage";
import { getOrdersSummaryStats } from "@/lib/order-stats";
import { firstImageUrl, pickCoverImage } from "@/lib/catalog";
import { optionValue } from "@/lib/variant-attributes";
import { sweepPayments } from "@/lib/payment/orders/expire";
import { safeTrackingUrl } from "@/lib/yurtici/map";

// Lazy odeme suprumesi iyzico'ya birkac cagri yapabilir
export const maxDuration = 60;

type SortKey = "orderNumber" | "customerName" | "total" | "createdAt";
const sortKeys: SortKey[] = ["orderNumber", "customerName", "total", "createdAt"];

const PAGE_SIZE = 20;

interface SearchParams {
  q?: string;
  durum?: string;
  kargoDurum?: string;
  baslangic?: string;
  bitis?: string;
  sort?: string;
  dir?: string;
  donem?: string;
  sekme?: string;
  sayfa?: string;
  dikkat?: string;
  odeme?: string;
}

type ItemSource = {
  id: string;
  quantity: number;
  unitPriceCents: number;
  product: {
    name: string;
    code: string | null;
    images: { url: string }[];
    optionImages: { url: string; valueId: string; isCover: boolean }[];
  };
  variant: {
    sku: string;
    options: { valueId: string; value: { value: string; position: number; attribute: { name: string; isColor: boolean } } }[];
  } | null;
};

// Listedeki "Urun Bilgileri" satirlari - gorsel detaydaki gibi: siparisteki rengin vitrin fotografi, yoksa ilk fotograf.
function orderItemLines(items: ItemSource[]): OrderRow["items"] {
  return items.map((item) => {
    const colorValueId = item.variant?.options.find((o) => o.value.attribute.isColor)?.valueId;
    return {
      id: item.id,
      name: item.product.name,
      image:
        pickCoverImage(item.product.optionImages.filter((img) => img.valueId === colorValueId))?.url ??
        firstImageUrl(item.product),
      sku: item.variant?.sku ?? item.product.code ?? null,
      color: item.variant ? optionValue(item.variant, "Renk") : "",
      size: item.variant ? optionValue(item.variant, "Beden") : "",
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents
    };
  });
}

// Durum sutunundaki kargo kutusu: firma logosu + tiklanabilir takip no. Kosul orderStageHint'in
// omitTracking'i ile ayni (firma ya da takip no var): metinden dusen bilgi burada gorunur.
function shipmentLine(
  shipment: { provider: string | null; carrier: string; trackingCode: string | null; trackingUrl: string | null } | null
): OrderRow["shipment"] {
  if (!shipment || !(shipment.carrier || shipment.trackingCode)) return null;
  const hint = `${shipment.provider ?? ""} ${shipment.carrier}`;
  const carrier = /hepsi/i.test(hint) ? "HEPSIJET" : /yurt/i.test(hint) ? "YURTICI" : null;
  return {
    carrier,
    carrierName: shipment.carrier,
    trackingCode: shipment.trackingCode,
    trackingUrl: safeTrackingUrl(shipment.trackingUrl)
  };
}

export default async function AdminOrdersPage({
  searchParams
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { q, durum, kargoDurum, baslangic, bitis, sort, dir, donem, sekme, sayfa, dikkat, odeme } = await searchParams;
  const onlyAttention = dikkat === "1";
  const session = await getServerSession(authOptions);
  const isAdmin = session?.user?.role === "ADMIN";

  // Lazy odeme mutabakati/sure dolumu (kucuk parti): callback/webhook ulasmamis odemeler ve suresi
  // dolan siparisler icin cron'a ek. Hata sayfayi bozmaz.
  await sweepPayments(10).catch((error) => console.error("Ödeme süpürmesi başarısız (yoksayıldı):", error));

  const totalCount = await prisma.order.count({ where: { deletedAt: null } });

  if (totalCount === 0) {
    return (
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-admin-text">Siparişler</h1>
          {isAdmin && (
            <Link
              href="/admin/silinen-siparisler"
              className="flex items-center gap-2 rounded-md border border-admin-border bg-admin-surface px-3 py-2 text-sm font-medium text-admin-text hover:bg-admin-bg"
            >
              <Trash2 size={16} />
              Silinen Siparişler
            </Link>
          )}
        </div>
        <div className="mt-8 rounded-lg border border-admin-border bg-admin-surface">
          <EmptyState icon={Package} title="Henüz sipariş yok" description="Mağazandan ilk sipariş geldiğinde burada görünecek." />
        </div>
      </div>
    );
  }

  const sortKey: SortKey = sortKeys.includes(sort as SortKey) ? (sort as SortKey) : "createdAt";
  const sortDir: "asc" | "desc" = dir === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number(sayfa) || 1);
  const activeTab: OrderTabKey = resolveTab(sekme);
  const unpaidSub = activeTab === "odenmeyen" ? resolveUnpaidSubFilter(odeme) : undefined;
  const now = new Date();

  const periodRange = resolvePeriodRange(donem, baslangic, bitis);
  const listWhere = buildOrdersWhere({
    q,
    durum,
    kargoDurum,
    dateRange: periodRange.current,
    sekme: activeTab,
    odeme: unpaidSub,
    dikkat: onlyAttention,
    now
  });
  const badgeWhere = buildOrdersWhere({ q, durum, kargoDurum, dateRange: periodRange.current, dikkat: onlyAttention });

  const [filteredCount, orders, stageCountList, summaryStats, attentionCount] = await Promise.all([
    prisma.order.count({ where: listWhere }),
    prisma.order.findMany({
      where: listWhere,
      include: {
        shipment: true,
        // Listede urun fotograflari (detaydaki gibi: siparisteki rengin vitrin fotografi, yoksa ilk fotograf)
        items: {
          select: {
            id: true,
            quantity: true,
            unitPriceCents: true,
            product: {
              select: {
                name: true,
                code: true,
                images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
                optionImages: { orderBy: { position: "asc" }, select: { url: true, valueId: true, isCover: true } }
              }
            },
            variant: { select: { sku: true, options: { select: { valueId: true, value: { select: { value: true, position: true, attribute: { select: { name: true, isColor: true } } } } } } } }
          }
        }
      },
      orderBy:
        sortKey === "orderNumber"
          ? { orderNumber: sortDir }
          : sortKey === "customerName"
            ? { customerName: sortDir }
            : sortKey === "total"
              ? { totalCents: sortDir }
              : { createdAt: sortDir },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE
    }),
    Promise.all(orderStages.map((stage) => prisma.order.count({ where: { AND: [badgeWhere, orderStageWhere(stage, now)] } }))),
    getOrdersSummaryStats(periodRange),
    prisma.order.count({ where: { deletedAt: null, needsAttention: true } })
  ]);

  const stageCounts = Object.fromEntries(orderStages.map((stage, i) => [stage, stageCountList[i]])) as Record<OrderStage, number>;
  const tabCounts = Object.fromEntries(
    Object.entries(tabStages).map(([tab, stages]) => [tab, stages.reduce((sum, stage) => sum + stageCounts[stage], 0)])
  ) as Record<OrderTabKey, number>;
  const unpaidCounts = { bekleyen: stageCounts.ODEME_BEKLIYOR, yarim: stageCounts.ODEME_YARIM };

  const rows: OrderRow[] = orders.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    customerName: o.customerName,
    stage: getOrderStage(o, now),
    stageHint: orderStageHint(o, now, { omitTracking: true }),
    shipment: shipmentLine(o.shipment),
    items: orderItemLines(o.items),
    city: [o.district, o.city].filter(Boolean).join(" / "),
    needsAttention: o.needsAttention,
    attentionNote: o.attentionNote,
    totalCents: o.totalCents,
    createdAt: o.createdAt.toISOString()
  }));

  const sharedParams = new URLSearchParams();
  if (q) sharedParams.set("q", q);
  if (durum) sharedParams.set("durum", durum);
  if (kargoDurum) sharedParams.set("kargoDurum", kargoDurum);
  if (donem) sharedParams.set("donem", donem);
  if (donem === "ozel") {
    if (baslangic) sharedParams.set("baslangic", baslangic);
    if (bitis) sharedParams.set("bitis", bitis);
  }
  if (sekme) sharedParams.set("sekme", sekme);
  if (unpaidSub) sharedParams.set("odeme", unpaidSub);
  if (onlyAttention) sharedParams.set("dikkat", "1");

  const paginationBaseParams = new URLSearchParams(sharedParams);
  if (sort) paginationBaseParams.set("sort", sort);
  if (dir) paginationBaseParams.set("dir", dir);
  const paginationBaseUrl = `/admin/siparisler${paginationBaseParams.toString() ? `?${paginationBaseParams.toString()}` : ""}`;
  const totalPages = Math.max(1, Math.ceil(filteredCount / PAGE_SIZE));

  const exportUrl = `/api/admin/siparisler/disa-aktar${sharedParams.toString() ? `?${sharedParams.toString()}` : ""}`;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-admin-text">Siparişler</h1>
        <div className="flex items-center gap-3">
          <OrdersPeriodSelect />
          <a
            href={exportUrl}
            className="flex items-center gap-2 rounded-md border border-admin-border bg-admin-surface px-3 py-2 text-sm font-medium text-admin-text hover:bg-admin-bg"
          >
            <Download size={16} />
            Dışa Aktar
          </a>
          {isAdmin && (
            <Link
              href="/admin/silinen-siparisler"
              className="flex items-center gap-2 rounded-md border border-admin-border bg-admin-surface px-3 py-2 text-sm font-medium text-admin-text hover:bg-admin-bg"
            >
              <Trash2 size={16} />
              Silinen Siparişler
            </Link>
          )}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        <StatCard
          icon={ShoppingCart}
          label="Siparişler"
          value={summaryStats.orderCount.value}
          trend={summaryStats.orderCount.trend}
          sparkline={summaryStats.orderCount.sparkline}
        />
        <StatCard
          icon={Package}
          label="Sipariş Edilen Ürünler"
          value={summaryStats.orderedQuantity.value}
          trend={summaryStats.orderedQuantity.trend}
          sparkline={summaryStats.orderedQuantity.sparkline}
        />
        <StatCard
          icon={RotateCcw}
          label="İade Edilen Ürünler"
          value={summaryStats.returnedQuantity.value}
          trend={summaryStats.returnedQuantity.trend}
          sparkline={summaryStats.returnedQuantity.sparkline}
        />
        <StatCard
          icon={Truck}
          label="Gönderilen Ürünler"
          value={summaryStats.shippedQuantity.value}
          trend={summaryStats.shippedQuantity.trend}
          sparkline={summaryStats.shippedQuantity.sparkline}
        />
        <StatCard
          icon={Clock}
          label="Gönderim Süresi"
          value={summaryStats.avgShippingDuration.value}
          trend={summaryStats.avgShippingDuration.trend}
          sparkline={summaryStats.avgShippingDuration.sparkline}
        />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <OrdersTabs counts={tabCounts} unpaidCounts={unpaidCounts} />
        {(attentionCount > 0 || onlyAttention) && (
          <Link
            href={(() => {
              const params = new URLSearchParams(sharedParams);
              if (onlyAttention) params.delete("dikkat");
              else params.set("dikkat", "1");
              return `/admin/siparisler${params.toString() ? `?${params.toString()}` : ""}`;
            })()}
            className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium ${
              onlyAttention
                ? "border-red-300 bg-red-50 text-red-700"
                : "border-admin-border bg-admin-surface text-admin-text hover:bg-admin-bg"
            }`}
          >
            <AlertTriangle size={16} />
            Dikkat gerekiyor ({attentionCount})
          </Link>
        )}
      </div>

      <div className="mt-4">
        <OrdersFilters />
      </div>

      <div className="mt-3">
        <OrderStageLegend />
      </div>

      <div className="mt-4">
        <OrdersTable orders={rows} initialSort={{ key: sortKey, direction: sortDir }} canDelete={isAdmin} />
      </div>

      {totalPages > 1 && (
        <div className="mt-3 rounded-lg border border-admin-border bg-admin-surface">
          <Pagination page={page} totalPages={totalPages} baseUrl={paginationBaseUrl} />
        </div>
      )}
    </div>
  );
}
