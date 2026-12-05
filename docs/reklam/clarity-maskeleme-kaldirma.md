# Clarity maskelerinin kaldırılması (2026-12-05)

**Kullanıcı kararı:** Clarity kayıtlarında kredi kartı dışında hiçbir şey maskelenmeyecek (KVKK riski kullanıcı tarafından bilerek kabul edildi). Clarity panelinde maskeleme modu "Relaxed" yapıldı. Koddaki `data-clarity-mask="True"` öznitelikleri panel ayarını geçersiz kıldığı için kaldırıldı.

## Kaldırılan maskeler

| Dosya | Bölüm |
|---|---|
| `src/app/(site)/odeme/checkout-form.tsx` | Teslimat bölümünün tamamı (kayıtlı adresler, e-posta, ad soyad, telefon, adres, il, ilçe, posta kodu, sipariş notu) |
| `src/components/loyalty-field.tsx` | Ödemedeki puan satırında üye adı |
| `src/app/(site)/hesap/(auth)/giris/page.tsx` | Giriş: e-posta, şifre. Kayıt: ad, e-posta, telefon, şifre (6 girdi) |
| `src/app/(site)/hesap/(auth)/dogrulama-bekleniyor/page.tsx` | Maskeli e-posta metni |
| `src/app/(site)/hesap/(panel)/layout.tsx` | Hesabım panelinin tamamı |
| `src/app/(site)/siparis-durumu/page.tsx` | Sipariş no ve e-posta girdileri, sonuç bölümünün tamamı |
| `src/app/(site)/odeme/tesekkurler/page.tsx` | Sipariş numarası (2 yer) |
| `src/app/(site)/odeme/basarisiz/page.tsx` | Sipariş numarası |
| `src/app/(site)/sifremi-unuttum/forgot-password-form.tsx` | E-posta girdisi |
| `src/app/(site)/sifre-sifirla/reset-password-form.tsx` | Yeni şifre ve tekrar girdileri |
| `src/components/site-header.tsx` | Mobil menüde üye adı |

Toplam 20 öznitelik, 11 dosya. `data-clarity-unmask` eklenmedi.

Yorumlar: `checkout-form.tsx` ve `hesap/(panel)/layout.tsx` içindeki "maskeli" yorumları "maskesiz (kullanıcı kararı)" olarak güncellendi. `src/lib/clarity.ts` başındaki yorum yeni durumu anlatıyor ve ileride sitede kart formu eklenirse o bölümün `data-clarity-mask="True"` ile maskelenmesi gerektiğini söylüyor.

## Kart bilgisi kontrolü

**Kart bilgisi sitede girilmiyor, Clarity göremez.**
- Ödeme, iyzico'nun kendi sayfasına yönlendirmeyle yapılıyor: `checkout-form.tsx` ve `retry-payment-button.tsx`, `paymentPageUrl` adresine `window.location.href` ile gidiyor (`lib/payment/orders/initialize.ts`).
- Sitede kart numarası, son kullanma tarihi veya CVV alanı yok; gömülü iyzico formu ya da iframe yok. Tarayıcıda `/odeme` sayfasında `cc-*` otomatik doldurma alanı ve iframe sayısı 0.
- Kart geçen tek yer `admin/sanal-pos` (test kartları listesi). Admin tarafında Clarity yüklenmiyor.

## Değişmeyenler
Clarity'nin rızadan bağımsız yüklenmesi, olaylar (`sepete_ekle`, `sepeti_gor`, `odeme_baslat`, `odeme_bilgisi`, `satin_alma`), kampanya etiketi ve şifre sıfırlama token'ının adresten temizlenmesi (`src/proxy.ts`) aynen duruyor. Admin'e Clarity eklenmedi. Veritabanı: değişiklik yok.

## Doğrulama (localhost:3000, `npm run dev`)
- `src` altında `data-clarity-mask` özniteliği kalmadı (yalnız `lib/clarity.ts` yorumunda geçiyor).
- Tarayıcıda `[data-clarity-mask]` sayısı 0: `/odeme` (sepette ürünle, Teslimat formunun 8 alanı görünür), `/hesap/giris` (giriş ve kayıt sekmeleri), `/siparis-durumu`, `/sifremi-unuttum`, `/odeme/tesekkurler`, `/odeme/basarisiz`.
- Hesabım paneli: oturum gerektirdiği için tarayıcıda açılamadı (`/hesap` girişe yönlendiriyor; hesap açmak veritabanına yazar). Panel kodda kontrol edildi, öznitelik kaldırıldı.
- Ödeme testinde sepete ürün eklendi; misafir sepetini veritabanına yazan `/api/sepet/misafir` isteği tarayıcıda engellendi, yerel sepet sonra temizlendi.
- `tsc --noEmit` temiz, `npm test` 310/310.
