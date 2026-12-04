"use client";

import { useState } from "react";
import Link from "next/link";

// Kayitli/kayitsiz her e-postada ayni mesaj (hangi adresin kayitli oldugu anlasilmasin).
const SENT_MESSAGE =
  "Bu adrese kayıtlı bir hesap varsa şifre sıfırlama bağlantısı gönderdik. Gelen kutunu ve spam klasörünü kontrol et.";

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const email = String(new FormData(e.currentTarget).get("email") || "");
    try {
      const res = await fetch("/api/sifre-sifirlama/istek", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });
      if (res.ok) {
        setSent(true);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(typeof data.error === "string" ? data.error : "Bir sorun oluştu. Biraz sonra tekrar dene.");
      }
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    }
    setLoading(false);
  };

  if (sent) {
    return (
      <div className="mt-8 space-y-8">
        <p role="status" className="rounded-lg bg-[#eef7f0] px-4 py-4 text-sm leading-relaxed text-[#1f6b3a]">
          {SENT_MESSAGE}
        </p>
        <Link href="/hesap/giris" className="block text-center text-[10px] uppercase tracking-[1px] underline text-ink/60 hover:text-ink">
          Girişe dön
        </Link>
      </div>
    );
  }

  return (
    <>
      <p className="mt-4 text-sm text-ink/70">Hesabının e-posta adresini yaz, şifreni sıfırlaman için bir bağlantı gönderelim.</p>
      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <div className="space-y-2">
          <label htmlFor="sifirlama-email" className="text-[10px] font-medium tracking-[1px] uppercase text-ink">
            E-posta
          </label>
          <input
            id="sifirlama-email"
            data-clarity-mask="True"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="w-full rounded-lg border border-line h-12 px-4 text-xs bg-transparent"
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-ink text-white text-[10px] tracking-[1px] uppercase px-6 py-4 hover:bg-ink/90 disabled:opacity-50"
        >
          {loading ? "Gönderiliyor..." : "Bağlantıyı gönder"}
        </button>
        <Link href="/hesap/giris" className="block text-center text-[10px] uppercase tracking-[1px] underline text-ink/60 hover:text-ink">
          Girişe dön
        </Link>
      </form>
    </>
  );
}
