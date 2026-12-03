import Link from "next/link";
import { requireAdmin } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
import {
  getYilsonuSettings,
  getYilsonuState,
  yilsonuTestStateFrom,
  yilsonuWritesAllowed,
} from "@/lib/yilsonu-server";
import {
  YILSONU_LABEL,
  YILSONU_NAME,
  YILSONU_PATH,
  YILSONU_PERCENT,
  yilsonuStatusAt,
} from "@/lib/yilsonu";
import { formatDateTime, formatExactPrice } from "@/lib/format";
import { Card } from "@/components/admin/card";
import { OnayPenceresiDugmesi } from "@/components/admin/onay-penceresi-dugmesi";
import { YilsonuAdminTemaDugmesi } from "@/components/admin/yilsonu-admin-tema";
import { activateYilsonu, saveYilsonuEnd, stopYilsonu } from "./actions";

const inputClass =
  "mt-1 w-full rounded-md border border-admin-border px-4 py-2.5 text-sm focus:border-admin-accent focus:outline-none focus:ring-1 focus:ring-admin-accent";
const labelClass =
  "text-xs font-medium uppercase tracking-wide text-admin-text-muted";
const buttonClass =
  "rounded-md bg-admin-accent px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700";
const bigGreen =
  "rounded-md bg-green-600 px-8 py-4 text-base font-semibold text-white hover:bg-green-700";
const bigRed =
  "rounded-md bg-red-600 px-6 py-3 text-sm font-semibold text-white hover:bg-red-700";

// datetime-local icin Istanbul saati (YYYY-MM-DDTHH:mm).
const toInput = (date: Date) =>
  new Date(date.getTime() + 3 * 60 * 60 * 1000).toISOString().slice(0, 16);

const MESSAGES: Record<string, string> = {
  aktif: "Kampanya başladı. Site en geç 1 dakika içinde güncellenir.",
  durduruldu:
    "Kampanya durduruldu. İndirim kalktı, Kalp Topla kaldığı yerden devam ediyor.",
  bitis: "Bitiş tarihi kaydedildi.",
};
const ERRORS: Record<string, string> = {
  yerel:
    "Localhost'tan kampanya değiştirilemez: yerel ve canlı aynı veritabanını kullanıyor. Bu düğmeler yalnız bollmark.com/admin'de çalışır.",
  bitis: "Bitiş tarihi geçersiz.",
  "bitis-gecmis": "Bitiş tarihi geçmişte olamaz.",
};

function remaining(ms: number): string {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  return [d ? `${d} gün` : "", h ? `${h} saat` : "", `${m} dakika`]
    .filter(Boolean)
    .join(" ");
}

async function campaignResults() {
  const where = {
    deletedAt: null,
    paymentStatus: { in: ["PAID", "PARTIALLY_REFUNDED"] },
    items: { some: { campaignLabel: YILSONU_LABEL } },
  };
  const agg = await prisma.order.aggregate({
    where,
    _count: true,
    _sum: { totalCents: true, campaignDiscountCents: true },
  });
  const count = agg._count;
  const revenue = agg._sum.totalCents ?? 0;
  return {
    count,
    revenue,
    discount: agg._sum.campaignDiscountCents ?? 0,
    average: count ? Math.round(revenue / count) : 0,
  };
}

