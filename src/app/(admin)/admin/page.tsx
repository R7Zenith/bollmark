import Link from "next/link";
import { Package, ShoppingCart, Wallet, Users, ChevronRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  addDaysToDateKey,
  formatDateTime,
  formatPrice,
  istanbulDateKey,
  istanbulDayEnd,
  istanbulDayStart,
  monthStartDateKey
} from "@/lib/format";
import { StatCard } from "@/components/admin/stat-card";
import { Card } from "@/components/admin/card";
import { EmptyState } from "@/components/admin/empty-state";
import { OrdersChart, type DailyOrdersPoint } from "@/components/admin/orders-chart";
import { OrderStageBadge } from "@/components/admin/order-stage-badge";
import { REVENUE_STATUSES } from "@/lib/orders";
import { getOrderStage, orderStageWhere, PAID_ORDER_WHERE, type OrderStage } from "@/lib/order-stage";
import { resolvePeriodRange } from "@/lib/order-period";

// Is kartlari Siparisler sayfasinin sekmeleriyle ayni sayiyi gostersin diye ayni
// donemle sayilir (sayfa varsayilani: son 30 gun; yarim kalan karti: son 7 gun).
function stageCountWhere(stage: OrderStage, donem: string | undefined, now: Date) {
  const { current } = resolvePeriodRange(donem, undefined, undefined);
  return {
    AND: [orderStageWhere(stage, now), { deletedAt: null, createdAt: { gte: current.start, lte: current.end } }]
  };
}

function WorkCard({
  href,
  label,
  value,
  note,
  variant = "default"
}: {
  href: string;
  label: string;
  value: number;
  note?: string;
  variant?: "default" | "highlight" | "muted";
}) {
  const highlight = variant === "highlight" && value > 0;
  return (
    <Link
      href={href}
      className={`group rounded-lg border p-5 transition-colors ${
        highlight
          ? "border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500"
          : variant === "muted"
            ? "border-admin-border bg-admin-bg hover:bg-admin-surface"
            : "border-admin-border bg-admin-surface hover:bg-admin-bg"
      }`}
    >
      <div className="flex items-center justify-between">
        <p
          className={`text-xs font-medium uppercase tracking-wide ${highlight ? "text-emerald-700" : "text-admin-text-muted"}`}
        >
          {label}
        </p>
        <ChevronRight size={16} className="text-admin-text-muted transition-transform group-hover:translate-x-0.5" />
      </div>
      <p
        className={`mt-3 text-2xl font-semibold ${
          highlight ? "text-emerald-700" : variant === "muted" ? "text-admin-text-muted" : "text-admin-text"
        }`}
      >
        {value}
      </p>
      {note && <p className="mt-1 text-xs text-admin-text-muted">{note}</p>}
    </Link>
  );
}

function trendFrom(current: number, previous: number, formatValue: (n: number) => string) {
  if (previous === 0) return undefined;
  const diff = current - previous;
  const direction: "up" | "down" = diff >= 0 ? "up" : "down";
  const sign = diff >= 0 ? "+" : "-";
  return { direction, label: `bu ay ${sign}${formatValue(Math.abs(diff))}` };
}

