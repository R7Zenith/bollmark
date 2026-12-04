import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/require-customer";
import { HesapNav } from "@/components/hesap-nav";
import { resendVerificationFromWaiting } from "../(auth)/dogrulama-bekleniyor/actions";

export default async function HesapLayout({ children }: { children: React.ReactNode }) {
  const session = await requireCustomer();
  const customerId = session.user!.id!;
  const customer = await prisma.customer.findUnique({ where: { id: customerId }, select: { name: true, email: true, emailVerifiedAt: true } });
  const firstName = customer?.name.trim().split(/\s+/)[0] ?? "";

  return (
    // Clarity: Hesabim'in tamami maskeli (kisisel bilgiler, bkz. lib/clarity.ts).
    <div className="mx-auto max-w-[1280px] px-9 pt-12 pb-20 lg:pt-16" data-clarity-mask="True">
      {customer && !customer.emailVerifiedAt && (
        <form
          action={resendVerificationFromWaiting}
          className="mb-8 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-ink/20 bg-ink/[0.03] px-4 py-3 text-xs text-ink"
        >
          <input type="hidden" name="devam" value="/hesap" />
          <span>E-posta adresin henüz doğrulanmadı.</span>
          <button className="-my-3 py-3 text-[10px] uppercase tracking-[1px] underline hover:text-ink/60">Tekrar gönder</button>
        </form>
      )}
      <nav className="flex items-center gap-2 text-[10px] uppercase tracking-[1px] text-ink/50">
        <Link href="/" className="hover:text-ink">
          Ana Sayfa
        </Link>
        <span>/</span>
        <span className="text-ink">Hesabım</span>
      </nav>

      <header className="mt-6 border-b border-line pb-8 lg:pb-10">
        <h1 className="font-display text-[36px] leading-[40px] tracking-[-1.4px] lg:text-[47px] lg:leading-[50px] lg:tracking-[-1.88px]">
          Merhaba, {firstName}
        </h1>
        <p className="mt-2 text-sm text-ink/55">{customer?.email}</p>
      </header>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:mt-12 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
        <div className="min-w-0 lg:sticky lg:top-36 lg:self-start">
          <HesapNav />
        </div>
        <section className="min-w-0">{children}</section>
      </div>
    </div>
  );
}
