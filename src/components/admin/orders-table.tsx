"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ExternalLink, ImageOff, Truck } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { OrderStageBadge } from "@/components/admin/order-stage-badge";
import type { BulkAction } from "@/components/admin/bulk-action-bar";
import { useToast } from "@/components/admin/toast";
import { formatDate, formatPrice, formatTime } from "@/lib/format";
import { UNPAID_STAGES, type OrderStage } from "@/lib/order-stage";

export interface OrderItemLine {
  id: string;
  name: string;
  image: string | null;
  sku: string | null;
  color: string;
  size: string;
  quantity: number;
  unitPriceCents: number;
}

export interface OrderShipmentLine {
  /** Logo icin taninan firma; null ise carrierName yazi olarak gosterilir */
  carrier: "YURTICI" | "HEPSIJET" | null;
  carrierName: string;
  trackingCode: string | null;
  trackingUrl: string | null;
}

const carrierLogo = {
  YURTICI: { src: "/shipping/yurtici-kargo.svg", alt: "Yurtiçi Kargo", className: "h-4" },
  HEPSIJET: { src: "/shipping/hepsijet.png", alt: "HepsiJET", className: "h-3.5" }
} as const;

// Kutu rengi asamaya gore: yoldaki kargo mavi, teslim edilen yesil, digerleri notr.
const shipmentTone: Partial<Record<OrderStage, { box: string; icon: string }>> = {
  KARGODA: { box: "border-indigo-200 bg-indigo-50/60", icon: "bg-indigo-100 text-indigo-600" },
  TESLIM: { box: "border-emerald-200 bg-emerald-50/60", icon: "bg-emerald-100 text-emerald-600" }
};
const neutralShipmentTone = { box: "border-admin-border bg-admin-surface", icon: "bg-admin-bg text-admin-text-muted" };

