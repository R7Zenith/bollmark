export type BadgeTone =
  | "yellow"
  | "blue"
  | "green"
  | "red"
  | "gray"
  | "gray-muted"
  | "emerald-solid"
  | "amber"
  | "indigo"
  | "purple"
  | "outline"
  | "green-muted"
  | "red-muted";

const toneClasses: Record<BadgeTone, string> = {
  yellow: "bg-yellow-100 text-yellow-800",
  blue: "bg-blue-100 text-blue-800",
  green: "bg-green-100 text-green-800",
  red: "bg-red-100 text-red-800",
  gray: "bg-gray-100 text-gray-700",
  "gray-muted": "bg-gray-50 text-gray-400",
  "emerald-solid": "bg-emerald-600 text-white font-semibold",
  amber: "bg-amber-100 text-amber-800",
  indigo: "bg-indigo-100 text-indigo-800",
  purple: "bg-purple-100 text-purple-800",
  outline: "border border-gray-300 bg-transparent text-gray-600",
  "green-muted": "bg-green-50 text-green-700",
  "red-muted": "bg-red-50 text-red-600"
};

export function Badge({
  tone = "gray",
  icon,
  dot = false,
  children
}: {
  tone?: BadgeTone;
  /** Metnin solunda kucuk ikon (or. lucide <Clock size={12} />) */
  icon?: React.ReactNode;
  /** Metnin solunda kucuk yuvarlak nokta */
  dot?: boolean;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${toneClasses[tone]}`}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
      {icon}
      {children}
    </span>
  );
}
