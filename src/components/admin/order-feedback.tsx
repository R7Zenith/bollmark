"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useToast } from "@/components/admin/toast";

const successMessages: Record<string, string> = {
  "durum-guncellendi": "Sipariş durumu güncellendi.",
  "kargo-guncellendi": "Kargo bilgileri güncellendi.",
  "iade-yapildi": "İade yapıldı.",
  "harici-iade-kaydedildi": "iyzico panelinden yapılan iade kaydedildi.",
  "iptal-yapildi": "Ödeme iptal edildi.",
  sorgulandi: "Ödeme durumu iyzico'dan sorgulandı.",
  "uyari-kapatildi": "Uyarı kapatıldı.",
  "kayit-sonuclandi": "Kayıt sonuçlandırıldı.",
  "yurtici-gonderildi": "Yurtiçi'ye gönderildi.",
  "yurtici-sorgulandi": "Yurtiçi durumu sorgulandı.",
  "yurtici-iptal": "Yurtiçi gönderisi iptal edildi.",
  "hepsijet-gonderildi": "HepsiJET'e gönderildi.",
  "hepsijet-sorgulandi": "HepsiJET durumu sorgulandı.",
  "hepsijet-iptal": "HepsiJET gönderisi iptal edildi.",
  "alici-guncellendi": "Alıcı bilgileri güncellendi."
};

const errorMessages: Record<string, string> = {
  guncellenemedi: "Bir hata oluştu, güncellenemedi.",
  "iade-basarisiz": "İade yapılamadı.",
  "iptal-basarisiz": "Ödeme iptal edilemedi.",
  "sorgu-basarisiz": "iyzico sorgulanamadı, biraz sonra tekrar deneyin.",
  yurtici: "Yurtiçi işlemi yapılamadı.",
  hepsijet: "HepsiJET işlemi yapılamadı.",
  "odeme-kurali":
    "Ödemesi iyzico ile denenmiş siparişler elle \"Ödendi\" yapılamaz; ödemesi incelenen siparişler hazırlanamaz."
};

export function OrderFeedback({ basarili, hata, mesaj }: { basarili?: string; hata?: string; mesaj?: string }) {
  const { showToast } = useToast();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (basarili && successMessages[basarili]) {
      showToast(successMessages[basarili], "success");
      router.replace(pathname);
    } else if (hata) {
      const base = errorMessages[hata] ?? "Bir hata oluştu.";
      showToast(mesaj ? `${base} ${mesaj}` : base, "error");
      router.replace(pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basarili, hata]);

  return null;
}
