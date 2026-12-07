import { Clock } from "lucide-react";
import { Badge } from "@/components/admin/badge";
import { orderStageLabel, orderStageTone, type OrderStage } from "@/lib/order-stage";

export function OrderStageBadge({ stage }: { stage: OrderStage }) {
  return (
    <Badge
      tone={orderStageTone[stage]}
      dot={stage === "YENI"}
      icon={stage === "ODEME_BEKLIYOR" ? <Clock size={12} aria-hidden="true" /> : undefined}
    >
      {orderStageLabel[stage]}
    </Badge>
  );
}

const legendStages: OrderStage[] = ["YENI", "HAZIRLANACAK", "KARGODA", "TESLIM", "ODEME_BEKLIYOR", "ODEME_YARIM"];

export function OrderStageLegend() {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-admin-text-muted">
      <span>Renkler:</span>
      {legendStages.map((stage) => (
        <OrderStageBadge key={stage} stage={stage} />
      ))}
    </div>
  );
}
