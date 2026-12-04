"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { trackCompleteRegistration } from "@/lib/meta/track";
import { CONSENT_TEXTS } from "@/lib/kalp-topla/consent-texts";
import { INVITE_COOKIE } from "@/lib/kalp-topla/invite-rules";
import { TR_MOBILE_ERROR, normalizeTrMobile } from "@/lib/phone";
import { isSafeInternalPath } from "@/lib/safe-path";
import { PASSWORD_MIN_LENGTH, PASSWORD_RULE_TEXT } from "@/lib/password-rules";

// Kalp Topla misafir akisi (plan 6.1): ?sekme=kayit&callbackUrl=/urunler/..&kalp=urunId.
// Giris/kayit sonrasi ayni urune ?kalp= ile donulur, kalp orada otomatik verilir.
// Yalniz site ici yollar kabul edilir (acik yonlendirme olmasin).
// T8: davet kodu cerezin yaninda istek govdesinde de tasinir; sunucu yeniden dogrular.
function inviteFieldValue(): string | undefined {
  return document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${INVITE_COOKIE}=`))
    ?.slice(INVITE_COOKIE.length + 1);
}

function afterAuthPath(searchParams: URLSearchParams): string {
  const callbackUrl = searchParams.get("callbackUrl") ?? "";
  if (!isSafeInternalPath(callbackUrl)) return "/hesap";
  const kalp = searchParams.get("kalp");
  if (!kalp) return callbackUrl;
  return `${callbackUrl}${callbackUrl.includes("?") ? "&" : "?"}kalp=${encodeURIComponent(kalp)}`;
}

export default function HesapGirisPage() {
  return (
    <Suspense>
      <HesapGiris />
    </Suspense>
  );
}

function HesapGiris() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<"giris" | "kayit">(searchParams.get("sekme") === "kayit" ? "kayit" : "giris");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const form = new FormData(e.currentTarget);

    const res = await signIn("credentials", {
      email: form.get("email"),
      password: form.get("password"),
      redirect: false
    });

    setLoading(false);
    if (res?.error) {
      setError("E-posta veya şifre hatalı.");
      return;
    }
    router.push(afterAuthPath(searchParams));
    router.refresh();
  };

  const handleRegister = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const phone = normalizeTrMobile(String(form.get("phone") || ""));
    if (!phone) {
      setError(TR_MOBILE_ERROR);
      setLoading(false);
      return;
    }
    const payload = {
      name: String(form.get("name") || ""),
      email: String(form.get("email") || ""),
      phone,
      password: String(form.get("password") || ""),
      marketingEmail: form.get("marketingEmail") === "on",
      marketingWhatsapp: form.get("marketingWhatsapp") === "on",
      davet: inviteFieldValue(),
      metaEventId: crypto.randomUUID()
    };

    try {
      const res = await fetch("/api/musteri-kayit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Kayıt oluşturulamadı.");
        setLoading(false);
        return;
      }
      trackCompleteRegistration(payload.metaEventId);
      const signInRes = await signIn("credentials", {
        email: payload.email,
        password: payload.password,
        redirect: false
      });
      setLoading(false);
      if (signInRes?.error) {
        setTab("giris");
        return;
      }
      router.push(`/hesap/dogrulama-bekleniyor?devam=${encodeURIComponent(afterAuthPath(searchParams))}`);
      router.refresh();
    } catch {
      setError("Bir sorun oluştu, lütfen tekrar deneyin.");
      setLoading(false);
    }
  };

  const inputClass = "w-full rounded-lg border border-line h-12 px-4 text-xs bg-transparent";
  const labelClass = "text-[10px] font-medium tracking-[1px] uppercase text-ink";
  const primaryButtonClass =
    "w-full rounded-full bg-ink text-white text-[10px] tracking-[1px] uppercase px-6 py-4 hover:bg-ink/90 disabled:opacity-50";

  return (
    <div className="flex flex-col lg:h-[calc(100vh-72px)] lg:flex-row lg:overflow-hidden lg:-mb-24">
      <div className="hidden lg:block lg:h-full lg:flex-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="https://images.unsplash.com/photo-1614283233556-f35b0c801ef1?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1200"
          alt=""
          className="h-full w-full object-cover"
        />
      </div>

      <div className="flex flex-1 items-start justify-start px-9 py-16 lg:h-full lg:overflow-y-auto lg:pl-16 lg:pt-28 lg:pb-16">
        <div className="w-full max-w-[432px]">
          <h1 className="font-display text-[47px] leading-[47px] tracking-[-1.88px] font-normal">
            {tab === "giris" ? "Tekrar hoş geldin!" : "Hoş geldin!"}
          </h1>

          <div className="mt-8 flex gap-3">
            <button
              type="button"
              onClick={() => setTab("giris")}
              className={`rounded-full px-6 py-4 text-[10px] uppercase tracking-[1px] ${
                tab === "giris" ? "bg-ink text-white" : "border border-ink text-ink bg-transparent"
              }`}
            >
              Giriş Yap
            </button>
            <button
              type="button"
              onClick={() => setTab("kayit")}
              className={`rounded-full px-6 py-4 text-[10px] uppercase tracking-[1px] ${
                tab === "kayit" ? "bg-ink text-white" : "border border-ink text-ink bg-transparent"
              }`}
            >
              Hesap Oluştur
            </button>
          </div>

          {tab === "giris" ? (
            <form key="giris-form" onSubmit={handleLogin} className="mt-8 space-y-5">
              {searchParams.get("sifre") === "guncellendi" && !error && (
                <p role="status" className="rounded-lg bg-[#eef7f0] px-4 py-3 text-sm text-[#1f6b3a]">
                  Şifren güncellendi, yeni şifrenle giriş yapabilirsin.
                </p>
              )}
              <div className="space-y-2">
                <label htmlFor="giris-email" className={labelClass}>E-posta</label>
                <input id="giris-email" data-clarity-mask="True" name="email" type="email" autoComplete="username" required className={inputClass} />
              </div>
              <div className="space-y-2">
                <label htmlFor="giris-password" className={labelClass}>Şifre</label>
                <input id="giris-password" data-clarity-mask="True" name="password" type="password" autoComplete="current-password" required className={inputClass} />
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button type="submit" disabled={loading} className={primaryButtonClass}>
                {loading ? "İşleniyor..." : "Giriş Yap"}
              </button>
              <Link href="/sifremi-unuttum" className="block text-center text-[10px] uppercase tracking-[1px] underline text-ink/60 hover:text-ink">
                Şifremi Unuttum
              </Link>
            </form>
          ) : (
            <form key="kayit-form" onSubmit={handleRegister} className="mt-8 space-y-5">
              <div className="space-y-2">
                <label htmlFor="kayit-name" className={labelClass}>Ad Soyad</label>
                <input id="kayit-name" data-clarity-mask="True" name="name" type="text" autoComplete="name" required className={inputClass} />
              </div>
              <div className="space-y-2">
                <label htmlFor="kayit-email" className={labelClass}>E-posta</label>
                <input id="kayit-email" data-clarity-mask="True" name="email" type="email" autoComplete="email" required className={inputClass} />
              </div>
              <div className="space-y-2">
                <label htmlFor="kayit-phone" className={labelClass}>Telefon</label>
                <input
                  id="kayit-phone"
                  data-clarity-mask="True"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="05xx xxx xx xx"
                  required
                  className={inputClass}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="kayit-password" className={labelClass}>Şifre ({PASSWORD_RULE_TEXT})</label>
                <input id="kayit-password" data-clarity-mask="True" name="password" type="password" autoComplete="new-password" required minLength={PASSWORD_MIN_LENGTH} className={inputClass} />
              </div>
              <label className="flex items-start gap-3 text-xs text-ink/80">
                <input type="checkbox" name="marketingEmail" className="mt-0.5 h-4 w-4 shrink-0" />
                {CONSENT_TEXTS.EMAIL.text}
              </label>
              <label className="flex items-start gap-3 text-xs text-ink/80">
                <input type="checkbox" name="marketingWhatsapp" className="mt-0.5 h-4 w-4 shrink-0" />
                {CONSENT_TEXTS.WHATSAPP.text}
              </label>
              <p className="text-[11px] text-ink/60">
                Kişisel verilerinin işlenmesi hakkında bilgi için{" "}
                <a href="/sayfa/gizlilik-politikasi" target="_blank" className="underline hover:text-ink">
                  Aydınlatma Metni
                </a>
                &apos;ni oku.
              </p>
              {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
              <button type="submit" disabled={loading} className={primaryButtonClass}>
                {loading ? "İşleniyor..." : "Hesap Oluştur"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