export default async function YilsonuIndirimiAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ basarili?: string; hata?: string }>;
}) {
  await requireAdmin();
  const { basarili, hata } = await searchParams;
  const [settings, state, results] = await Promise.all([
    getYilsonuSettings(),
    getYilsonuState(),
    campaignResults(),
  ]);
  const test = yilsonuTestStateFrom(process.env);
  const writable = yilsonuWritesAllowed(process.env);
  const now = new Date();
  const status = yilsonuStatusAt(state, now);
  const endsAt = new Date(state.endsAt);
  const endText = formatDateTime(endsAt, {
    dateStyle: "long",
    timeStyle: "short",
  });
  // Daha once baslatilip durdurulmus: yeniden baslatma yeni bir indirim donemidir.
  const restart = !settings.active && settings.startedAt !== null;
  const restartWarning = restart
    ? "Yeniden başlatma yeni bir indirim dönemi sayılır; indirimden önceki fiyat yine son 10 günün en düşük fiyatı olmalı."
    : null;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold">{YILSONU_NAME}</h1>
          <YilsonuAdminTemaDugmesi />
        </div>
        <p className="mt-1 text-sm text-admin-text-muted">
          Tüm ürünlerde net %{YILSONU_PERCENT}, yalnız sitede. Kampanya
          kendiliğinden başlamaz; yalnız &quot;Aktif Et&quot; ile başlar, bitiş
          anında kendiliğinden kapanır.{" "}
          <Link href={YILSONU_PATH} className="underline" target="_blank">
            Koşullar sayfası
          </Link>
        </p>
      </div>

      {basarili && MESSAGES[basarili] && (
        <p className="rounded-md bg-green-50 px-4 py-3 text-sm text-green-800">
          {MESSAGES[basarili]}
        </p>
      )}
      {hata && ERRORS[hata] && (
        <p className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {ERRORS[hata]}
        </p>
      )}
      {test && (
        <p className="rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Yerel test modu açık (YILSONU_TEST_START/END): kampanya yalnız bu
          makinede {formatDateTime(test.startedAt!)} –{" "}
          {formatDateTime(test.endsAt)} arasında aktif görünür. Veritabanına bir
          şey yazılmadı; Vercel&apos;de bu değişken yok sayılır.
        </p>
      )}
      {!writable && !test && (
        <p className="rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Localhost: düğmeler veritabanına yazmaz (yerel ve canlı aynı
          veritabanı). Kampanyayı bollmark.com/admin&apos;den yönetin.
        </p>
      )}

      <Card title="Durum">
        <div className="space-y-3">
          <p className="text-sm">
            <span
              className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${
                status === "AKTIF"
                  ? "bg-green-100 text-green-800"
                  : status === "SURESI_DOLDU"
                    ? "bg-gray-200 text-gray-700"
                    : "bg-red-50 text-red-700"
              }`}
            >
              {status === "AKTIF"
                ? "Aktif"
                : status === "SURESI_DOLDU"
                  ? "Süresi doldu"
                  : "Kapalı"}
            </span>
          </p>
          <ul className="space-y-1 text-sm">
            {status !== "KAPALI" && state.startedAt && (
              <li>
                Başlangıç:{" "}
                <strong>
                  {formatDateTime(state.startedAt, {
                    dateStyle: "long",
                    timeStyle: "short",
                  })}
                </strong>
              </li>
            )}
            <li>
              Bitiş: <strong>{endText}</strong>
            </li>
            {status === "AKTIF" && (
              <li>
                Bitişe kalan:{" "}
                <strong>{remaining(endsAt.getTime() - now.getTime())}</strong>
              </li>
            )}
            <li>
              Oran: <strong>net %{YILSONU_PERCENT}</strong> (sabit)
            </li>
            {settings.updatedAt && (
              <li className="text-admin-text-muted">
                Son değişiklik: {formatDateTime(settings.updatedAt)}{" "}
                {settings.updatedByEmail ? `(${settings.updatedByEmail})` : ""}
              </li>
            )}
          </ul>
          <div className="pt-2">
            {status === "AKTIF" ? (
              <OnayPenceresiDugmesi
                action={stopYilsonu}
                label="Kampanyayı Durdur"
                className={bigRed}
                title="Kampanyayı durdur"
                message="İndirim hemen kalkacak; Kalp Topla kaldığı yerden devam edecek. Onaylıyor musun?"
                confirmLabel="Durdur"
                confirmClassName={bigRed}
              />
            ) : (
              <OnayPenceresiDugmesi
                action={activateYilsonu}
                label="Aktif Et"
                className={bigGreen}
                title={`${YILSONU_NAME}: Aktif Et`}
                message={`Tüm ürünlerde net %${YILSONU_PERCENT} indirim şimdi başlayacak ve ${endText}'da bitecek. Kalp Topla bu sürede ara verecek. Onaylıyor musun?`}
                warning={restartWarning}
                confirmLabel="Onayla ve başlat"
                confirmClassName={bigGreen}
              />
            )}
            {restartWarning && status !== "AKTIF" && (
              <p className="mt-3 text-sm text-amber-800">{restartWarning}</p>
            )}
          </div>
        </div>
      </Card>

      <Card title="Bitiş tarihi">
        <form
          action={saveYilsonuEnd}
          className="flex flex-wrap items-end gap-4"
        >
          <div>
            <label className={labelClass} htmlFor="endsAt">
              Bitiş (Türkiye saati, dakikanın sonuna kadar)
            </label>
            <input
              id="endsAt"
              name="endsAt"
              type="datetime-local"
              defaultValue={toInput(settings.endsAt)}
              min={toInput(now)}
              className={inputClass}
              required
            />
          </div>
          <button type="submit" className={buttonClass}>
            Bitişi kaydet
          </button>
        </form>
      </Card>

      <Card title="Yasal fiyat kontrolü">
        {/* Fiyat degisiklikleri (urun duzenleme, toplu fiyat, Excel) AuditLog'a ya da baska bir kayda yazilmiyor. */}
        <div className="space-y-2 text-sm">
          <p className="rounded-md bg-red-50 px-4 py-3 font-medium text-red-700">
            Fiyat geçmişi okunamıyor: ürün fiyat değişiklikleri (ürün düzenleme,
            toplu fiyat, Excel içe aktarım) hiçbir kayda yazılmıyor. Son 10
            günde fiyatı artırılmış varyantlar bu yüzden listelenemiyor.
          </p>
          <p className="text-admin-text-muted">
            Aktif etmeden önce son 10 günde hiçbir fiyatın artırılmadığını elle
            doğrulayın: indirimden önceki fiyat son 10 günün en düşük fiyatı
            olmalı. Düğme engellenmez.
          </p>
        </div>
      </Card>

      <Card title="Kampanya sonuçları">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Kampanyalı sipariş", String(results.count)],
            ["Toplam ciro", formatExactPrice(results.revenue)],
            ["Toplam indirim", formatExactPrice(results.discount)],
            ["Ortalama sepet", formatExactPrice(results.average)],
          ].map(([label, value]) => (
            <div
              key={label}
              className="rounded-md border border-admin-border px-4 py-3"
            >
              <p className={labelClass}>{label}</p>
              <p className="mt-1 text-xl font-semibold">{value}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-admin-text-muted">
          Ödemesi alınmış, silinmemiş ve satırında &quot;{YILSONU_LABEL}&quot;
          etiketi olan siparişler; ciro kargo dahil sipariş tutarıdır, iadeler
          düşülmez.
        </p>
      </Card>
    </div>
  );
}
