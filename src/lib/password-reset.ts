import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { sendMail } from "@/lib/mail";
import { logAudit } from "@/lib/audit-log";
import { emailSiteUrl } from "@/lib/email/layout";
import { getSiteUrl } from "@/lib/site-url";
import { passwordChangedEmail, passwordResetEmail } from "@/lib/email/password-reset-emails";
import { RESET_PATH } from "@/lib/password-reset-cookie";

// Musteri sifre sifirlama (docs/planlar/SIFRE_SIFIRLAMA_PLANI.md). 32 bayt token,
// DB'de yalniz SHA-256 ozeti, 1 saat gecerli, tek kullanimlik.
export const RESET_TOKEN_MINUTES = 60;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_PER_EMAIL = 3;
const RATE_MAX_PER_IP = 10;

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const salted = (value: string) => sha256(`${process.env.NEXTAUTH_SECRET ?? ""}:${value}`);

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

// Hiz siniri: sayac kayitli/kayitsiz her e-posta icin ayni calisir (bilgi sizdirmaz).
// Sinirda degilse istek sayaca yazilir.
export async function recordResetRequest(email: string, ip: string | null): Promise<"ok" | "limited"> {
  const emailHash = salted(email);
  const ipHash = salted(ip ?? "bilinmiyor");
  const since = new Date(Date.now() - RATE_WINDOW_MS);
  const [byEmail, byIp] = await Promise.all([
    prisma.passwordResetRequest.count({ where: { emailHash, createdAt: { gte: since } } }),
    prisma.passwordResetRequest.count({ where: { ipHash, createdAt: { gte: since } } })
  ]);
  if (byEmail >= RATE_MAX_PER_EMAIL || byIp >= RATE_MAX_PER_IP) return "limited";
  await prisma.passwordResetRequest.create({ data: { emailHash, ipHash } });
  return "ok";
}

// Hesap yoksa hicbir sey yapmaz. Yanit gonderildikten sonra (after) calisir.
export async function sendPasswordReset(email: string): Promise<void> {
  const customer = await prisma.customer.findUnique({ where: { email }, select: { id: true, email: true, name: true } });
  if (!customer) return;

  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await prisma.$transaction([
    // Yeni istek: ayni uyenin kullanilmamis eski linkleri kapanir.
    prisma.passwordResetToken.updateMany({ where: { customerId: customer.id, usedAt: null }, data: { usedAt: now } }),
    prisma.passwordResetToken.create({
      data: { customerId: customer.id, tokenHash: sha256(token), expiresAt: new Date(now.getTime() + RESET_TOKEN_MINUTES * 60 * 1000) }
    })
  ]);

  const siteUrl = emailSiteUrl();
  const resetUrl = `${siteUrl}${RESET_PATH}?token=${token}`;
  if (process.env.NODE_ENV === "development") {
    // Yalniz yerel gelistirme: test icin link terminalde. Production'da asla yazilmaz.
    console.log(`[sifre-sifirlama] ${customer.email} -> ${getSiteUrl()}${RESET_PATH}?token=${token}`);
  }
  const mail = passwordResetEmail({ siteUrl, firstName: firstName(customer.name), resetUrl, tokenMinutes: RESET_TOKEN_MINUTES });
  await sendMail({ to: customer.email, ...mail, log: { kind: "PASSWORD_RESET" } });
  await logAudit({
    actorEmail: customer.email,
    actorRole: "CUSTOMER",
    action: "CUSTOMER_PASSWORD_RESET_REQUESTED",
    targetType: "Customer",
    targetId: customer.id
  });
}

async function findUsableToken(token: string) {
  if (!token) return null;
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!row || row.usedAt || row.expiresAt <= new Date()) return null;
  return row;
}

export async function isResetTokenValid(token: string): Promise<boolean> {
  return (await findUsableToken(token)) !== null;
}

// Basariliysa sifre guncellenir, passwordChangedAt ile tum oturumlar kapanir
// (customer-auth.ts), uyeye bilgi e-postasi gider.
export async function resetPassword(token: string, newPassword: string): Promise<"ok" | "invalid"> {
  const row = await findUsableToken(token);
  if (!row) return "invalid";

  const passwordHash = await bcrypt.hash(newPassword, 10);
  const now = new Date();
  const customer = await prisma.$transaction(async (tx) => {
    // Kosullu guncelleme: ayni token'la es zamanli iki istekten yalniz biri kullanir.
    const claim = await tx.passwordResetToken.updateMany({
      where: { id: row.id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now }
    });
    if (claim.count === 0) return null;
    await tx.passwordResetToken.updateMany({ where: { customerId: row.customerId, usedAt: null }, data: { usedAt: now } });
    return tx.customer.update({
      where: { id: row.customerId },
      data: { passwordHash, passwordChangedAt: now },
      select: { id: true, email: true, name: true }
    });
  });
  if (!customer) return "invalid";

  await notifyPasswordChanged(customer, "CUSTOMER_PASSWORD_RESET");
  return "ok";
}

// Hesap Bilgilerim > Sifre degistir: mevcut sifre dogruysa yeni sifre yazilir.
// passwordChangedAt degistigi icin tum oturumlar (bu cihaz dahil) kapanir; form
// bu cihazda yeni sifreyle yeniden giris yapar. Bekleyen sifirlama linkleri kapanir.
export async function changePassword(
  customerId: string,
  currentPassword: string,
  newPassword: string
): Promise<"ok" | "wrong-current" | "same"> {
  const existing = await prisma.customer.findUnique({ where: { id: customerId }, select: { passwordHash: true } });
  if (!existing || !(await bcrypt.compare(currentPassword, existing.passwordHash))) return "wrong-current";
  if (currentPassword === newPassword) return "same";

  const passwordHash = await bcrypt.hash(newPassword, 10);
  const now = new Date();
  const [, customer] = await prisma.$transaction([
    prisma.passwordResetToken.updateMany({ where: { customerId, usedAt: null }, data: { usedAt: now } }),
    prisma.customer.update({ where: { id: customerId }, data: { passwordHash, passwordChangedAt: now }, select: { id: true, email: true, name: true } })
  ]);
  await notifyPasswordChanged(customer, "CUSTOMER_PASSWORD_CHANGED");
  return "ok";
}

async function notifyPasswordChanged(customer: { id: string; email: string; name: string }, action: string) {
  await logAudit({ actorEmail: customer.email, actorRole: "CUSTOMER", action, targetType: "Customer", targetId: customer.id });
  const mail = passwordChangedEmail({ siteUrl: emailSiteUrl(), firstName: firstName(customer.name) });
  await sendMail({ to: customer.email, ...mail, log: { kind: "PASSWORD_CHANGED" } });
}