export default async function AdminDashboard() {
  // Ay/gün sınırları Istanbul gününe göre (sunucu UTC'de çalışır).
  const todayKey = istanbulDateKey(new Date());
  const monthStartKey = monthStartDateKey(todayKey);
  const startOfMonth = istanbulDayStart(monthStartKey);
  const dayOfMonth = Number(todayKey.slice(8));
  const prevMonthStartKey = monthStartDateKey(todayKey, -1);
  const prevMonthDays = Number(addDaysToDateKey(monthStartKey, -1).slice(8));
  const endDay = Math.min(dayOfMonth, prevMonthDays);
  const startOfPrevPeriod = istanbulDayStart(prevMonthStartKey);
  const endOfPrevPeriod = istanbulDayEnd(addDaysToDateKey(prevMonthStartKey, endDay - 1));

  const thirtyDaysAgoKey = addDaysToDateKey(todayKey, -29);
  const thirtyDaysAgo = istanbulDayStart(thirtyDaysAgoKey);

  const now = new Date();
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [
    productCount,
    orderCount,
    newCount,
    preparingCount,
    shippingCount,
    halfPaidWeekCount,
    halfPaidDayCount,
    revenue,
    thisMonthOrders,
    thisMonthRevenue,
    prevPeriodOrders,
    prevPeriodRevenue,
    last30DaysOrders,
    recentOrders,
    customerCount,
    recentCustomers
  ] = await Promise.all([
    prisma.product.count(),
    prisma.order.count({ where: { AND: [PAID_ORDER_WHERE, { deletedAt: null }] } }),
    prisma.order.count({ where: stageCountWhere("YENI", undefined, now) }),
    prisma.order.count({ where: stageCountWhere("HAZIRLANACAK", undefined, now) }),
    prisma.order.count({ where: stageCountWhere("KARGODA", undefined, now) }),
    prisma.order.count({ where: stageCountWhere("ODEME_YARIM", "son7gun", now) }),
    prisma.order.count({ where: { AND: [orderStageWhere("ODEME_YARIM", now), { deletedAt: null, createdAt: { gte: dayAgo } }] } }),
    prisma.order.aggregate({
      _sum: { totalCents: true },
      where: { status: { in: REVENUE_STATUSES }, deletedAt: null }
    }),
    prisma.order.count({ where: { AND: [PAID_ORDER_WHERE, { createdAt: { gte: startOfMonth }, deletedAt: null }] } }),
    prisma.order.aggregate({
      _sum: { totalCents: true },
      where: { createdAt: { gte: startOfMonth }, status: { in: REVENUE_STATUSES }, deletedAt: null }
    }),
    prisma.order.count({
      where: { AND: [PAID_ORDER_WHERE, { createdAt: { gte: startOfPrevPeriod, lte: endOfPrevPeriod }, deletedAt: null }] }
    }),
    prisma.order.aggregate({
      _sum: { totalCents: true },
      where: { createdAt: { gte: startOfPrevPeriod, lte: endOfPrevPeriod }, status: { in: REVENUE_STATUSES }, deletedAt: null }
    }),
    prisma.order.findMany({
      where: { AND: [PAID_ORDER_WHERE, { createdAt: { gte: thirtyDaysAgo }, deletedAt: null }] },
      select: { createdAt: true, status: true, totalCents: true }
    }),
    prisma.order.findMany({
      where: { AND: [PAID_ORDER_WHERE, { deletedAt: null }] },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        status: true,
        paymentStatus: true,
        paidAt: true,
        paymentExpiresAt: true,
        totalCents: true,
        viewedAt: true,
        shipment: { select: { status: true } }
      }
    }),
    prisma.customer.count(),
    prisma.customer.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, name: true, createdAt: true }
    })
  ]);

  const orderTrend = trendFrom(thisMonthOrders, prevPeriodOrders, (n) => String(n));
  const revenueTrend = trendFrom(
    thisMonthRevenue._sum.totalCents ?? 0,
    prevPeriodRevenue._sum.totalCents ?? 0,
    (n) => formatPrice(n)
  );

  const chartData: DailyOrdersPoint[] = [];
  const dayIndex = new Map<string, DailyOrdersPoint>();
  for (let i = 0; i < 30; i++) {
    const key = addDaysToDateKey(thirtyDaysAgoKey, i);
    const point: DailyOrdersPoint = { date: key, orders: 0, revenueCents: 0 };
    chartData.push(point);
    dayIndex.set(key, point);
  }
  for (const order of last30DaysOrders) {
    const key = istanbulDateKey(order.createdAt);
    const point = dayIndex.get(key);
    if (!point) continue;
    point.orders += 1;
    if (REVENUE_STATUSES.includes(order.status)) point.revenueCents += order.totalCents;
  }

  const stats = [
    { label: "Ciro", value: formatPrice(revenue._sum.totalCents ?? 0), icon: Wallet, trend: revenueTrend },
    { label: "Bu Ay Sipariş", value: thisMonthOrders, icon: ShoppingCart, trend: orderTrend },
    { label: "Toplam Ürün", value: productCount, icon: Package, trend: undefined }
  ];

  return (
    <div>
      <h1 className="text-2xl font-semibold text-admin-text">Genel Bakış</h1>

      <div className="mt-8 grid grid-cols-2 gap-6 md:grid-cols-4">
        <WorkCard href="/admin/siparisler?sekme=yeni" label="Yeni sipariş" value={newCount} note="Son 30 gün" variant="highlight" />
        <WorkCard href="/admin/siparisler?sekme=hazirlanacak" label="Hazırlanacak" value={preparingCount} note="Son 30 gün" />
        <WorkCard href="/admin/siparisler?sekme=kargoda" label="Kargoda" value={shippingCount} note="Son 30 gün" />
        <WorkCard
          href="/admin/siparisler?sekme=odenmeyen&odeme=yarim&donem=son7gun"
          label="Ödemesi yarım kalan"
          value={halfPaidWeekCount}
          note="Son 7 gün · bilgi amaçlı"
          variant="muted"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
        {stats.map((s) => (
          <StatCard key={s.label} icon={s.icon} label={s.label} value={s.value} trend={s.trend} />
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="Son 30 Gün" className="lg:col-span-2">
          {orderCount === 0 ? (
            <EmptyState title="Henüz sipariş yok" description="Siparişler geldikçe burada günlük grafik görünecek." />
          ) : (
            <OrdersChart data={chartData} />
          )}
        </Card>

        <Card title="Son Siparişler">
          {recentOrders.length === 0 ? (
            <EmptyState title="Henüz sipariş yok" />
          ) : (
            <ul className="divide-y divide-admin-border">
              {recentOrders.map((order) => (
                <li key={order.id} className="py-3 first:pt-0 last:pb-0">
                  <Link href={`/admin/siparisler/${order.id}`} className="flex items-center justify-between gap-3 hover:opacity-80">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-sm font-medium text-admin-text">{order.orderNumber}</p>
                      <p className="truncate text-xs text-admin-text-muted">{order.customerName}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-sm font-medium text-admin-text">{formatPrice(order.totalCents)}</span>
                      <OrderStageBadge stage={getOrderStage(order, now)} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {halfPaidDayCount > 0 && (
            <Link
              href="/admin/siparisler?sekme=odenmeyen&odeme=yarim"
              className="mt-4 flex items-center justify-between border-t border-admin-border pt-3 text-xs text-admin-text-muted hover:text-admin-text"
            >
              Son 24 saatte {halfPaidDayCount} ödeme yarım kaldı
              <ChevronRight size={14} />
            </Link>
          )}
        </Card>
      </div>

      <div className="mt-6">
        <Card title="Müşteriler">
          <div className="flex items-center gap-3">
            <Users size={20} className="text-admin-text-muted" />
            <p className="text-2xl font-semibold text-admin-text">{customerCount}</p>
            <p className="text-sm text-admin-text-muted">kayıtlı müşteri</p>
          </div>
          {recentCustomers.length === 0 ? (
            <p className="mt-4 text-sm text-admin-text-muted">Henüz kayıtlı müşteri yok.</p>
          ) : (
            <>
              <p className="mt-5 text-xs font-medium uppercase tracking-wide text-admin-text-muted">Son kayıt olanlar</p>
              <ul className="mt-2 divide-y divide-admin-border">
                {recentCustomers.map((customer) => (
                  <li key={customer.id} className="py-3 last:pb-0">
                    <Link
                      href={`/admin/musteriler/${customer.id}`}
                      className="flex items-center justify-between gap-3 hover:opacity-80"
                    >
                      <p className="truncate text-sm font-medium text-admin-text">{customer.name}</p>
                      <span className="shrink-0 text-xs text-admin-text-muted">{formatDateTime(customer.createdAt)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
