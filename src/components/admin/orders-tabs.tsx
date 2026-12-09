"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { orderTabs, resolveTab, resolveUnpaidSubFilter, type OrderTabKey, type UnpaidSubFilter } from "@/lib/order-query";

const unpaidSubFilters: { value: UnpaidSubFilter | undefined; label: string }[] = [
  { value: undefined, label: "Hepsi" },
  { value: "bekleyen", label: "Bekleyen" },
  { value: "yarim", label: "Yarım kalan" }
];

export function OrdersTabs({
  counts,
  unpaidCounts
}: {
  counts: Record<OrderTabKey, number>;
  unpaidCounts: Record<UnpaidSubFilter, number>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const active = resolveTab(searchParams.get("sekme") ?? undefined);
  const activeSub = resolveUnpaidSubFilter(searchParams.get("odeme") ?? undefined);

  function navigate(params: URLSearchParams) {
    params.delete("sayfa");
    router.push(params.toString() ? `${pathname}?${params.toString()}` : pathname);
  }

  function handleClick(value: OrderTabKey) {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "tumu") params.delete("sekme");
    else params.set("sekme", value);
    params.delete("odeme");
    navigate(params);
  }

  function handleSubClick(value: UnpaidSubFilter | undefined) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set("odeme", value);
    else params.delete("odeme");
    navigate(params);
  }

  return (
    // max-w-full: flex-wrap satirinda icerik kadar genislemesin, mobilde sekmeler kendi icinde kaysin.
    <div className="max-w-full space-y-2">
      <div className="flex items-center gap-1 overflow-x-auto border-b border-admin-border">
        {orderTabs.map((tab) => {
          const isActive = active === tab.value;
          const count = counts[tab.value] ?? 0;
          const highlightNew = tab.value === "yeni" && count > 0;
          return (
            <button
              type="button"
              key={tab.value}
              onClick={() => handleClick(tab.value)}
              className={`flex flex-shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? "border-admin-accent text-admin-text"
                  : "border-transparent text-admin-text-muted hover:text-admin-text"
              }`}
            >
              {tab.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-xs ${
                  highlightNew
                    ? "bg-emerald-600 font-semibold text-white"
                    : isActive
                      ? "bg-admin-accent/10 text-admin-accent"
                      : "bg-admin-bg text-admin-text-muted"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
      {active === "odenmeyen" && (
        <div className="flex items-center gap-1">
          {unpaidSubFilters.map((sub) => {
            const isActive = activeSub === sub.value;
            const count = sub.value ? unpaidCounts[sub.value] : counts.odenmeyen;
            return (
              <button
                type="button"
                key={sub.label}
                onClick={() => handleSubClick(sub.value)}
                className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                  isActive
                    ? "border-admin-accent bg-admin-accent/10 text-admin-accent"
                    : "border-admin-border bg-admin-surface text-admin-text-muted hover:text-admin-text"
                }`}
              >
                {sub.label} ({count})
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
