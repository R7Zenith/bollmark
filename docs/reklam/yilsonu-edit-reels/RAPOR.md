# Yılsonu İndirimi — Edit Reels videosu (14 sn)

Tarih: 9 Aralık 2026. Remotion ile yapıldı; siteden ayrı bir proje (kendi package.json'u var). Kurulum `fiyat-dusuyor-reels` örnek alınarak yapıldı. Veritabanına dokunulmadı.

## Kullanılan fotoğraflar (yalnız `fotolar/`, hepsi PNG 1024×1536)

| Foto | Ürün | Poz |
|---|---|---|
| 1 / 2 | 1 · Kadın, kırmızı şişme mont | boydan / yakın |
| 3 / 4 | 2 · Kadın, bej kaban + kareli etek | boydan / yakın (bel altı) |
| 5 / 6 | 3 · Kadın, bordo straplez elbise | boydan / yakın |
| 7 / 8 | 4 · Kadın, lacivert baskılı kazak | boydan / yakın |
| 9 / 10 | 5 · Erkek, siyah polar ceket | boydan / yakın |
| 11 / 12 | 6 · Erkek, gri kapüşonlu mont | boydan / yakın |
| 13 / 14 | 7 · Erkek, kareli gömlek | boydan / yakın |
| 15 / 16 | 8 · Erkek, gri palto | boydan / yakın (bel altı) |

## Akış

- 0–2,2 sn: 4×4 ızgara, ince beyaz kenarlı basılı kâğıt görünümünde. Ekranı kaplıyor: 9:16'da yanlardan, 4:5'te üstten ve alttan hafif taşıyor; aralar 10 px. Eğim hafif (±0,8–2,6°), %80 ihtimalle bir öncekinin ters yönünde.
- Değişimler olabildiğince yavaş: her hücre 2,2 sn içinde 1–2 kez değişiyor (aralık 1,1–1,6 sn). Toplam 20 değişim var ve hiçbiri aynı karede değil. Seed 20261231.
- Fotoğraf seçimi bütün ızgaraya bakılarak yapılıyor. Açılışta 16 fotoğrafın her biri bir kez var. Aynı ürünün pozları hiçbir anda komşu hücrelere (çapraz dahil) düşmüyor; bir fotoğraf ızgarada en fazla 2 kez görünüyor.
- 2,2–2,8 sn: kamera ızgaranın 3. satırındaki hücreye yaklaşıyor; fotoğraf düzleşip tam ekran oluyor.
- 2,8–10,8 sn: 4 fotoğraf, her biri 2 sn, sert kesmeyle, yakınlaşma yok. Sıra: 3 (bej kaban, K), 14 (kareli gömlek, E), 1 (kırmızı mont, K), 15 (palto, E). 4 farklı ürün, kadın ve erkek sırayla.
- Sabit yazı: "NET %40" (Cormorant Garamond Light, düz rakam) ve "TÜM ÜRÜNLERDE · 31 ARALIK'A KADAR" (Inter Medium).
- 10,8–14 sn (3,2 sn): kırık beyaz zemin, büyük siyah logo (sitenin public/logo.png'si), "%40 İNDİRİM" (Jost Medium, kırmızı #C8102E), BOLLMARK.COM ve küçük harflerle "1.500 TL ve üzeri siparişte kargo ücretsiz".

### Kullanıcı düzeltmeleri (9 Aralık)

- Izgara kareleri büyütüldü, eğimler hafifletildi (ilk istekte ±20° idi), değişimler yavaşlatıldı (ilk istekte 0,15–0,35 sn idi) ve yan yana tekrarlar engellendi.
- Tam ekran akış 16 fotoğraftan 4 fotoğrafa indi, her biri 0,5 sn yerine 2 sn; %3 yakınlaşma kaldırıldı.
- Kapanışta yeşil zemin, "İndirim sonrası" ifadesi ve ince serif kaldırıldı. Logo büyüdü ve siyah oldu, "%40 İNDİRİM" Jost ile yazıldı. Kapanış uzatıldığı için video 14 sn.
- Fotoğraf değişim sesleri ("şak", ardından sayfa çevirme) kötü duyulduğu için tamamen kaldırıldı.
- Kapanıştaki darbe + çan ("dong") kalıp ses olduğu için kaldırıldı. Önceki videolardaki ritim ve akor dizisi de bırakıldı; yerine bu videoya özel yeni bir parça yazıldı. "%40 İNDİRİM" kırmızı yapıldı.

## Ses (kodla üretildi, dışarıdan ses dosyası yok)

- Müzikli sürüm: bu video için sıfırdan yazılmış özgün parça; önceki videoların müziği kullanılmadı. 120 BPM, Fa majör, bölümleri görüntüye oturuyor:
  - 0–2,2 sn (ızgara): davulsuz, kalimba/marimba tınılı FM pluck ostinatosu.
  - 2,2–2,8 sn (yaklaşma): yükselen pluck koşusu.
  - 2,8–10,8 sn (ürünler): kırık deep-house groove'u (senkoplu kick, yankılı parmak şıklatma, swing'li shaker, sub bas, elektrik piyano vuruşları). Fmaj7 → Em7 → Dm7 → Cmaj7; her fotoğrafa (2 sn) bir akor düşüyor, kesmeler ölçü başına oturuyor.
  - 10,8–14 sn (kapanış): ritim duruyor; elektrik piyanoda Fmaj9 ve yavaşlayan bir pluck arpeji yankıyla sönüyor. Darbe ya da "dong" yok.
  - -14,0 LUFS, tepe -2,7 dBTP.
- Sessiz sürümler ses izi olmadan çıkıyor (Meta'da müzik eklenebilsin diye). İlk istekteki "yalnız şak sesleri" sürümü, efekt kaldırıldığı için tamamen sessiz.
- Müzik dinlenerek kontrol edilmedi.

## Komutlar (bu klasörde)

```
npm install
npm run hazirla   # fotolar/ -> public/foto-N.jpg, fontlar (Cormorant, Inter, Jost) -> public/
npm run ses       # public/ses-muzik.wav
npm run studio    # http://localhost:3101 (Onizleme/GuvenliAlan9x16: kılavuz çizgili)
npm run render    # 4 MP4 + 4 kapak JPG -> out/
```

## Dosyalar

- src/plan.ts (zamanlama, seed, ızgara seçimi, akış sırası, kırpma odakları), src/Edit.tsx, src/Root.tsx
- scripts/hazirla.mjs, scripts/ses-uret.mjs, scripts/render.mjs
- onizleme/*.jpg: onay için alınan kareler
- Çıktılar (9 Aralık render'ı, hepsi 30 fps, 14,0 sn, H.264; kapaklar 0. kare, 16 fotoğraflı ızgara):
  - out/yilsonu-edit-9x16.mp4: 1080×1920, AAC müzikli, 3,6 MB
  - out/yilsonu-edit-4x5.mp4: 1080×1350, AAC müzikli, 2,7 MB
  - out/yilsonu-edit-9x16-sessiz.mp4: 1080×1920, ses izi yok, 3,3 MB
  - out/yilsonu-edit-4x5-sessiz.mp4: 1080×1350, ses izi yok, 2,3 MB
  - out/yilsonu-edit-{9x16,4x5}{,-sessiz}-kapak.jpg

## Açık sorular / notlar

- 4:5'te 2:3 fotoğraf ekranı kaplarken yüksekliğin ~%17'si kırpılıyor. Boydan pozlarda baş korunuyor, kırpılan kısım alttan (ayak/ayakkabı) gidiyor. Hem kaplayıp hem de hiçbir yeri kesmemek bu oranda mümkün değil.
- 9:16'da yanlardan ~%8'er kırpılıyor; modeller tamamen görünüyor.
- Fotoğraflar 1024×1536; 9:16 tam ekranda ~1,25 kat büyütülüyor, telefonda fark edilmez ama tam keskin değil.
- Kapanıştaki kargo notu ("1.500 TL ve üzeri siparişte kargo ücretsiz") kullanıcının "böyle renderla" onayıyla kaldı; istenirse çıkarılabilir.
- 4:5 kırpması da aynı onayla olduğu gibi bırakıldı.
- Açık bej zeminlerde beyaz ince yazının okunurluğu, istendiği gibi yalnız hafif gölgeyle sağlanıyor. Daha güçlü okunurluk istenirse hafif bir koyulaştırma eklenebilir.

## 16:9 sürümü ve ana sayfa döngüleri (9 Aralık, 2. iş)

Mevcut 9:16 / 4:5 kompozisyonları ve çıktıları değişmedi. Değişiklikten önce ve sonra alınan karelerle kontrol edildi; ızgara render'ı kendi içinde de bit düzeyinde deterministik değil, ama görsel olarak aynı.

Kullanıcı kararları: eğim mevcut hafif değerde (±0,8–2,6°), tempo 2 sn, metin "31 ARALIK'A KADAR", kapanış mevcut kırık beyaz kart. Brief'teki ±20°, 0,5 sn, "23:59" ve zümrüt kapanış uygulanmadı.

- **YilsonuEdit16x9** (1920×1080, müzikli, 14 sn, mevcut müzik aynen oturuyor):
  - Izgara 8×3: 2:3 hücreler ekranı kaplıyor. 8×2 ekranı kaplamıyor; karşılaştırma için `Onizleme/Yatay8x2` kompozisyonu var.
  - Izgara planı `src/plan-yatay.ts` dosyasında: aynı tohum, aynı kurallar, ayrı üreteç (plan.ts'nin dizisi değişmiyor).
  - Yakınlaşma, hedef hücreyi ilk üçlünün ortasına indiriyor.
  - Akış 4 kare × 2 sn; her karede yan yana 3 foto (~635×1080, 7 px kırık beyaz boşluk). Her karede 3 farklı ürün, cinsiyet K-E-K / E-K-E sırayla, 12 yuvada foto tekrarı yok.
  - Yazı 210 / 31 px, tam ortada.
- **Anasayfa16x9 / Anasayfa9x16** (sessiz, kapanışsız, 342 kare = 11,4 sn):
  - Kapanış yerine yakınlaşmanın tersi: son foto, 0. karedeki ızgarada bulunduğu hücreye 18 karede (aynı eğri) geri çekiliyor. Son kare ilk kareden bir adım önce olduğu için döngü dikişsiz (MP4'ün ilk ve son karesi karşılaştırılarak kontrol edildi).
  - Mobil (9:16) akışı kullanıcı isteğiyle 4 × 2 sn yerine 8 ürün × 1 sn, tek tam ekran foto (`src/plan-mobil.ts`). 8 ürünün her biri bir kez, K/E sırayla. Arada denenen 2×2 düzen kullanıcı istemediği için kaldırıldı.
- Kod: `Edit.tsx`'e `yatay`, `dongu`, `mobil` seçenekleri eklendi; varsayılanlarla eski davranış aynı. Yeni kompozisyonlar `Root.tsx`'te.
- Render: `npm run render:anasayfa` (`scripts/render-anasayfa.mjs`).
  - Ana sayfa videoları önce CRF 12 ile ara dosya olarak alınıyor, sonra libx264 slow ile yeniden kodlanıyor: yuv420p (TV aralığı, bt709), High profil, faststart, ses yok. CRF 22'den başlıyor, 4 MB altına inene kadar artırılıyor (ikisi de ilk denemede altında kaldı).
  - Posterler 0. kare, JPG ve WebP.

### Çıktılar

- out/yilsonu-edit-16x9.mp4: 1920×1080, AAC müzikli, kapanışlı, 14,0 sn, 3,9 MB (+ yilsonu-edit-16x9-kapak.jpg)
- out/yilsonu-edit-16x9-anasayfa.mp4: 1920×1080, sessiz, döngü, 11,4 sn, 2,8 MB
- out/yilsonu-edit-9x16-anasayfa.mp4: 1080×1920, sessiz, döngü, 11,4 sn, 2,6 MB
- out/yilsonu-edit-{16x9,9x16}-anasayfa-poster.{jpg,webp}
- onizleme/16x9-*.jpg, onizleme/9x16-mobil-*.jpg: onay kareleri

### Notlar

- `out/` .gitignore'da; önceki çıktılar gibi bunlar da commit'e `git add -f` ile alınmalı.
- 16:9'da yazı yan fotoğraflara taşıyor, ince boşluk çizgileri harflerin içinden geçiyor (kullanıcı bu haliyle onayladı).
- Mobil ana sayfada ekran 9:16'dan darsa (çoğu telefon) "NET %40"ın kenarları kesilebilir; bkz. ANASAYFA-VIDEO-PLANI.md 4. bölüm.
- Ana sayfaya yerleştirme önerisi: ANASAYFA-VIDEO-PLANI.md.

## Siteye yerleştirme (9 Aralık, kullanıcı kararlarıyla)

- Kararlar: tıklayınca /urunler açılsın; yeniden render yok; kampanya aktifken hero'da yalnız video olsun; %40 bandı dar bir şeride dönsün.
- `public/anasayfa/yilsonu/`: iki ana sayfa videosu ve iki WebP poster (~5,9 MB).
- `src/components/home/hero-yilsonu-video.tsx` (yeni):
  - Ekranda önce `<picture>` poster gösteriliyor; video kaynağı mount'tan sonra 768 px kırılımına göre seçiliyor.
  - Video muted, loop, playsInline, autoPlay; poster oynamaya başlayınca solarak videoya geçiyor.
  - "Hareketi azalt" tercihine bakılmıyor, video her durumda oynuyor (kullanıcı isteği).
  - Slaytın tamamı /urunler bağlantısı. Pencere yüksekliği 80svh: video oranı aynı, üstten/alttan kırpılır (kullanıcı isteği).
- `home-hero.tsx`: `useYilsonu().active` iken yalnız bu slayt; diğer slaytlar ve carousel kontrolleri gösterilmiyor.
- `yilsonu/vitrin.tsx` → `YilsonuAnasayfaBandi`:
  - Tek satırlık şerit: başlık, "sepette %40 · bitiş" ve "Alışverişe başla"; masaüstünde ek olarak "Kampanya koşulları".
  - Büyük mühür, geri sayım ve çerçeve kaldırıldı.
  - Üstteki 112 px'lik pay (40 px şerit + 72 px saydam header) aynen korundu.
- Veritabanı şeması ve verisi değişmedi.
- tsc ve eslint temiz. Tarayıcıda kullanıcı kontrol edecek.
- Kullanılmayan kalanlar: `YilsonuMuhur`'un `xl` boyutu, `stamp` seçeneği ve globals.css'teki `.yilsonu-stamp` artık kullanılmıyor (silinmedi).
