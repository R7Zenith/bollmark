"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PASSWORD_MIN_LENGTH, PASSWORD_RULE_TEXT, passwordSchema } from "@/lib/password-rules";
import { InvalidLink } from "./invalid-link";

const inputClass = "w-full rounded-lg border border-line h-12 px-4 text-xs bg-transparent";
const labelClass = "text-[10px] font-medium tracking-[1px] uppercase text-ink";

export function ResetPasswordForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [expired, setExpired] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") || "");
    if (!passwordSchema.safeParse(password).success) {
      setError(`Şifren ${PASSWORD_RULE_TEXT} olmalı.`);
      return;
    }
    if (password !== String(form.get("passwordRepeat") || "")) {
      setError("Şifreler aynı değil. İki alana da aynı şifreyi yaz.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/sifre-sifirlama/yeni-sifre", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password })
      });
      if (res.ok) {
        router.replace("/hesap/giris?sifre=guncellendi");
        router.refresh();
        return;
      }
      if (res.status === 410) {
        setExpired(true);
      } else {
        setError("Şifren güncellenemedi. Biraz sonra tekrar dene.");
      }
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    }
    setLoading(false);
  };

  if (expired) return <InvalidLink />;

  return (
    <>
      <h1 className="font-display text-[40px] leading-[44px] tracking-[-1.6px] font-normal lg:text-[47px] lg:leading-[47px] lg:tracking-[-1.88px]">
        Yeni şifreni belirle
      </h1>
      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <div className="space-y-2">
          <label htmlFor="yeni-sifre" className={labelClass}>
            Yeni şifre ({PASSWORD_RULE_TEXT})
          </label>
          <input
            id="yeni-sifre"
            data-clarity-mask="True"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            className={inputClass}
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="yeni-sifre-tekrar" className={labelClass}>
            Yeni şifre (tekrar)
          </label>
          <input
            id="yeni-sifre-tekrar"
            data-clarity-mask="True"
            name="passwordRepeat"
            type="password"
            autoComplete="new-password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            className={inputClass}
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
          {loading ? "Kaydediliyor..." : "Şifremi güncelle"}
        </button>
      </form>
    </>
  );
}
