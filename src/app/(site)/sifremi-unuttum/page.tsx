import type { Metadata } from "next";
import { ForgotPasswordForm } from "./forgot-password-form";

// Dizin disi, sitemap'te yok (docs/planlar/SIFRE_SIFIRLAMA_PLANI.md).
export const metadata: Metadata = { title: "Şifremi unuttum", robots: { index: false, follow: false } };

export default function SifremiUnuttumPage() {
  return (
    <div className="mx-auto w-full max-w-[432px] px-9 py-16 lg:px-0 lg:py-28">
      <h1 className="font-display text-[40px] leading-[44px] tracking-[-1.6px] font-normal lg:text-[47px] lg:leading-[47px] lg:tracking-[-1.88px]">
        Şifreni mi unuttun?
      </h1>
      <ForgotPasswordForm />
    </div>
  );
}
