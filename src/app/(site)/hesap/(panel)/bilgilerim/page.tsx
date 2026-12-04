import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/require-customer";
import { TR_MOBILE_ERROR, formatTrMobile } from "@/lib/phone";
import { STORE_INFO, whatsappHref } from "@/lib/store-info";
import { saveProfile } from "./actions";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = { title: "Hesap bilgilerim" };

const inputClass = "h-12 w-full rounded-lg border border-line bg-transparent px-4 text-xs transition-colors focus:border-ink focus:outline-none";
const labelClass = "text-[10px] font-medium uppercase tracking-[1px] text-ink";

const ERRORS: Record<string, string> = {
  ad: "Ad soyad en az 2 karakter olmalı.",
  telefon: TR_MOBILE_ERROR
};

export default async function HesapBilgilerimPage({ searchParams }: { searchParams: Promise<{ kaydedildi?: string; hata?: string }> }) {
  const { kaydedildi, hata } = await searchParams;
  const session = await requireCustomer();
  const customer = await prisma.customer.findUnique({ where: { id: session.user!.id! }, select: { name: true, email: true, phone: true } });
  const error = hata ? ERRORS[hata] : null;

  return (
    <div className="divide-y divide-line">
      <section className="pb-12">
        <h2 className="font-display text-xl">Kişisel bilgiler</h2>
        <p className="mt-1 text-sm text-ink/55">Siparişlerinde ve iletişimde bu bilgileri kullanırız.</p>

        {kaydedildi && (
          <p role="status" className="mt-6 max-w-[520px] rounded-lg bg-[#eef7f0] px-4 py-3 text-sm text-[#1f6b3a]">
            Bilgilerin kaydedildi.
          </p>
        )}

        <form action={saveProfile} className="mt-6 max-w-[520px] space-y-5">
          <div className="space-y-2">
            <label htmlFor="bilgi-ad" className={labelClass}>
              Ad soyad
            </label>
            <input
              id="bilgi-ad"
              name="name"
              type="text"
              autoComplete="name"
              required
              minLength={2}
              maxLength={80}
              defaultValue={customer?.name ?? ""}
              aria-invalid={hata === "ad" || undefined}
              className={inputClass}
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="bilgi-telefon" className={labelClass}>
              Telefon
            </label>
            <input
              id="bilgi-telefon"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="05xx xxx xx xx"
              required
              defaultValue={customer?.phone ? formatTrMobile(customer.phone) : ""}
              aria-invalid={hata === "telefon" || undefined}
              className={inputClass}
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="bilgi-eposta" className={labelClass}>
              E-posta
            </label>
            <input id="bilgi-eposta" type="email" value={customer?.email ?? ""} readOnly disabled className="h-12 w-full cursor-not-allowed rounded-lg border border-line bg-image-bg px-4 text-xs text-ink/60" />
            <p className="text-xs text-ink/55">
              E-posta adresin giriş bilgin olduğu için buradan değişmez. Değiştirmek için{" "}
              {STORE_INFO.phone ? (
                <a href={whatsappHref(STORE_INFO.phone)} target="_blank" rel="noopener noreferrer" className="underline hover:text-ink">
                  bize WhatsApp&apos;tan yaz
                </a>
              ) : (
                <a href={`mailto:${STORE_INFO.email}`} className="underline hover:text-ink">
                  bize yaz
                </a>
              )}
              .
            </p>
          </div>
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <button className="rounded-full bg-ink px-8 py-4 text-[10px] uppercase tracking-[1px] text-white transition-colors hover:bg-ink/85 active:translate-y-px">
            Bilgilerimi kaydet
          </button>
        </form>
      </section>

      <section className="pt-12">
        <h2 className="font-display text-xl">Şifre değiştir</h2>
        <p className="mt-1 text-sm text-ink/55">Şifren değişince diğer cihazlardaki oturumların kapanır.</p>
        <ChangePasswordForm email={customer?.email ?? ""} />
      </section>
    </div>
  );
}
