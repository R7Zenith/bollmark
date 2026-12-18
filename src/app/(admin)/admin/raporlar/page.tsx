import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";
import { Card } from "@/components/admin/card";
import { RaporlarFilters } from "@/components/admin/raporlar-filters";
import { TopProductsChart } from "@/components/admin/top-products-chart";
import { TopProductsTable, type TopProductRow } from "@/components/admin/top-products-table";
import { BreakdownTable, type BreakdownRow } from "@/components/admin/breakdown-table";
import { StatCard } from "@/components/admin/stat-card";
import { RevenueChart, type DailyRevenuePoint } from "@/components/admin/revenue-chart";
import { Wallet, ShoppingCart, Receipt, Package } from "lucide-react";
import { REVENUE_STATUSES } from "@/lib/orders";
import { orderStageWhere } from "@/lib/order-stage";
import { addDaysToDateKey, formatDate, formatPrice, istanbulDateKey, istanbulDayStart } from "@/lib/format";

const ALLOWED_DAYS = [7, 30, 90];
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

// Önceki eşit uzunluktaki döneme göre yüzde değişim; önceki dönem 0 ise karşılaştırma yok.
function percentTrend(current: number, previous: number) {
  if (previous === 0) return undefined;
  const pct = Math.round(((current - previous) / previous) * 100);
  const direction: "up" | "down" = pct >= 0 ? "up" : "down";
  return { direction, label: `önceki döneme göre ${pct >= 0 ? "+" : ""}%${pct}` };
}

function SummaryRow({
  label,
  value,
  note,
  strong = false,
  muted = false
}: {
  label: string;
  value: string;
  note?: string;
  strong?: boolean;
  muted?: boolean;
}) {
  return (
    <div className={`flex items-baseline justify-between gap-4 py-2.5 ${strong ? "border-t border-admin-border pt-3" : ""}`}>
      <div className="min-w-0">
        <p className={`text-sm ${strong ? "font-semibold text-admin-text" : muted ? "text-admin-text-muted" : "text-admin-text"}`}>
          {label}
        </p>
        {note && <p className="text-xs text-admin-text-muted">{note}</p>}
      </div>
      <p className={`shrink-0 text-sm tabular-nums ${strong ? "font-semibold text-admin-text" : muted ? "text-admin-text-muted" : "text-admin-text"}`}>
        {value}
      </p>
    </div>
  );
}

