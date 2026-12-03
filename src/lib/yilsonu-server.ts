import { prisma } from "@/lib/prisma";
import { YILSONU_DEFAULT_END, type YilsonuState } from "@/lib/yilsonu";

// Ayar satiri yoksa kapali, bitis 31.12.2026 23:59.
export async function getYilsonuSettings() {
  const row = await prisma.yilsonuSettings.findUnique({ where: { id: "singleton" } });
  return {
    active: row?.active ?? false,
    startedAt: row?.startedAt ?? null,
    endsAt: row?.endsAt ?? YILSONU_DEFAULT_END,
    updatedByEmail: row?.updatedByEmail ?? null,
    updatedAt: row?.updatedAt ?? null
  };
}

// Yerel test modu: YILSONU_TEST_START / YILSONU_TEST_END (ISO) varsa kampanya
// DB'ye hic yazilmadan yalniz bu makinede aktif gorunur. Vercel'de ve production
// derlemede yok sayilir (ortak DB'deki canli duruma dokunmamak icin).
export function yilsonuTestStateFrom(env: Record<string, string | undefined>): YilsonuState | null {
  if (env.VERCEL !== undefined || env.NODE_ENV === "production") return null;
  const start = env.YILSONU_TEST_START ? new Date(env.YILSONU_TEST_START) : null;
  const end = env.YILSONU_TEST_END ? new Date(env.YILSONU_TEST_END) : null;
  if (!start || !end || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  return { active: true, startedAt: start.toISOString(), endsAt: end.toISOString() };
}

// Panel anahtarlari yalniz Vercel'de yazar: yerel ve canli ayni DB'yi kullanir,
// localhost'tan basilan "Aktif Et" canli siteyi acardi.
export function yilsonuWritesAllowed(env: Record<string, string | undefined>): boolean {
  return env.VERCEL !== undefined;
}

export async function getYilsonuState(): Promise<YilsonuState> {
  const test = yilsonuTestStateFrom(process.env);
  if (test) return test;
  const s = await getYilsonuSettings();
  return { active: s.active, startedAt: s.startedAt?.toISOString() ?? null, endsAt: s.endsAt.toISOString() };
}
