"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { PASSWORD_MIN_LENGTH, PASSWORD_RULE_TEXT, passwordSchema } from "@/lib/password-rules";

const inputClass = "h-12 w-full rounded-lg border border-line bg-transparent px-4 text-xs transition-colors focus:border-ink focus:outline-none";
const labelClass = "text-[10px] font-medium uppercase tracking-[1px] text-ink";

export function ChangePasswordForm({ email }: { email: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    setError(null);
    setDone(false);
    const form = new FormData(formEl);
    const currentPassword = String(form.get("currentPassword") || "");
    const newPassword = String(form.get("newPassword") || "");
    if (!passwordSchema.safeParse(newPassword).success) {
      setError(`Yeni şifren ${PASSWORD_RULE_TEXT} olmalı.`);
      return;
    }
    if (newPassword !== String(form.get("newPasswordRepeat") || "")) {
      setError("Yeni şifreler aynı değil. İki alana da aynı şifreyi yaz.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/hesap/sifre-degistir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Şifren değiştirilemedi. Biraz sonra tekrar dene.");
        setLoading(false);
        return;
      }
      // Sifre degisince tum oturumlar kapandi; bu cihazda yeni sifreyle oturum yeniden acilir.
      const relogin = await signIn("credentials", { email, password: newPassword, redirect: false });
      if (relogin?.error) {
        router.push("/hesap/giris?sifre=guncellendi");
        return;
      }
      formEl.reset();
      setDone(true);
      router.refresh();
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    }
    setLoading(false);
  };

  return (
    <form onSubmit={handleSubmit} className="mt-6 max-w-[520px] space-y-5">
      {done && (
        <p role="status" className="rounded-lg bg-[#eef7f0] px-4 py-3 text-sm text-[#1f6b3a]">
          Şifren değiştirildi. Diğer cihazlarda yeni şifrenle giriş yapman gerekecek.
        </p>
      )}
      <div className="space-y-2">
        <label htmlFor="mevcut-sifre" className={labelClass}>
          Mevcut şifre
        </label>
        <input id="mevcut-sifre" name="currentPassword" type="password" autoComplete="current-password" required className={inputClass} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="yeni-sifre" className={labelClass}>
            Yeni şifre
          </label>
          <input id="yeni-sifre" name="newPassword" type="password" autoComplete="new-password" required minLength={PASSWORD_MIN_LENGTH} className={inputClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="yeni-sifre-tekrar" className={labelClass}>
            Yeni şifre (tekrar)
          </label>
          <input id="yeni-sifre-tekrar" name="newPasswordRepeat" type="password" autoComplete="new-password" required minLength={PASSWORD_MIN_LENGTH} className={inputClass} />
        </div>
      </div>
      <p className="text-xs text-ink/55">Yeni şifren {PASSWORD_RULE_TEXT} olmalı.</p>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={loading}
        className="rounded-full border border-ink px-8 py-4 text-[10px] uppercase tracking-[1px] text-ink transition-colors hover:bg-ink hover:text-white active:translate-y-px disabled:opacity-50"
      >
        {loading ? "Kaydediliyor..." : "Şifremi değiştir"}
      </button>
    </form>
  );
}
