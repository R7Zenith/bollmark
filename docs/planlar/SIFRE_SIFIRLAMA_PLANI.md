# Müşteri şifre sıfırlama planı

Tarih: 2026-12-04. Yalnız müşteri hesapları; admin/personel girişine dokunulmaz.

## 1. Mevcut durum (inceleme)

- **Giriş/kayıt:** `src/lib/customer-auth.ts`, NextAuth v4 Credentials, ayrı çerez `musteri-oturum-token`, `/api/musteri-auth`. Kayıt `POST /api/musteri-kayit`.
- **Şifre:** bcryptjs, maliyet 10. Kural yalnız "en az 8 karakter": sunucuda `z.string().min(8)`, formda `minLength={8}`. İki yerde ayrı yazılmış.
- **Oturum:** JWT (veritabanında oturum tablosu yok). Tek tek oturum silinemez. Bu yüzden "tüm oturumları kapat" için müşteriye bir şifre değişim zamanı eklenir, JWT'deki değer bununla karşılaştırılır.
- **E-posta:** `sendMail()` (Resend) + `src/lib/email/layout.ts` (`renderEmail`, `emailSiteUrl()`). Yerelde `MAIL_DEV_REDIRECT` var: tüm e-postalar test adresine gider, konuda asıl alıcı yazar.
- `sendMail` müşteri e-postalarının HTML'ini `EmailLog`a (admin > Giden Mailler, 30 gün) yazıyor; sıfırlama linki de orada görünür. Kullanıcı kararı (2026-12-04): paneli yalnız site sahibi kullanıyor, gizleme yapılmaz.
- **Benzer akış:** e-posta doğrulama (`src/lib/kalp-topla/email-verification.ts`): 32 bayt token, DB'de SHA-256, tek kullanım. Aynı desen kullanılacak.
- **Rate limit:** Ortak altyapı yok. Mevcut yöntem: DB'de son N dakikadaki satırları saymak (`api/iletisim`, IP tuzlu SHA-256). Aynı yöntem kullanılacak.
- **Audit log:** `logAudit()` → `AuditLog` (actorEmail, actorRole, action, targetType, targetId, detail).
- **Şifresiz hesap:** Yok. Müşteri yalnız `api/musteri-kayit` ile oluşuyor, `passwordHash` zorunlu. Canlı DB'de 116 müşterinin hepsinde bcrypt hash var, sosyal/telefon girişi yok. Tüm e-postalar zaten küçük harf ve boşluksuz.
- **Analitik:** Clarity her sayfada, GA4 ve Meta Pixel rızaya bağlı. Üçü de sayfa URL'sini kaydeder.
- **Sitemap:** Elle oluşturulan liste. Yeni sayfalar oraya eklenmezse girmez.

## 2. Akış

1. Giriş sayfasındaki ölü "Şifremi Unuttum" linki → `/sifremi-unuttum`.
2. `/sifremi-unuttum`: e-posta → `POST /api/sifre-sifirlama/istek`. Yanıt kayıtlı/kayıtsız için her zaman aynı. Token üretimi ve e-posta `after()` ile yanıttan sonra yapılır, böylece yanıt süresinden de kayıt durumu anlaşılmaz.
3. E-posta linki: `emailSiteUrl()/sifre-sifirla?token=...`
4. `src/proxy.ts`, `?token=` ile gelen isteği token'ı kısa ömürlü httpOnly çereze alıp `/sifre-sifirla`ya (parametresiz) yönlendirir. Böylece token içeren sayfa hiç çizilmez; Clarity/GA4/Meta token'ı göremez. Yönlendirme ve sayfa `Referrer-Policy: no-referrer` taşır.
5. `/sifre-sifirla`: çerezdeki token geçerliyse "yeni şifre + tekrar" formu, değilse açıklama + "Yeni bağlantı iste".
6. `POST /api/sifre-sifirlama/yeni-sifre`: token'ı tek kullanımlık olarak tüketir, şifreyi günceller, oturumları geçersiz kılar, çerezi siler, "şifren değiştirildi" e-postasını gönderir.
7. Yönlendirme: `/hesap/giris?sifre=guncellendi` → "Şifren güncellendi, yeni şifrenle giriş yapabilirsin."

## 3. Güvenlik

