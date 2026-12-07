# Fiyat düşüyor - Yılsonu İndirimi Reels videosu

Tarih: 7 Aralık 2026. Remotion ile, siteden ayrı proje (kendi package.json'u).

## Ürünler (fiyatlar veritabanından, src/lib/yilsonu.ts ile)

| Kod | Ad | Liste fiyatı | Sepette %40 | Ürün sayfası |
|---|---|---|---|---|
| 7WAK00027EW | Cepli Düğmeli Uzun Kollu Kruvaze Uzun Kaşe Kaban | 4.390 TL | 2.634 TL | https://bollmark.com/urunler/cepli-d--meli-uzun-kollu-kruvaze-uzun-ka-e-kaban |
| SATEEN 2365-6641 | Bedene Oturan Kadife Ceket | 2.790 TL | 1.674 TL | https://bollmark.com/urunler/bedene-oturan-kadife-ceket |
| PANAMA X 627-01 B | Dar Paça Kot Pantolon - Panama X | 1.390 TL | 834 TL | https://bollmark.com/urunler/panama-x-627-01-b-pantolon |
| SA26LE052 | ILLIONIS Erkek Ayakkabı | 3.190 TL | 1.914 TL | https://bollmark.com/urunler/illionis-erkek-ayakkabı |

- "Ayakkabılarda %20" otomatik kampanyası video günü kapalıydı; ayakkabı da liste fiyatından net %40.
- Kazak (7WAL90205IT) fotoğraftaki renk ürünle uyuşmadığı için çıkarıldı, yerine Sateen kadife ceket.

## Komutlar (bu klasörde)

```
npm install
npm run urunler   # DB'den YALNIZ OKUR: fiyat + ana fotoğraf -> src/urunler.json, public/urun-*.webp
npm run ses       # telifsiz sesi sentezler -> public/muzik.wav (~-14 LUFS)
npm run studio    # http://localhost:3100 (GuvenliAlan9x16 / GuvenliAlan4x5: kılavuzlu önizleme, render edilmez)
npm run render    # iki MP4 + 2. saniyeden kapak JPG
```

## Dosyalar

- out/fiyat-dusuyor-9x16.mp4 (1080x1920, 30 fps, 14,0 sn, H.264 + AAC, 5,0 MB)
- out/fiyat-dusuyor-4x5.mp4 (1080x1350, 30 fps, 14,0 sn, H.264 + AAC, 3,8 MB)
- out/fiyat-dusuyor-9x16-kapak.jpg, out/fiyat-dusuyor-4x5-kapak.jpg (60. kare = 2,0 sn)

## Notlar

- Logo: sitenin kendi logosu (public/logo-white.png, ®), girişte ve kapanışta. "Claude outputs" klasöründeki SVG logo bize ait olmadığı için kullanılmadı.
- 9:16'da ürün kartı güvenli alanın tamamını kullanıyor; daha büyük fotoğraf için kart alttaki 670 px'lik alana taşmalı.

## Kontroller

- Türkçe harfler (İ, Ş, Ğ, Ü, Ö, Ç) Bebas Neue ile doğru basılıyor (latin-ext dosyası yüklü).
- Sayacın son hâli sitedeki `formatExactPrice` yazımıyla birebir; uyuşmazsa render hata verir.
- Yazılar, fiyatlar ve kartlar güvenli alanın içinde (9:16: üst 270, alt 670, yan 65 px; 4:5: kenarlardan %6).
- 4:5'te fotoğraflar kesilmiyor (object-fit: contain).
- Ses: ölçülen -14,2 LUFS, tepe -2,7 dBTP. Ses kodla üretildi, dinlenerek kontrol edilmedi.
