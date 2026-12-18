"use client";

import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { formatDate, formatPrice } from "@/lib/format";

export interface DailyRevenuePoint {
  date: string;
  revenueCents: number;
  orders: number;
  /** Önceki dönemin aynı sıradaki günü (karşılaştırma çizgisi). */
  prevRevenueCents: number;
}

function CustomTooltip({ active, payload }: { active?: boolean; payload?: { payload: DailyRevenuePoint }[] }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-md border border-admin-border bg-admin-surface px-3 py-2 text-xs shadow-sm">
      <p className="font-medium text-admin-text">{formatDate(point.date, { day: "numeric", month: "long" })}</p>
      <p className="mt-1 text-admin-text">Ciro: {formatPrice(point.revenueCents)}</p>
      <p className="text-admin-text-muted">Sipariş: {point.orders}</p>
      <p className="text-admin-text-muted">Önceki dönem: {formatPrice(point.prevRevenueCents)}</p>
    </div>
  );
}

export function RevenueChart({ data }: { data: DailyRevenuePoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <ComposedChart data={data} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e3e3e5" vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={(value: string) => formatDate(value, { day: "numeric", month: "short" })}
          tick={{ fontSize: 11, fill: "#6b6b6f" }}
          axisLine={{ stroke: "#e3e3e5" }}
          tickLine={false}
          interval="preserveStartEnd"
          minTickGap={20}
        />
        <YAxis
          tickFormatter={(v: number) => formatPrice(v)}
          tick={{ fontSize: 11, fill: "#6b6b6f" }}
          axisLine={false}
          tickLine={false}
          width={80}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: "#f4f4f5" }} />
        <Bar dataKey="revenueCents" fill="#4f46e5" radius={[3, 3, 0, 0]} maxBarSize={28} />
        <Line
          type="monotone"
          dataKey="prevRevenueCents"
          stroke="#a1a1aa"
          strokeWidth={1.5}
          strokeDasharray="4 4"
          dot={false}
          activeDot={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