- Token: `randomBytes(32)`, DB'de yalnız SHA-256. 1 saat geçerli, tek kullanım (koşullu `updateMany`, eşzamanlı iki istekten biri kazanır).
- Yeni istek → aynı müşterinin kullanılmamış eski token'ları kullanılmış sayılır. Başarılı sıfırlamada da kalan token'lar kapanır.
- Oturumlar: `Customer.passwordChangedAt`. Girişte JWT'ye yazılır. Her oturum okumasında DB'deki değerle karşılaştırılır, farklıysa oturum geçersiz olur (kullanıcı çıkış yapmış sayılır). Bedeli: oturum okunan her istekte birincil anahtarla tek kolonluk bir sorgu.
- Rate limit (`PasswordResetRequest` tablosundan sayım): aynı e-posta 15 dk'da 3, aynı IP 15 dk'da 10. Sınır kayıtlı/kayıtsız e-postada aynı çalışır, yani bilgi sızdırmaz. E-posta ve IP tuzlu SHA-256 olarak saklanır, ham hali saklanmaz.
- Şifre kuralı: `src/lib/password-rules.ts` tek kaynak olur. Kayıt API'si, kayıt formu ve sıfırlama aynı kodu kullanır.
- Sayfalar `noindex`, sitemap'te yok. E-posta alanı Clarity'de maskeli.
- Audit log: `CUSTOMER_PASSWORD_RESET_REQUESTED` (yalnız kayıtlı hesapta, hedef Customer) ve `CUSTOMER_PASSWORD_RESET`. Token yazılmaz. actorRole `CUSTOMER`.
- Development'ta sıfırlama linki terminale yazılır (`NODE_ENV === "development"` koşulu; production'da yazılmaz).

## 4. Veritabanı (yalnız ekleme, onay bekliyor)

```sql
ALTER TABLE "Customer" ADD COLUMN "passwordChangedAt" TIMESTAMP(3);

CREATE TABLE "PasswordResetToken" (
  "id" TEXT NOT NULL, "customerId" TEXT NOT NULL, "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL, "usedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");
CREATE INDEX "PasswordResetToken_customerId_idx" ON "PasswordResetToken"("customerId");

CREATE TABLE "PasswordResetRequest" (
  "id" TEXT NOT NULL, "emailHash" TEXT NOT NULL, "ipHash" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PasswordResetRequest_pkey" PRIMARY KEY ("id"));
CREATE INDEX "PasswordResetRequest_emailHash_createdAt_idx" ON "PasswordResetRequest"("emailHash", "createdAt");
CREATE INDEX "PasswordResetRequest_ipHash_createdAt_idx" ON "PasswordResetRequest"("ipHash", "createdAt");
```

Uygulama: `prisma/migrations/20261204000000_sifre_sifirlama/migration.sql`, `prisma db execute --file` ile uygulanır, ardından `migrate diff` boş olmalı (projedeki düzen). Eski satırlar: günlük temizlik cron'unda 7 günden eski sıfırlama satırları silinir.

## 5. Dosyalar

- Yeni: `src/lib/password-rules.ts`, `src/lib/password-reset.ts`, `src/lib/email/password-reset-emails.ts`, `src/app/(site)/sifremi-unuttum/*`, `src/app/(site)/sifre-sifirla/*`, `src/app/(site)/api/sifre-sifirlama/{istek,yeni-sifre}/route.ts`.
- Değişen: `prisma/schema.prisma`, `src/lib/customer-auth.ts` (oturum kontrolü), `src/types/next-auth.d.ts`, `src/proxy.ts`, `next.config.mjs` (Referrer-Policy), `src/lib/mail.ts` (log'da gizleme), `src/lib/email/log.ts` (yeni tür), `api/musteri-kayit/route.ts` + giriş sayfası (ortak şifre kuralı, link, başarı mesajı), temizlik cron'u.

## 6. Admin/personel

Bu işte dokunulmadı. Mevcut durumda admin, personelin şifresini Personel ekranından yeniden atayabiliyor; herkes kendi şifresini Ayarlar'dan (eski şifreyle) değiştirebiliyor. Personel az olduğu için e-postalı akış şart değil. Tek risk: ADMIN şifresini unutursa uygulama içinden kurtarma yolu yok, DB'den elle yapılır. İstenirse ayrı iş olarak ele alınabilir.

## 7. Uygulama sırası notu

`customer-auth.ts` her oturum okumasında `passwordChangedAt` kolonunu okuyor. Bu yüzden canlıya çıkışta migration koddan **önce** uygulanmış olmalı; aksi halde müşteri oturumları açılmaz.