function ShipmentTracking({ shipment, stage }: { shipment: OrderShipmentLine; stage: OrderStage }) {
  const logo = shipment.carrier ? carrierLogo[shipment.carrier] : null;
  const tone = shipmentTone[stage] ?? neutralShipmentTone;
  return (
    <div className={`inline-flex items-center gap-2.5 rounded-md border px-2.5 py-2 ${tone.box}`}>
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${tone.icon}`}>
        <Truck size={16} strokeWidth={1.75} />
      </span>
      <div className="flex flex-col items-start">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- kucuk statik logo
        <img src={logo.src} alt={logo.alt} className={`${logo.className} w-auto`} />
      ) : (
        <p className="text-xs font-semibold text-admin-text">{shipment.carrierName || "Kargo"}</p>
      )}
      {shipment.trackingCode ? (
        shipment.trackingUrl ? (
          <a
            href={shipment.trackingUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Kargo takibini aç"
            className="mt-1.5 inline-flex items-center gap-1 font-mono text-[11px] font-medium text-admin-accent hover:underline"
          >
            {shipment.trackingCode}
            <ExternalLink size={11} className="shrink-0" />
          </a>
        ) : (
          <p className="mt-1.5 font-mono text-[11px] text-admin-text">{shipment.trackingCode}</p>
        )
      ) : (
        <p className="mt-1.5 text-[11px] text-admin-text-muted">Takip no bekleniyor</p>
      )}
      </div>
    </div>
  );
}

export interface OrderRow {
  id: string;
  orderNumber: string;
  customerName: string;
  /** "Ilce / Il" */
  city: string;
  /** Sunucuda getOrderStage ile hesaplanir (saate bagli alt metin hydration'da kaymasin diye) */
  stage: OrderStage;
  stageHint: string;
  shipment: OrderShipmentLine | null;
  items: OrderItemLine[];
  needsAttention: boolean;
  attentionNote: string | null;
  totalCents: number;
  createdAt: string;
}

async function bulkRequest(body: Record<string, unknown>) {
  const res = await fetch("/api/admin/siparisler/bulk", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, error: data?.error as string | undefined };
}

const MAX_ITEM_LINES = 3;

function OrderItemLines({ orderId, items }: { orderId: string; items: OrderItemLine[] }) {
  if (items.length === 0) return <span className="text-xs text-admin-text-muted">-</span>;
  const shown = items.slice(0, MAX_ITEM_LINES);
  const hiddenCount = items.length - shown.length;

  return (
    <div className="w-[360px] space-y-3">
      {shown.map((item) => (
        <div key={item.id} className="flex gap-3">
          <Link href={`/admin/siparisler/${orderId}`} className="relative shrink-0">
            {item.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={item.image}
                alt={item.name}
                loading="lazy"
                className="h-[72px] w-[54px] rounded-md border border-admin-border bg-admin-bg object-cover"
              />
            ) : (
              <span className="flex h-[72px] w-[54px] items-center justify-center rounded-md border border-admin-border bg-admin-bg text-admin-text-muted">
                <ImageOff size={16} />
              </span>
            )}
            {item.quantity > 1 && (
              <span className="absolute -right-1.5 -top-1.5 rounded-full bg-gray-900 px-1.5 text-[10px] font-semibold leading-4 text-white ring-2 ring-admin-surface">
                ×{item.quantity}
              </span>
            )}
          </Link>
          <div className="min-w-0 flex-1 text-xs leading-5">
            <Link
              href={`/admin/siparisler/${orderId}`}
              className="line-clamp-2 whitespace-normal text-[13px] font-medium leading-5 text-admin-text hover:text-admin-accent hover:underline"
            >
              {item.name}
            </Link>
            {item.sku && (
              <p className="text-admin-text-muted">
                Stok kodu: <span className="font-mono text-admin-text">{item.sku}</span>
              </p>
            )}
            {(item.color || item.size) && (
              <p className="text-admin-text-muted">
                {item.color && (
                  <>
                    Renk: <span className="text-admin-text">{item.color}</span>
                  </>
                )}
                {item.color && item.size && <span className="mx-1.5 text-admin-border">|</span>}
                {item.size && (
                  <>
                    Beden: <span className="text-admin-text">{item.size}</span>
                  </>
                )}
              </p>
            )}
            <p className="text-admin-text-muted">
              {item.quantity} adet × <span className="text-admin-text">{formatPrice(item.unitPriceCents)}</span>
            </p>
          </div>
        </div>
      ))}
      {hiddenCount > 0 && (
        <Link
          href={`/admin/siparisler/${orderId}`}
          className="inline-flex items-center rounded-md border border-dashed border-admin-border px-2 py-1 text-xs font-medium text-admin-text-muted hover:border-admin-accent hover:text-admin-accent"
        >
          +{hiddenCount} ürün daha
        </Link>
      )}
    </div>
  );
}

export function OrdersTable({
  orders,
  initialSort,
  canDelete = false
}: {
  orders: OrderRow[];
  initialSort?: { key: string; direction: "asc" | "desc" } | null;
  canDelete?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  function handleSortChange(key: string, direction: "asc" | "desc") {
    const params = new URLSearchParams(searchParams.toString());
    params.set("sort", key);
    params.set("dir", direction);
    router.push(`${pathname}?${params.toString()}`);
  }

  async function handleStatusChange(ids: string[], status: string, clearSelection: () => void) {
    const { ok, error } = await bulkRequest({ ids, action: "SET_STATUS", status });
    if (ok) {
      showToast("Sipariş durumu güncellendi.", "success");
      clearSelection();
      router.refresh();
    } else {
      showToast(error ?? "Bir hata oluştu.", "error");
    }
  }

  async function handleViewedChange(ids: string[], viewed: boolean, clearSelection: () => void) {
    const { ok, error } = await bulkRequest({ ids, action: viewed ? "MARK_VIEWED" : "MARK_UNVIEWED" });
    if (ok) {
      showToast(viewed ? "Seçili siparişler görüldü olarak işaretlendi." : "Seçili siparişler yeni olarak işaretlendi.", "success");
      clearSelection();
      router.refresh();
    } else {
      showToast(error ?? "Bir hata oluştu.", "error");
    }
  }

  async function handleDelete(ids: string[], clearSelection: () => void) {
    if (!window.confirm("Seçili siparişleri silmek istediğinize emin misiniz?")) return;
    const { ok, error } = await bulkRequest({ ids, action: "DELETE" });
    if (ok) {
      showToast("Seçili siparişler silindi.", "success");
      clearSelection();
      router.refresh();
    } else {
      showToast(error ?? "Bir hata oluştu.", "error");
    }
  }

  const columns: DataTableColumn<OrderRow>[] = [
    {
      key: "createdAt",
      header: "Sipariş Bilgileri",
      sortable: true,
      hideable: false,
      render: (row) => {
        const totalQuantity = row.items.reduce((sum, item) => sum + item.quantity, 0);
        return (
          <div className="w-[190px] space-y-1 whitespace-normal">
            <Link
              href={`/admin/siparisler/${row.id}`}
              className={`block font-mono text-[13px] hover:text-admin-accent hover:underline ${
                row.stage === "YENI" ? "font-bold text-emerald-700" : "font-semibold text-admin-text"
              }`}
            >
              #{row.orderNumber}
            </Link>
            <p className="text-xs text-admin-text-muted">
              {formatDate(row.createdAt)} <span className="text-admin-text">{formatTime(row.createdAt)}</span>
            </p>
            <p className="text-xs text-admin-text-muted">
              {row.items.length} kalem · {totalQuantity} adet
            </p>
            {row.needsAttention && (
              <p className="flex items-start gap-1 text-xs font-medium text-red-700">
                <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                {row.attentionNote ?? "Ödemede kontrol edilmesi gereken bir durum var."}
              </p>
            )}
          </div>
        );
      }
    },
    {
      key: "items",
      header: "Ürün Bilgileri",
      hideable: false,
      render: (row) => <OrderItemLines orderId={row.id} items={row.items} />
    },
    {
      key: "customerName",
      header: "Alıcı",
      sortable: true,
      hideable: true,
      render: (row) => (
        <div className="w-[160px] whitespace-normal">
          <p className="font-medium text-admin-text">{row.customerName}</p>
          {row.city && <p className="mt-0.5 text-xs text-admin-text-muted">{row.city}</p>}
        </div>
      )
    },
    {
      key: "stage",
      header: "Durum",
      hideable: false,
      render: (row) => (
        <div className="w-[170px] whitespace-normal">
          <OrderStageBadge stage={row.stage} />
          {row.stageHint && <p className="mt-1.5 text-xs leading-5 text-admin-text-muted">{row.stageHint}</p>}
        </div>
      )
    },
    {
      key: "shipment",
      header: "Kargo",
      hideable: true,
      render: (row) =>
        row.shipment ? <ShipmentTracking shipment={row.shipment} stage={row.stage} /> : <span className="text-xs text-admin-text-muted">—</span>
    },
    {
      key: "total",
      header: "Tutar",
      sortable: true,
      align: "right",
      hideable: false,
      render: (row) => <span className="text-sm font-semibold text-admin-text">{formatPrice(row.totalCents)}</span>
    },
    {
      key: "actions",
      header: "İşlem",
      align: "right",
      hideable: false,
      render: (row) => (
        <Link
          href={`/admin/siparisler/${row.id}`}
          className="inline-flex items-center rounded-md border border-admin-accent px-3 py-1.5 text-xs font-semibold text-admin-accent transition-colors hover:bg-admin-accent hover:text-white"
        >
          Siparişi Aç
        </Link>
      )
    }
  ];

  function bulkActions(selectedIds: string[], clearSelection: () => void): BulkAction[] {
    return [
      {
        label: "Görüldü Olarak İşaretle",
        variant: "secondary",
        onClick: () => handleViewedChange(selectedIds, true, clearSelection)
      },
      {
        label: "Yeni Olarak İşaretle",
        variant: "secondary",
        onClick: () => handleViewedChange(selectedIds, false, clearSelection)
      },
      {
        label: "Ödendi Olarak İşaretle",
        variant: "secondary",
        onClick: () => handleStatusChange(selectedIds, "PAID", clearSelection)
      },
      {
        label: "Hazırlanıyor Olarak İşaretle",
        variant: "secondary",
        onClick: () => handleStatusChange(selectedIds, "PREPARING", clearSelection)
      },
      {
        label: "İptal Et",
        variant: "danger",
        onClick: () => handleStatusChange(selectedIds, "CANCELLED", clearSelection)
      },
      ...(canDelete
        ? [
            {
              label: "Sil",
              variant: "danger" as const,
              onClick: () => handleDelete(selectedIds, clearSelection)
            }
          ]
        : [])
    ];
  }

  return (
    <DataTable
      columns={columns}
      data={orders}
      getRowId={(row) => row.id}
      headerClassName="bg-gray-50 font-semibold text-gray-600"
      getRowClassName={(row) =>
        `[&>td]:py-4 [&>td]:align-top ${
          row.stage === "YENI"
            ? "bg-emerald-50 hover:bg-emerald-50 [&>td:first-child]:shadow-[inset_3px_0_0_0_#059669]"
            : UNPAID_STAGES.includes(row.stage)
              ? "opacity-60"
              : ""
        }`
      }
      selectable
      bulkActions={bulkActions}
      onSortChange={handleSortChange}
      initialSort={initialSort}
      emptyTitle="Sonuç bulunamadı"
      emptyDescription="Arama veya filtre kriterlerine uygun sipariş yok."
      columnVisibilityStorageKey="admin-table-columns:siparisler"
    />
  );
}
