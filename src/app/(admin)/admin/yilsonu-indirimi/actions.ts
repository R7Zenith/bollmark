"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit-log";
import { getYilsonuSettings, yilsonuWritesAllowed } from "@/lib/yilsonu-server";
import { formatDateTime } from "@/lib/format";

const PAGE = "/admin/yilsonu-indirimi";

// datetime-local degeri Istanbul saati olarak okunur (Turkiye kalici UTC+3);
// bitis dakikanin sonuna kadar gecerli (23:59 -> 23:59:59).
function istanbulEndInput(value: FormDataEntryValue | null): Date | null {
  const raw = String(value ?? "");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) return null;
  const date = new Date(`${raw}:59+03:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

// Vitrin (layout ISR), kosullar sayfasi ve iki akis hemen tazelenir.
function revalidateStorefront() {
  revalidatePath("/", "layout");
  revalidatePath("/yilsonu-indirimi");
  revalidatePath("/feed/meta.xml");
  revalidatePath("/feed/google.xml");
}

async function guard() {
  const session = await requireAdmin();
  // Yerel ve canli ayni DB: localhost'tan basilan dugme canli siteyi degistirirdi.
  if (!yilsonuWritesAllowed(process.env)) redirect(`${PAGE}?hata=yerel`);
  return { email: session.user?.email ?? "", role: session.user?.role ?? "ADMIN" };
}

const durum = (active: boolean) => (active ? "Aktif" : "Kapalı");

export async function activateYilsonu() {
  const actor = await guard();
  const before = await getYilsonuSettings();
  const now = new Date();
  if (before.endsAt <= now) redirect(`${PAGE}?hata=bitis-gecmis`);
  await prisma.yilsonuSettings.upsert({
    where: { id: "singleton" },
    create: { id: "singleton", active: true, startedAt: now, endsAt: before.endsAt, updatedByEmail: actor.email },
    update: { active: true, startedAt: now, updatedByEmail: actor.email }
  });
  await logAudit({
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "YILSONU_AKTIF_EDILDI",
    targetType: "YilsonuSettings",
    targetId: "singleton",
    detail:
      `${durum(before.active)} → Aktif; başlangıç ${before.startedAt ? formatDateTime(before.startedAt) : "yok"} → ${formatDateTime(now)}; ` +
      `bitiş ${formatDateTime(before.endsAt)}`
  });
  revalidateStorefront();
  redirect(`${PAGE}?basarili=aktif`);
}

export async function stopYilsonu() {
  const actor = await guard();
  const before = await getYilsonuSettings();
  await prisma.yilsonuSettings.upsert({
    where: { id: "singleton" },
    create: { id: "singleton", active: false, endsAt: before.endsAt, updatedByEmail: actor.email },
    update: { active: false, updatedByEmail: actor.email }
  });
  await logAudit({
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "YILSONU_DURDURULDU",
    targetType: "YilsonuSettings",
    targetId: "singleton",
    detail: `${durum(before.active)} → Kapalı; durdurma ${formatDateTime(new Date())}`
  });
  revalidateStorefront();
  redirect(`${PAGE}?basarili=durduruldu`);
}

export async function saveYilsonuEnd(formData: FormData) {
  const actor = await guard();
  const endsAt = istanbulEndInput(formData.get("endsAt"));
  if (!endsAt) redirect(`${PAGE}?hata=bitis`);
  if (endsAt <= new Date()) redirect(`${PAGE}?hata=bitis-gecmis`);
  const before = await getYilsonuSettings();
  await prisma.yilsonuSettings.upsert({
    where: { id: "singleton" },
    create: { id: "singleton", active: false, endsAt, updatedByEmail: actor.email },
    update: { endsAt, updatedByEmail: actor.email }
  });
  await logAudit({
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "YILSONU_BITIS_DEGISTI",
    targetType: "YilsonuSettings",
    targetId: "singleton",
    detail: `Bitiş ${formatDateTime(before.endsAt)} → ${formatDateTime(endsAt)} (kampanya ${durum(before.active)})`
  });
  revalidateStorefront();
  redirect(`${PAGE}?basarili=bitis`);
}
