import { YILSONU_PERCENT } from "@/lib/yilsonu";

// Yilsonu Indirimi'nin tek gorsel imzasi: sampanya altini, kenari pul delikli
// (kesikli halka), hafif egik yuvarlak "%40" muhru. Kart (sm), urun fotografi
// (lg) ve anasayfa bandi (xl) ayni muhru kullanir. stamp: bantta tek seferlik
// "basilma" hareketi (globals.css .yilsonu-stamp, azaltilmis harekette yok).
export const YILSONU_COLORS = {
  night: "#1B2A4A",
  nightDeep: "#101C36",
  champagne: "#E8C77A",
  gold: "#C9A24A",
  ice: "#F4F6FA"
} as const;

const SIZES = {
  sm: { box: "h-[64px] w-[64px] md:h-[76px] md:w-[76px]", num: "text-[21px] md:text-[25px]", word: "text-[10px] md:text-[11px]", ring: "inset-[4px] border" },
  lg: { box: "h-[88px] w-[88px] md:h-[112px] md:w-[112px]", num: "text-[28px] md:text-[36px]", word: "text-[11px] md:text-[13px]", ring: "inset-[5px] border-[1.5px]" },
  xl: { box: "h-[150px] w-[150px] md:h-[260px] md:w-[260px]", num: "text-[48px] md:text-[84px]", word: "text-[15px] md:text-[24px]", ring: "inset-[8px] border-2 md:inset-[12px]" }
} as const;

export function YilsonuMuhur({ size, stamp = false, className = "" }: { size: keyof typeof SIZES; stamp?: boolean; className?: string }) {
  const s = SIZES[size];
  return (
    <span
      role="img"
      aria-label={`%${YILSONU_PERCENT} indirim`}
      className={`yilsonu-muhur relative inline-flex shrink-0 -rotate-[10deg] flex-col items-center justify-center overflow-hidden rounded-full leading-none ${s.box} ${stamp ? "yilsonu-stamp" : ""} ${className}`}
      style={{ color: YILSONU_COLORS.night }}
    >
      <span aria-hidden className={`absolute rounded-full border-dashed ${s.ring}`} style={{ borderColor: YILSONU_COLORS.night }} />
      {/* Yuzeyden periyodik gecen isik seridi (globals.css .yilsonu-muhur-isik). */}
      <span aria-hidden className="yilsonu-muhur-isik pointer-events-none absolute inset-0" />
      <span aria-hidden className={`font-semibold tracking-[-0.04em] tabular-nums ${s.num}`}>
        %{YILSONU_PERCENT}
      </span>
      <span aria-hidden className={`mt-[0.15em] font-medium ${s.word}`}>
        indirim
      </span>
    </span>
  );
}
