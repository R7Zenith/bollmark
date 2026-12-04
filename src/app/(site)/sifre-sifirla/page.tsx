import type { Metadata } from "next";
import { cookies } from "next/headers";
import { isResetTokenValid } from "@/lib/password-reset";
import { RESET_COOKIE } from "@/lib/password-reset-cookie";
import { InvalidLink } from "./invalid-link";
import { ResetPasswordForm } from "./reset-password-form";

// Token adreste degil: proxy (src/proxy.ts) ?token='i httpOnly cereze alip buraya
// parametresiz yonlendirir. Dizin disi, sitemap'te yok; Referrer-Policy next.config'te.
export const metadata: Metadata = { title: "Yeni şifre belirle", robots: { index: false, follow: false } };

export default async function SifreSifirlaPage() {
  const token = (await cookies()).get(RESET_COOKIE)?.value ?? "";
  const valid = await isResetTokenValid(token);

  return (
    <div className="mx-auto w-full max-w-[432px] px-9 py-16 lg:px-0 lg:py-28">
      {valid ? <ResetPasswordForm /> : <InvalidLink />}
    </div>
  );
}
