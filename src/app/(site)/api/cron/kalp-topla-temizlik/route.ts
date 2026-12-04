import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { consentGroupsToPurge } from "@/lib/kalp-topla/consent";
import { expireWaitingCredits } from "@/lib/kalp-topla/bar";
import { EMAIL_LOG_RETENTION_DAYS } from "@/lib/email/log";

// Kalp Topla gunluk temizlik (KALP_TOPLA_PLANI.md 5.9, Y3). Vercel Cron,
// "Authorization: Bearer $CRON_SECRET" ile (bkz. vercel.json).
// - CustomerDevice: 90 gunden eski satirlar silinir (ham ip/konum alanlari da).
// - Order: 2 yildan eski siparislerin clientIp/ipCity/ipRegion/ipCountry'si null'lanir.
// - MarketingConsentLog: onay su an geri cekilmis ve geri cekme 3 yildan
//   eskiyse o musteri+kanalin o tarihe kadarki IP'leri null'lanir.
// - Kullanilmis ya da suresi dolmus dogrulama tokenlari 7 gun sonra silinir.
// - Suresi dolan bekleyen davet bonuslari EXPIRED olur (5.6.1, kampanya kapaliyken de).
// - Giden mail kayitlari (EmailLog) 30 gun sonra silinir (admin > Giden Mailler).
const DAY_MS = 24 * 60 * 60 * 1000;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  }

  const now = new Date();

  const devices = await prisma.customerDevice.deleteMany({
    where: { createdAt: { lt: new Date(now.getTime() - 90 * DAY_MS) } }
  });

  const twoYearsAgo = new Date(now);
  twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);
  const orderIps = await prisma.order.updateMany({
    where: { createdAt: { lt: twoYearsAgo }, OR: [{ clientIp: { not: null } }, { ipCity: { not: null } }, { ipRegion: { not: null } }, { ipCountry: { not: null } }] },
    data: { clientIp: null, ipCity: null, ipRegion: null, ipCountry: null }
  });

  // Her musteri+kanal icin en son kayit.
  const latest = await prisma.marketingConsentLog.findMany({
    distinct: ["customerId", "channel"],
    orderBy: [{ customerId: "asc" }, { channel: "asc" }, { createdAt: "desc" }],
    select: { customerId: true, channel: true, granted: true, createdAt: true }
  });
  let purgedIps = 0;
  for (const group of consentGroupsToPurge(latest, now)) {
    const res = await prisma.marketingConsentLog.updateMany({
      where: { customerId: group.customerId, channel: group.channel, createdAt: { lte: group.createdAt }, ip: { not: null } },
      data: { ip: null, ipPurgedAt: now }
    });
    purgedIps += res.count;
  }

  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
  const tokens = await prisma.emailVerificationToken.deleteMany({
    where: { OR: [{ usedAt: { lt: weekAgo } }, { expiresAt: { lt: weekAgo } }] }
  });
  // Sifre sifirlama (SIFRE_SIFIRLAMA_PLANI.md): 1 saatlik token'lar ve 15 dakikalik sayac satirlari.
  const resetTokens = await prisma.passwordResetToken.deleteMany({ where: { expiresAt: { lt: weekAgo } } });
  const resetRequests = await prisma.passwordResetRequest.deleteMany({ where: { createdAt: { lt: weekAgo } } });

  const emailLogs = await prisma.emailLog.deleteMany({
    where: { createdAt: { lt: new Date(now.getTime() - EMAIL_LOG_RETENTION_DAYS * DAY_MS) } }
  });

  return NextResponse.json({
    ok: true,
    deletedEmailLogs: emailLogs.count,
    deletedDevices: devices.count,
    purgedOrderIps: orderIps.count,
    purgedIps,
    deletedTokens: tokens.count,
    deletedResetTokens: resetTokens.count,
    deletedResetRequests: resetRequests.count,
    expiredBonuses: await expireWaitingCredits(now)
  });
}