export default async function RaporlarPage({
  searchParams
}: {
  searchParams: Promise<{ gun?: string; baslangic?: string; bitis?: string }>;
}) {
  await requireAdmin();
  const { gun, baslangic, bitis } = await searchParams;
  const now = new Date();
  const todayKey = istanbulDateKey(now);
  let days = ALLOWED_DAYS.includes(Number(gun)) ? Number(gun) : 30;
  // Son N gün: Istanbul gününün başlangıcından geriye (bugün dahil N gün).
  let startKey = addDaysToDateKey(todayKey, -(days - 1));
  let endKey = todayKey;
  // Özel aralık: iki tarih de geçerli ve sıralıysa (bitiş dahil) onları kullan;
  // eksik/hatalıysa varsayılan son 30 gün gösterilir.
  if (gun === "ozel" && baslangic && bitis && DATE_KEY.test(baslangic) && DATE_KEY.test(bitis) && baslangic <= bitis) {
    startKey = baslangic;
    endKey = bitis;
    days = Math.round((Date.parse(bitis) - Date.parse(baslangic)) / 86_400_000) + 1;
  }
  const since = istanbulDayStart(startKey);
  const until = istanbulDayStart(addDaysToDateKey(endKey, 1));
  // Karşılaştırma için hemen önceki eşit uzunluktaki dönem.
  const prevStartKey = addDaysToDateKey(startKey, -days);
  const prevSince = istanbulDayStart(prevStartKey);
  const revenueWhere = { status: { in: REVENUE_STATUSES }, deletedAt: null };

  const [grouped, periodOrders, prevOrders, prevItems, cancelled] = await Promise.all([
    prisma.orderItem.groupBy({
      by: ["productId"],
      where: { order: { ...revenueWhere, createdAt: { gte: since, lt: until } } },
      _sum: { quantity: true, totalCents: true }
    }),
    prisma.order.findMany({
      where: { ...revenueWhere, createdAt: { gte: since, lt: until } },
      select: {
        createdAt: true,
        subtotalCents: true,
        shippingCents: true,
        totalCents: true,
        kalpDiscountCents: true,
        campaignDiscountCents: true
      }
    }),
    prisma.order.findMany({
      where: { ...revenueWhere, createdAt: { gte: prevSince, lt: since } },
      select: { createdAt: true, totalCents: true }
    }),
    prisma.orderItem.aggregate({
      where: { order: { ...revenueWhere, createdAt: { gte: prevSince, lt: since } } },
      _sum: { quantity: true }
    }),
    prisma.order.aggregate({
      where: { AND: [orderStageWhere("IPTAL_IADE", now), { deletedAt: null, createdAt: { gte: since, lt: until } }] },
      _count: true,
      _sum: { totalCents: true }
    })
  ]);

  // Dönem toplamları
  const revenueCents = periodOrders.reduce((s, o) => s + o.totalCents, 0);
  const subtotalCents = periodOrders.reduce((s, o) => s + o.subtotalCents, 0);
  const shippingCents = periodOrders.reduce((s, o) => s + o.shippingCents, 0);
  // Kupon + paket + puan indirimi; siparişteki tavan nedeniyle alan alan toplamak
  // yerine farktan hesaplanır ki döküm ciroya birebir otursun.
  const discountCents = subtotalCents + shippingCents - revenueCents;
  // Kalp Topla / Efsane Cuma indirimleri satır fiyatına gömülüdür (bilgi amaçlı).
  const lineCampaignCents = periodOrders.reduce((s, o) => s + o.kalpDiscountCents + o.campaignDiscountCents, 0);
  const orderCount = periodOrders.length;
  const avgBasketCents = orderCount > 0 ? Math.round(revenueCents / orderCount) : 0;
  const unitsSold = grouped.reduce((s, g) => s + (g._sum.quantity ?? 0), 0);

  const prevRevenueCents = prevOrders.reduce((s, o) => s + o.totalCents, 0);
  const prevOrderCount = prevOrders.length;
  const prevAvgBasketCents = prevOrderCount > 0 ? Math.round(prevRevenueCents / prevOrderCount) : 0;
  const prevUnitsSold = prevItems._sum.quantity ?? 0;

  // Günlük seri: bu dönemin i. günü, önceki dönemin i. günüyle eşleşir.
  const dailyData: DailyRevenuePoint[] = [];
  const dayIndex = new Map<string, DailyRevenuePoint>();
  const prevDayIndex = new Map<string, DailyRevenuePoint>();
  for (let i = 0; i < days; i++) {
    const point: DailyRevenuePoint = { date: addDaysToDateKey(startKey, i), revenueCents: 0, orders: 0, prevRevenueCents: 0 };
    dailyData.push(point);
    dayIndex.set(point.date, point);
    prevDayIndex.set(addDaysToDateKey(prevStartKey, i), point);
  }
  for (const o of periodOrders) {
    const point = dayIndex.get(istanbulDateKey(o.createdAt));
    if (!point) continue;
    point.revenueCents += o.totalCents;
    point.orders += 1;
  }
  for (const o of prevOrders) {
    const point = prevDayIndex.get(istanbulDateKey(o.createdAt));
    if (point) point.prevRevenueCents += o.totalCents;
  }

  const productIds = grouped.map((g) => g.productId);
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: {
      id: true,
      name: true,
      costCents: true,
      category: { select: { id: true, name: true } },
      brand: { select: { id: true, name: true } }
    }
  });
  const productMap = new Map(products.map((p) => [p.id, p]));

  // Adede göre; eşit adette ciro belirler (yoksa 1'er adetli ürünler rastgele kesilir).
  const topProducts: TopProductRow[] = [...grouped]
    .sort(
      (a, b) =>
        (b._sum.quantity ?? 0) - (a._sum.quantity ?? 0) || (b._sum.totalCents ?? 0) - (a._sum.totalCents ?? 0)
    )
    .slice(0, 10)
    .map((g) => {
      const product = productMap.get(g.productId);
      const quantity = g._sum.quantity ?? 0;
      const revenueCents = g._sum.totalCents ?? 0;
      const marginPercent =
        product?.costCents != null && revenueCents > 0
          ? Math.round(((revenueCents - product.costCents * quantity) / revenueCents) * 100)
          : null;
      return {
        productId: g.productId,
        name: product?.name ?? "Silinmiş ürün",
        quantity,
        revenueCents,
        marginPercent
      };
    });
  const missingCostCount = topProducts.filter((p) => p.marginPercent === null).length;
  // Ciro grafiği adede göre değil, ciroya göre ilk 10 ürünü gösterir.
  const topRevenueProducts = [...grouped]
    .sort((a, b) => (b._sum.totalCents ?? 0) - (a._sum.totalCents ?? 0))
    .slice(0, 10)
    .map((g) => ({ name: productMap.get(g.productId)?.name ?? "Silinmiş ürün", revenueCents: g._sum.totalCents ?? 0 }));

  // Kategori/marka kirilimi tum siparis kalemleri uzerinden - Prisma bu
  // ilişkiyi tek sorguda gruplayamadigi icin (Product uzerinden dolayli),
  // once urun bazli gruplanan veri uygulamada kategori/markaya toplanir.
  const categoryTotals = new Map<string, BreakdownRow>();
  const brandTotals = new Map<string, BreakdownRow>();
  for (const g of grouped) {
    const product = productMap.get(g.productId);
    const quantity = g._sum.quantity ?? 0;
    const revenueCents = g._sum.totalCents ?? 0;

    const catKey = product?.category?.id ?? "yok";
    const catEntry = categoryTotals.get(catKey) ?? {
      key: catKey,
      name: product?.category?.name ?? "Kategorisiz",
      quantity: 0,
      revenueCents: 0
    };
    catEntry.quantity += quantity;
    catEntry.revenueCents += revenueCents;
    categoryTotals.set(catKey, catEntry);

    const brandKey = product?.brand?.id ?? "yok";
    const brandEntry = brandTotals.get(brandKey) ?? {
      key: brandKey,
      name: product?.brand?.name ?? "Markasız",
      quantity: 0,
      revenueCents: 0
    };
    brandEntry.quantity += quantity;
    brandEntry.revenueCents += revenueCents;
    brandTotals.set(brandKey, brandEntry);
  }
  const categoryRows = [...categoryTotals.values()].sort((a, b) => b.revenueCents - a.revenueCents);
  const brandRows = [...brandTotals.values()].sort((a, b) => b.revenueCents - a.revenueCents);

  // Tahmini brüt kâr: yalnız maliyeti girilmiş ürünlerin satır cirosu - maliyet.
  let costedRevenueCents = 0;
  let grossProfitCents = 0;
  let itemRevenueCents = 0;
  for (const g of grouped) {
    const product = productMap.get(g.productId);
    const lineRevenue = g._sum.totalCents ?? 0;
    itemRevenueCents += lineRevenue;
    if (product?.costCents == null) continue;
    costedRevenueCents += lineRevenue;
    grossProfitCents += lineRevenue - product.costCents * (g._sum.quantity ?? 0);
  }
  const costCoveragePercent = itemRevenueCents > 0 ? Math.round((costedRevenueCents / itemRevenueCents) * 100) : 0;
  const grossMarginPercent = costedRevenueCents > 0 ? Math.round((grossProfitCents / costedRevenueCents) * 100) : 0;

  const stats = [
    {
      label: "Ciro",
      value: formatPrice(revenueCents),
      icon: Wallet,
      trend: percentTrend(revenueCents, prevRevenueCents),
      sparkline: dailyData.map((d) => d.revenueCents)
    },
    {
      label: "Sipariş",
      value: orderCount,
      icon: ShoppingCart,
      trend: percentTrend(orderCount, prevOrderCount),
      sparkline: dailyData.map((d) => d.orders)
    },
    {
      label: "Ortalama Sepet",
      value: formatPrice(avgBasketCents),
      icon: Receipt,
      trend: percentTrend(avgBasketCents, prevAvgBasketCents),
      sparkline: undefined
    },
    {
      label: "Satılan Adet",
      value: unitsSold,
      icon: Package,
      trend: percentTrend(unitsSold, prevUnitsSold),
      sparkline: undefined
    }
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-admin-text">Raporlar</h1>
          <p className="mt-1 text-sm text-admin-text-muted">
            {formatDate(startKey, { day: "numeric", month: "long", year: "numeric" })} –{" "}
            {formatDate(endKey, { day: "numeric", month: "long", year: "numeric" })} · {days} gün
          </p>
        </div>
        <RaporlarFilters />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <StatCard key={s.label} icon={s.icon} label={s.label} value={s.value} trend={s.trend} sparkline={s.sparkline} />
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card
          title="Günlük Ciro"
          className="lg:col-span-2"
          action={
            <span className="flex items-center gap-3 text-xs text-admin-text-muted">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-admin-accent" /> Bu dönem
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 border-t border-dashed border-zinc-400" /> Önceki dönem
              </span>
            </span>
          }
        >
          {revenueCents === 0 && prevRevenueCents === 0 ? (
            <p className="text-sm text-admin-text-muted">Bu dönemde ciro yok.</p>
          ) : (
            <RevenueChart data={dailyData} />
          )}
        </Card>

        <Card title="Ciro Dökümü">
          <SummaryRow label="Ürün satışı" value={formatPrice(subtotalCents)} />
          <SummaryRow label="İndirimler" note="Kupon, paket ve puan" value={`−${formatPrice(discountCents)}`} />
          <SummaryRow label="Kargo ücreti" value={`+${formatPrice(shippingCents)}`} />
          <SummaryRow label="Ciro" value={formatPrice(revenueCents)} strong />
          <div className="mt-3 border-t border-admin-border pt-1">
            {lineCampaignCents > 0 && (
              <SummaryRow
                label="Kampanya indirimi"
                note="Kalp Topla / Efsane Cuma, ürün fiyatına dahil"
                value={formatPrice(lineCampaignCents)}
                muted
              />
            )}
            <SummaryRow
              label="İptal / İade"
              note={`${cancelled._count} sipariş, ciroya dahil değil`}
              value={formatPrice(cancelled._sum.totalCents ?? 0)}
              muted
            />
            <SummaryRow
              label="Tahmini brüt kâr"
              note={
                costedRevenueCents > 0
                  ? `%${grossMarginPercent} marj · ürün cirosunun %${costCoveragePercent}'i maliyetli`
                  : "Satılan ürünlerde maliyet girilmemiş"
              }
              value={costedRevenueCents > 0 ? formatPrice(grossProfitCents) : "—"}
              muted
            />
          </div>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="En Çok Satan Ürünler">
          <TopProductsTable products={topProducts} />
          {missingCostCount > 0 && (
            <p className="mt-3 text-xs text-admin-text-muted">
              {missingCostCount} üründe maliyet girilmemiş, kâr marjı hesaplamasına dahil edilmedi.
            </p>
          )}
        </Card>

        <Card title="Ciro Dağılımı">
          {topProducts.length === 0 ? (
            <p className="text-sm text-admin-text-muted">Bu dönemde grafiklenecek satış yok.</p>
          ) : (
            <TopProductsChart data={topRevenueProducts} />
          )}
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Kategori Kırılımı">
          <BreakdownTable rows={categoryRows} />
        </Card>

        <Card title="Marka Kırılımı">
          <BreakdownTable rows={brandRows} />
        </Card>
      </div>
    </div>
  );
}
