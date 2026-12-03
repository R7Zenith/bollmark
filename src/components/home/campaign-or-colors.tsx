import Link from "next/link";
import { CampaignCountdown } from "@/components/home/campaign-countdown";
import { percentWithDative } from "@/lib/home-products";

// Eski genis lookbook'un yeri. Aktif otomatik kampanya varsa siyah bant
// (oran page.tsx campaignPercent: kartlara gercekten uygulanan en yuksek
// kampanya indirimi); yoksa bolum gosterilmez.
export function CampaignBand({ percent, endsAt }: { percent: number; endsAt: string | null }) {
  return (
    <section data-nosnippet className="mb-section bg-ink px-6 py-16 text-center text-cream md:py-24">
      <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-cream/70">Sezon fırsatı</p>
      <h2 className="mx-auto mt-4 max-w-3xl font-display text-5xl font-light leading-[1.05] tracking-[-0.04em] md:text-8xl">
        {percentWithDative(percent)} varan <em className="font-accent italic font-normal">indirim</em>
      </h2>
      {endsAt && <CampaignCountdown endsAt={endsAt} />}
      <Link
        href="/urunler?indirimli=1"
        className="mt-10 inline-flex items-center rounded-full border border-cream px-8 py-3.5 text-sm uppercase tracking-wide transition hover:bg-cream hover:text-ink"
      >
        İndirimleri gör
      </Link>
    </section>
  );
}
