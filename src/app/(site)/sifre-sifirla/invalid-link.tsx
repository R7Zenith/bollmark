import Link from "next/link";

// Gecersiz, kullanilmis ya da suresi dolmus baglanti (sayfa ve form ortak).
export function InvalidLink() {
  return (
    <>
      <h1 className="font-display text-[34px] leading-[40px] tracking-[-1.2px] font-normal lg:text-[40px] lg:leading-[44px]">
        Bu bağlantı artık geçerli değil
      </h1>
      <p className="mt-4 text-sm text-ink/70">
        Şifre sıfırlama bağlantıları 1 saat geçerlidir ve yalnız bir kez kullanılabilir. Yeni bir bağlantı isteyebilirsin.
      </p>
      <Link
        href="/sifremi-unuttum"
        className="mt-8 block w-full rounded-full bg-ink text-center text-white text-[10px] tracking-[1px] uppercase px-6 py-4 hover:bg-ink/90"
      >
        Yeni bağlantı iste
      </Link>
    </>
  );
}
