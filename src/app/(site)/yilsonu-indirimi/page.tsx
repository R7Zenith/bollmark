import type { Metadata } from "next";
import Link from "next/link";
import { getYilsonuState } from "@/lib/yilsonu-server";
import { YILSONU_NAME, YILSONU_PERCENT } from "@/lib/yilsonu";
import { YILSONU_COLORS } from "@/components/yilsonu/muhur";
import { formatPrice } from "@/lib/format";
import { SHIPPING_THRESHOLD_CENTS } from "@/lib/shipping";
import { YilsonuDurum } from "@/components/yilsonu/vitrin";

// Kampanya kosullari. Tarihler admin'deki degerlerden gelir; Aktif Et / Durdur /
// bitis degisikligi bu yolu tazeler (admin/yilsonu-indirimi/actions.ts). Durum
// notu tarayicida o anki saatle secilir (bitis aninda sayfa yenilenmeden kapanir).
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Yılsonu İndirimi Kampanya Koşulları",
  description: "Yılsonu İndirimi: bollmark.com'da tüm ürünlerde net %40 indirim. Kampanya tarihleri ve koşulları.",
  alternates: { canonical: "/yilsonu-indirimi" }
};

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul"
  });

export default async function YilsonuIndirimiPage() {
  const state = await getYilsonuState();
  const started = state.active && state.startedAt !== null;
  const conditions = started
    ? [
        `Kampanya ${dateTime(state.startedAt!)} – ${dateTime(state.endsAt)} (Türkiye saati) arasında geçerlidir.`,
        "Sitedeki tüm ürünlerde geçerlidir; kampanya dışı ürün yoktur. Kampanya yalnız bollmark.com'da geçerlidir.",
        `İndirim oranı net %${YILSONU_PERCENT}'tır ve sepette kupon gerekmeden kendiliğinden uygulanır.`,
        "İndirimden önceki fiyat, ürünün kampanyadan önceki son 10 gün içinde uygulanan en düşük satış fiyatıdır.",
        `Zaten indirimde olan ürünlerde %${YILSONU_PERCENT}, ürünün sitedeki mevcut indirimli satış fiyatından hesaplanır.`,
        "İndirimli fiyat kuruşuyla gösterilir ve yuvarlanmaz; sepette gördüğün tutar ödeme tutarıyla aynıdır.",
        "Kampanya süresince indirim kodları, kombin indirimi ve puan kullanımı geçerli değildir.",
        "Kalp Topla kuponu ile birleşmez. Sepette ikisi birden uygulanabilir durumdaysa sana daha avantajlı olan otomatik olarak uygulanır. Kalp Topla, kampanya boyunca ara verir.",
        `Ücretsiz kargo, indirim sonrası ödenecek tutar ${formatPrice(SHIPPING_THRESHOLD_CENTS)} ve üzerindeyse geçerlidir.`,
        "İade ve değişim koşulları değişmemiştir."
      ]
    : [];

  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <p className="text-sm font-medium" style={{ color: YILSONU_COLORS.gold }}>
        Kampanya koşulları
      </p>
      <h1 className="mt-3 font-display text-3xl md:text-5xl">
        {YILSONU_NAME}: tüm ürünlerde net %{YILSONU_PERCENT}
      </h1>
      {started ? (
        <YilsonuDurum state={state} />
      ) : (
        <p className="mt-6 border px-4 py-3 text-sm font-semibold" style={{ borderColor: YILSONU_COLORS.gold, color: YILSONU_COLORS.night }}>
          Kampanya şu anda aktif değil.
        </p>
      )}
      {conditions.length > 0 && (
        <ul className="mt-8 list-disc space-y-3 pl-5 text-sm leading-relaxed text-ink/80">
          {conditions.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      )}
      <Link
        href="/urunler"
        className="mt-10 inline-flex items-center rounded-full bg-ink px-8 py-3.5 text-sm uppercase tracking-wide text-cream transition hover:bg-clay"
      >
        Alışverişe başla
      </Link>
    </div>
  );
}
