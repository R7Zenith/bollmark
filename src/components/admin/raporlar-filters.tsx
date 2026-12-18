"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

const dayOptions = [
  { value: "7", label: "Son 7 gün" },
  { value: "30", label: "Son 30 gün" },
  { value: "90", label: "Son 90 gün" },
  { value: "ozel", label: "Özel aralık" }
];

const selectClass =
  "rounded-md border border-admin-border bg-admin-surface px-3 py-2 text-sm text-admin-text focus:border-admin-accent focus:outline-none focus:ring-1 focus:ring-admin-accent";

export function RaporlarFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = searchParams.get("gun") ?? "30";

  function push(params: URLSearchParams) {
    router.push(params.toString() ? `${pathname}?${params.toString()}` : pathname);
  }

  function updateGun(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "30") params.delete("gun");
    else params.set("gun", value);
    if (value !== "ozel") {
      params.delete("baslangic");
      params.delete("bitis");
    }
    push(params);
  }

  function updateDate(key: "baslangic" | "bitis", value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    push(params);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {current === "ozel" && (
        <>
          <input
            type="date"
            aria-label="Başlangıç tarihi"
            defaultValue={searchParams.get("baslangic") ?? ""}
            max={searchParams.get("bitis") ?? undefined}
            onChange={(e) => updateDate("baslangic", e.target.value)}
            className={selectClass}
          />
          <span className="text-sm text-admin-text-muted">-</span>
          <input
            type="date"
            aria-label="Bitiş tarihi"
            defaultValue={searchParams.get("bitis") ?? ""}
            min={searchParams.get("baslangic") ?? undefined}
            onChange={(e) => updateDate("bitis", e.target.value)}
            className={selectClass}
          />
        </>
      )}
      <select value={current} onChange={(e) => updateGun(e.target.value)} className={selectClass}>
        {dayOptions.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
