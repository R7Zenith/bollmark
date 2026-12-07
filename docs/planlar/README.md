# Planlar

Her dosya tek bir özelliğin ya da düzeltmenin planıdır. Bu klasörde yalnız
**açık** planlar durur; biten ya da vazgeçilen planlar `arsiv/` altındadır.

Kod yorumlarındaki `bkz. X_PLANI.md` atıfları dosya adıyla verilmiştir; dosyayı
önce burada, yoksa `arsiv/` altında ara.

## Kural

- Yeni planın ilk satırlarına durum yaz: `Durum: bekliyor` / `devam ediyor` /
  `uygulandı (tarih)` / `iptal`.
- Plan bitince dosyayı `arsiv/` altına taşı, aşağıdaki tablodan ve
  kökteki `DEPLOY_STATUS.md` "Açık işler" tablosundan satırını sil.

## Açık planlar

| Plan | Durum |
|---|---|
| `IADE_TALEBI_SISTEMI_PLANI.md` | Uygulandı ve push edildi (2026-11-26): 16/17/18 mailleri, admin yanıtı, İade Taleplerim, iade kodu rehberi. Kalan: canlıda ilk gerçek talebin izlenmesi |
| `ANASAYFA_BANNER_YONETIMI_PLANI.md` | Uygulandı ve push edildi (2026-11-25). Seçim: A açık, B kapalı, kırmızı bant açık. Kalan: canlıda deploy sonrası kontrol |
| `BLOB_TAMAMEN_KALDIRMA_PLANI.md` | Taşıma ve Faz 3 kod temizliği bitti (2026-10-13). Kalan: Faz 4, Blob deposunu kapatma (kullanıcı) |
| `META_KATALOG_PLANI.md` | Uygulandı (2026-10-26). Kalan: 24–48 saat sonra Commerce Manager'da eşleşme oranı kontrolü (hedef ≥%90) |
| `META_PIXEL_CAPI_PLANI.md` | Uygulandı ve push edildi (2026-10-24). Kalan: canlıda Olay Yöneticisi doğrulaması (localhost'ta CAPI, IP olmadığı için "yetersiz müşteri bilgisi" ile reddediliyor; token/Pixel bağlantısı elle doğrulandı) |
| `WHATSAPP_BUSINESS_VE_SITE_BUTONU_PLANI.md` | Devam ediyor: Bölüm 2 (sitede WhatsApp) localhost'ta (2026-10-27), commit bekliyor. Kalan: Bölüm 1, 3, 4 (kullanıcı) |
| `VEGA_SIPARIS_AKTARIM_PLANI.md` | Devam ediyor: Faz 0-3 canlıda (2026-10-26), test siparişi Vega listesine düştü. Kalan: stok ayırma doğrulaması, ilk gerçek sipariş |
| `GA4_KURULUM_PLANI.md` | Uygulandı ve push edildi (2026-10-25). Kalan: canlıda olay doğrulaması (2026-11-23'te kökten taşındı) |
| `KALP_TOPLA_PLANI.md` | Yayında (2026-10-31). Kampanya sürüyor; kod yorumları bu dosyaya atıf yapar (2026-11-23'te kökten taşındı) |
| `NEON_TRANSFER_AZALTMA_PLANI.md` | Durduruldu (2026-10-30), bkz. dosya sonu "Uygulama durumu" (2026-11-23'te kökten taşındı) |
| `ILK_SATIS_YOL_PLANI.md` | Taslak (2026-10-19), kullanıcıyla netleştiriliyor |
| `INSTAGRAM_AD_DEGISIKLIGI_PLANI.md` | Planda "bekliyor"; DEPLOY_STATUS'a göre hesap adı 2026-10-27'de `bollmarkcom` oldu. Kalan adımlar kullanıcıyla kontrol edilecek |

## Arşiv

Sınıflandırma 2026-10-09'da oturum günlüğü, git geçmişi ve koddaki izlere
bakılarak yapıldı. "Uygulandı" ana işin yapıldığı anlamına gelir; planın
içindeki her alt maddenin tek tek doğrulandığı anlamına gelmez.

### Yerine başka plan geçti

| Plan | Not |
|---|---|
| `SOFT_MODERN_TASARIM_YONU_PLANI.md` | Yerine V2, sonra Release teması geçti |
| `SOFT_MODERN_TASARIM_YONU_PLANI_V2_RADIKAL.md` | Yerine Release teması geçti (`RELEASE_TEMA_BIREBIR_UYUM_PLANI.md`) |
| `TASARIM_DURUM_NOTU.md` | O dönemin tasarım denemeleri özeti |
| `VEGA_ENTEGRASYON_PLANI.md` | Yerine `VEGA_PANELAPI_BULGULARI_VE_PLAN.md` geçti |
| `URUN_DETAY_GRI_ZEMIN_PLANI.md` | Yerine `SLAZENGER_GRI_ZEMIN_PLANI.md` geçti (gri zemin yalnız Slazenger'de) |

### Vazgeçildi

| Plan | Not |
|---|---|
| `KOTON_ISTEK_HIZ_SINIRLAMA_PLANI.md` | Gerek kalmadı (2026-10-09), uygulanmadı |
| `KOTON_TARAYICIDAN_GORSEL_ACIKLAMA_PLANI.md` | Gerek kalmadı (2026-10-09); test yapılmıştı, Aşama 2 yazılmadı |

### Araştırma, analiz, rapor

- `ADMIN_PANEL_ARASTIRMA_VE_ONERILER.md`
- `KATEGORILER_SAYFASI_ARASTIRMA_VE_ONERILER.md`
- `IYZICO_TEST_RAPORU.md`
- `URUN_GORSELLERI_GENISLIK_ANALIZI.md`

### Uygulandı

- `ADMIN_PANEL_PLAN.md`
- `SIPARIS_DURUM_NETLESTIRME_PLANI.md` (2026-12-07: tek "Aşama" rozeti, yeni sekmeler, dashboard iş kartları, sidebar yeni sipariş rozeti; listeye ürün fotoğrafları eklendi)
- `AKTIF_SEPETLER_PLANI.md` (2026-11-23: Faz 1 + Terk Edilmiş Sepetler'de "Üye Sepetleri"; Faz 2 yapılmadı)
- `KALP_TOPLA_HERO_CAROUSEL_PLANI.md` (2026-11-09)
- `MENU_KALP_TOPLA_BUTONU_VE_TREND_PLANI.md` (2026-11-16)
- `MUSTERI_DETAY_SAYFASI_PLANI.md` (2026-11-04)
- `ANASAYFA_ALT_BOLUM_YENILEME_PLANI.md` (2026-10-23: üç faz da uygulandı)
- `ANASAYFA_ALT_BOLUMLER_PLANI.md`
- `ANASAYFA_HERO_METIN_BUTON_HIZALAMA_PLANI.md`
- `ANASAYFA_KUTU_GORSEL_TEKRARI_PLANI.md`
- `ANASAYFA_MOBIL_KAYDIRMALI_URUN_PLANI.md`
- `ANASAYFA_YENI_GELENLER_RENK_VARYANTI_PLANI.md`
- `ANASAYFA_YENI_GELENLER_YENILENMIYOR_PLANI.md`
- `ARAMA_CANLI_ONERI_PLANI.md`
- `AVIF_GORSEL_YUKLEME_PLANI.md`
- `BENZER_URUNLER_CINSIYET_VE_RENK_PLANI.md` (kapatıldı 2026-10-14: 1. ve 2. adım uygulandı, opsiyonel 3. adım uygulanmadı)
- `BEYAZ_ARKAPLAN_GRI_ZEMIN_TEST_PLANI.md`
- `BOS_KATEGORI_YAKINDA_TASARIMI_PLANI.md`
- `CEREZ_BANDI_PLANI.md` (kapatıldı 2026-10-24: Google Haritalar iframe'i kullanıcı kararıyla olduğu gibi kaldı)
- `COCUK_MENU_VE_BEDEN_DUZELTME_PLANI.md`
- `COK_MARKALI_GORSEL_BULMA_PLANI.md`
- `CPU_KULLANIMI_AZALTMA_PLANI.md`
- `DILVIN_EXCEL_AKTARIM_PLANI.md`
- `EXCEL_BUYUK_LISTE_TIMEOUT_VE_ILERLEME_PLANI.md`
- `EXCEL_CINSIYET_RENK_KATEGORI_DUZELTME_PLANI.md`
- `EXCEL_KATEGORI_ESLEME_PLANI.md`
- `EXCEL_KATEGORI_YANLIS_ESLESME_PLANI.md`
- `EXCEL_KOTON_GORSEL_ARAMA_TAKILIYOR_PLANI.md`
- `EXCEL_TWISTER_MARKA_EKLEME_PLANI.md`
- `EXCEL_URUN_AKTARIM_PLANI.md`
- `EXCEL_WE_COMPANY_MARKA_EKLEME_PLANI.md`
- `EXCEL_URUN_KODU_ILE_ARAMA_PLANI.md`
- `FAVICON_DUZELTME_PLANI.md`
- `FAZ_A_UYGULAMA_PLANI.md`
- `FAZ_B_UYGULAMA_PLANI.md`
- `FAZ_C_UYGULAMA_PLANI.md`
- `FILTRE_CEKMECESI_PLANI.md`
- `FONT_BOYUTU_KOK_NEDEN_PLANI.md`
- `FOOTER_BULTEN_KALDIRMA_PLANI.md`
- `FOOTER_RELEASE_TARZI_YENIDEN_TASARIM_PLANI.md`
- `FOTOGRAFSIZ_URUNLER_PLANI.md`
- `GALERI_GENISLIK_GENIS_EKRAN_SORUNU.md`
- `GOOGLE_ARAMA_SONUCLARI_DUZELTME_PLANI.md`
- `GORSEL_SIKISTIRMA_VE_BLOB_LIMIT_PLANI.md`
- `GORSEL_YONETIMI_PLANI.md`
- `GUVEN_TICKER_ANIMASYON_DONGUSU_PLANI.md`
- `HESAP_SAYFASI_RELEASE_BIREBIR_PROMPT.md`
- `HUKUKI_SAYFALAR_ICERIK_VE_PLAN.md`
- `IYZICO_CANLIYA_GECIS.md` (canlıya geçildi, kullanıcı teyidi 2026-10-09)
- `IYZICO_SANAL_POS_PLANI.md`
- `IYZICO_SANAL_POS_PROMPTLARI.md`
- `KAMPANYA_AYNI_URUNDE_COKLU_VARYANT_INDIRIM_HATASI_PLANI.md`
- `KAMPANYA_MANUEL_INDIRIM_CAKISMA_PLANI.md`
- `KAMPANYA_OTOMATIK_PLANI.md`
- `KATALOG_DAHA_FAZLA_YUKLE_PLANI.md`
- `KATALOG_ROZET_HOVER_PLANI.md`
- `KATEGORI_BANNER_RELEASE_TARZI_PLANI.md`
- `KATEGORILER_SAYFASI_FAZ2_UYGULAMA_PLANI.md`
- `KATEGORILER_SAYFASI_UYGULAMA_PLANI.md`
- `LANSMAN_SAYACI_DEPLOY_SIFIRLAMA_PLANI.md`
- `MEGA_MENU_GORSEL_KARTLARI_PROMPT.md`
- `MENU_ALT_CIZGI_ANIMASYONU_DUZELTME_PLANI.md`
- `MOBIL_GORUNUM_PLANI.md`
- `MOBIL_KATALOG_GORSEL_BOSLUK_PLANI.md`
- `MOBIL_KATALOG_KARTI_VE_URUN_GALERISI_SORUNLARI_PLANI.md`
- `MOBIL_KATALOG_METIN_BOSLUGU_DUZELTME_PLANI.md`
- `MUSTERI_MAIL_BILDIRIMI_PROMPT.md`
- `ODEME_SAYFASI_DUZELTMELERI_PLANI.md`
- `QUZU_EXCEL_AKTARIM_PLANI.md`
- `R2_GORSEL_DEPOLAMA_PLANI.md`
- `RELEASE_TEMA_BIREBIR_UYUM_PLANI.md`
- `SATEEN_EXCEL_AKTARIM_PLANI.md`
- `SEO_FAZ3_KATEGORI_URL_PLANI.md`
- `SEO_FAZ6_OZGUN_ACIKLAMA_VE_YONLENDIRME_PLANI.md` (2026-10-24: 217 açıklama kullanıcı tarafından onaylandı; yeni ürünlerde taslak `scripts/ai-taslak-aktar.ts` akışıyla yazılır)
- `SEO_TEKNIK_DENETIM_VE_PLAN.md` (Faz 1-4 ve 6 uygulandı, Faz 5 kapatıldı)
- `SEO_FAZ5_GORSEL_ON_URETIM_PLANI.md` (kapatıldı 2026-10-13: madde 6 uygulandı, 1–5 gerek görülmedi; Search Console'da mobil hız uyarısı çıkarsa yeniden ele alınır)
- `SEPET_ACILIR_CEKMECE_VE_HEADER_IKON_HOVER_PLANI.md`
- `SEPET_HESAP_SENKRONU_VE_FIYAT_GUNCELLEME_PLANI.md`
- `SEPET_SATIR_BAZLI_KAMPANYA_INDIRIMI_GOSTERIMI_PLANI.md`
- `SIPARIS_SILME_VE_GECMISI_PLANI.md`
- `SIPARIS_VE_ARSIV_URUN_SIFIRLAMA_PLANI.md`
- `SIPARISLER_SAYFASI_ZENGINLESTIRME_PLANI.md`
- `SLAZENGER_GRI_ZEMIN_PLANI.md`
- `STOGU_BITEN_URUNLER_ISARETLEME_PLANI.md`
- `URUN_ACIKLAMASI_BICIMLENDIRME_PLANI.md`
- `URUN_BILGI_EKSIKLERI_PLANI.md`
- `URUN_DETAY_BEDEN_SECILI_GELMESIN_PLANI.md`
- `URUN_DETAY_HEADER_BOSLUGU_VE_ROZET_PLANI.md`
- `URUN_DETAY_IADE_BAKIM_BEDEN_TABLOSU_PLANI.md`
- `URUN_DETAY_STOK_YOK_BEDEN_RENK_PLANI.md`
- `URUN_GORSEL_COKLU_YUKLEME_PLANI.md`
- `URUN_KARTI_BASLIK_FIYAT_BOSLUGU_PLANI.md`
- `URUN_KARTI_BEDEN_SECIM_POPOVER_PLANI.md`
- `URUNLER_KOD_KOPYALA_BUTONU_PLANI.md`
- `URUNLER_LISTESI_AKSIYON_BUTONLARI_PLANI.md`
- `UST_MENU_MEGA_MENU_PLANI.md`
- `VARYANT_OZELLIKLERI_ACILIR_KAPANIR_PLANI.md`
- `VARYANT_OZELLIKLERI_V2_PLANI.md`
- `VARYANT_TABLO_SIRALAMA_KAYDEDIYOR_PLANI.md`
- `VARYANT_YONETIMI_PLANI.md`
- `VEGA_PANELAPI_BULGULARI_VE_PLAN.md`
- `VERCEL_GORSEL_VE_BOT_LIMIT_PLANI.md` (kapatıldı 2026-10-13: A–D uygulandı, E'deki `unoptimized` modu kalıcı; Pro + R2 sonrası kullanıcı kararı)
- `YAPIM_ASAMASINDA_SAYFASI_YENIDEN_TASARIM_PLANI.md`
