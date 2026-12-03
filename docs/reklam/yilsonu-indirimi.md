# Yılsonu İndirimi: tüm ürünlerde net %40 (2026-12-03)

Durum: kod localhost'ta hazır, **commit ve push yok**. Kampanya kod canlıya çıkınca başlamaz; yalnız `/admin/yilsonu-indirimi`'de "Aktif Et" ile başlar, bitişte (varsayılan 31.12.2026 23:59, İstanbul) ya da "Kampanyayı Durdur" ile kapanır.

## Veritabanı (kullanıcı onaylı, 2026-12-03)

- Yeni boş tablo `YilsonuSettings` (`id`, `active`, `startedAt`, `endsAt`, `updatedByEmail`, `updatedAt`). `prisma/migrations/20261203000000_yilsonu_indirimi/migration.sql` ile `prisma db execute` üzerinden eklendi; `migrate diff` boş.
- **Satır yazılmadı.** Satır olmadığında kampanya kapalıdır. Satırı yalnız panel düğmeleri yazar ve bu düğmeler yalnız Vercel'de çalışır. Localhost'ta basılırsa "yerelden değiştirilemez" uyarısı çıkar.
- Sipariş alanları önceden vardı: `OrderItem.campaignOriginalUnitCents`, `campaignLabel` ("Yılsonu İndirimi"), `Order.campaignDiscountCents`.

## Nasıl çalışıyor

- Muhteşem Kasım altyapısı yeniden kullanıldı. Yılsonu durumu, layout'taki kampanya penceresine (`EfsaneWindow.yilsonu`) eklendi. Böylece Kalp Topla arası, hero, şerit, Clarity ve sepet aynı yoldan çalışıyor.
- `priceCart`: aktifken her adet `güncel satış fiyatı × 0,60` (kuruşlu, ...90'a çekilmez). Atama biçimi Muhteşem Kasım'ınkiyle aynı; sipariş satırları ve iyzico sepeti bu satırlardan kurulur.
- Kampanya süresince kupon kodu, kombin ve puan kapalı. Kalp kuponuyla birleşmez, müşteri için avantajlı olan uygulanır. Kalp Topla ara verir (yeni kalp yok, barlar korunur) ve kampanya bitince ya da durdurulunca kendiliğinden devam eder.
- Kargo eşiği (1.500 TL) indirim sonrası tutara göre hesaplanır; altında kargo 150 TL.
- Kampanya müşteri sepetteyken başlar ya da biterse, sipariş rotası ekrandaki indirimle sunucudaki indirimi karşılaştırır. Fark varsa `PRICE_CHANGED` döner, sepet yeni fiyatla yenilenir.
- Aktif Et, Durdur ve bitiş değişikliğinde vitrinin layout'u, `/yilsonu-indirimi`, `/feed/meta.xml` ve `/feed/google.xml` hemen yenilenir (revalidate). Bitiş anında tarayıcı saatiyle dakika içinde kapanır.
- **"Ayakkabılarda %20" otomatik kampanyası açık.** %40 o indirimli fiyattan hesaplanır, yani ayakkabıda toplam indirim %52 olur (ör. 2.690 → 2.152 → 1.291,20 TL). Bu, talimattaki "indirimli fiyattan" kuralıdır. Önceki "kampanya liste fiyatından" kuralı bu kampanyada uygulanmadı.

## Sitede (yalnız aktifken)

Görsel kimlik (kullanıcı geri bildirimi, 2026-12-03: "Muhteşem Kasım'la aynı, yaratıcı değil"): gece mavisi `#1B2A4A`, şampanya altını `#E8C77A`, altın kenar `#C9A24A`. Tek imza öğesi yuvarlak **%40 mührü** (`components/yilsonu/muhur.tsx`): şampanya zemin, kesikli "pul" halkası, −10° eğik. Kartta küçük, ürün fotoğrafında büyük, anasayfa bandında dev boyutta kullanılıyor.

- Mühür yüzeyi metalik altın degrade, çevresinde sıcak parıltı; yüzeyinden 5 saniyede bir ince ışık şeridi geçiyor (`globals.css` `.yilsonu-muhur`).
- Kampanya fontu **Anton** (`font-campaign`, `next/font`, latin-ext): bant başlığı, bant alt satırı ve fiyat satırı.
- Ürün kartı: "%40 İndirim" yazılı rozet yerine sol üstte yuvarlak mühür; "Yeni" ve "Son X Adet" kutuları mührün altında, sola yaslı ve alt alta. Fiyat bölümünde üstte ana fiyat (üstü çizili), altında indirim kırmızısıyla (`#EF2D2D`) Anton yazılı "SEPETTE %40 İNDİRİM" (altı çizili) ve yanında aynı boyutta yeni fiyat. Dar mobil kartlarda fiyat alt satıra iniyor. Arama ve "kombini tamamla" bölümlerinde fiyat eski biçimde: indirimli fiyat ve üstü çizili eski fiyat.
- Üst sabit şerit 40 px, kalın; masaüstünde "Yılsonu İndirimi: tüm ürünlerde sepette %40 indirim · 31 Aralık 23:59'a kadar", mobilde "Sepette %40 indirim · 31 Aralık 23:59'a kadar". Nabız atan altın nokta ve üzerinden 5 sn'de bir geçen ışık. Header/katalog/arama/Kalp şeridi ofsetleri `data-yilsonu-serit` ile 40 px'e göre. Anasayfadaki kayan güven şeridi kampanya süresince gece mavisi/altın Yılsonu şeridine dönüşüyor. Koşullar sayfasında "net %40" ifadesi kalıyor.
- Ürün sayfası: ilk fotoğrafın sol üst köşesinde büyük mühür (mobil galeri ve masaüstü ızgara); bilgi panelindeki yazılı indirim rozeti kampanya süresince gizli. Fiyat düzeni kartla aynı ("SEPETTE %40 İNDİRİM" + yeni fiyat, 26 px), "KDV dahildir" altında.
- Üst şerit: gece mavisi zemin ve altın alt çizgi, metin "Yılsonu İndirimi: tüm ürünlerde net %40 · 31 Aralık 23:59'a kadar" (tarih panelden gelir); `/yilsonu-indirimi`'ye bağlantı.
- Anasayfa bandı: gece mavisi zemin ve ince altın çerçeve. Solda Anton ile büyük harf "YILSONU İNDİRİMİ" başlığı, altında şampanya renginde "TÜM ÜRÜNLERDE SEPETTE %40 İNDİRİM", geri sayım, şampanya renkli "Alışverişe başla" düğmesi; sağda (mobilde üstte) sayfa açılışında bir kez "basılan" dev mühür.
- Kalp Topla: kampanya aktifken hiçbir bilgilendirme yok. "Ara verdi" notu kaldırıldı; şerit, menü bağlantısı, kart kalpleri ve hero slaytı zaten gizleniyordu. Sepette Kalp kuponu olan üyenin kupon kutusu ve "avantajlı olan uygulandı" notu kalıyor, çünkü bunlar gerçek fiyatı açıklıyor.
- Sepet, çekmece ve ödeme özetinde "Yılsonu İndirimi −X TL" satırı ve satır başına fiyat.
- `/yilsonu-indirimi` koşullar sayfası. Kapalıyken yalnız "Kampanya şu anda aktif değil." yazar.
- Akışlar: `g:price` = indirimden önceki fiyat, `g:sale_price` = %40'lı fiyat, `g:sale_price_effective_date` = başlangıç/bitiş (+03:00). JSON-LD fiyatı indirimli, `priceValidUntil` bitiş günü.
- Meta Pixel ve GA4 değerleri indirimli gider (satın alma zaten sipariş satırından gidiyordu). Clarity'de `kampanya=yilsonu-indirimi` etiketi.
- Muhteşem Kasım'dan kalan iz: slaytların, bandın ve ayarların bitiş tarihi 29 Kasım (DB'den okundu), sitede görünmüyorlar. Admin sipariş detayındaki sabit "Muhteşem Kasım indirimi" yazısı artık etikete göre değişiyor.

## Yasal fiyat kontrolü

Fiyat geçmişi **okunamıyor**: ürün düzenleme, toplu fiyat ve Excel içe aktarım fiyat değişikliğini denetim kaydına ya da başka bir kayda yazmıyor. Panel bunu kırmızı uyarıyla açıkça söylüyor ve düğmeyi engellemiyor. Son 10 günde fiyat artışı olmadığı aktif etmeden önce elle doğrulanmalı. Yeniden başlatmada "yeni indirim dönemi" uyarısı gösteriliyor.

## Admin sayfası

Durum kartında Kapalı, Aktif ya da Süresi doldu görünür; aktifken başlangıç ve kalan süre de gösterilir. Yeşil "Aktif Et" ve kırmızı "Kampanyayı Durdur" düğmeleri sayfa içi onay penceresiyle çalışır. Bitiş tarihi alanı geçmiş tarihi kabul etmez. Ayrıca yasal kontrol ve canlı sonuçlar bölümleri var: sipariş sayısı, ciro, indirim ve ortalama sepet. Sonuçlar ödemesi alınmış, satırında "Yılsonu İndirimi" etiketi olan siparişlerden hesaplanır. Denetim kaydı eylemleri: `YILSONU_AKTIF_EDILDI`, `YILSONU_DURDURULDU`, `YILSONU_BITIS_DEGISTI` (eski → yeni değer).

## Yerel test modu

`.env.local`: `YILSONU_TEST_START` / `YILSONU_TEST_END`. Kampanya yalnız o makinede aktif görünür, veritabanına yazılmaz; Vercel ve production derlemesi bu değişkenleri yok sayar. Şu an 03.12 – 31.12 olarak açık; iş bitince silinecek.

## Testler

- `src/lib/yilsonu.test.ts`: 13 test, hepsi geçti. Kapsadığı durumlar: kampanya kapalı, tek ürün, 2 ürün, zaten indirimli ürün, kuruşlu sonuç, eşiğin altı ve üstü, durdurma, bitişin geçmesi, sepetteyken başlama/bitme, Kalp arası, sipariş satırı.
- Tüm paket: 310/310 geçti. `tsc` temiz; lint'te yalnız önceden var olan bir uyarı kaldı.
- `scripts/yilsonu-fiyat-testi.ts`: gerçek ürünlerle salt okuma `priceCart` testi, 15/15 geçti. Kapsadığı durumlar: kapalı, tek ürün, 2 ürün, sale fiyatlı çanta, otomatik %20'li ayakkabı, kuruş, kargo eşiği, kupon/puan/kombin kapalı, durdurma, bitiş, sepetteyken başlama, Kalp kuponu %70 (Kalp kazanır) ve %30 (%40 kazanır, sahte kupon).
- Localhost (test modu): `/`, `/urunler`, ürün sayfası, `/yilsonu-indirimi` ve akışlar 200 döndü. JSON-LD ve akış fiyatları doğru.

## Ekran görüntüleri

`docs/reklam/yilsonu-indirimi/`: **yalnız kampanya kapalı** hâlinin görüntüleri (`kapali-*`, 390 ve 1440 px, 16 adet): admin, onay penceresi, anasayfa, ürün listesi, ürün, sepet, ödeme ve koşullar. Aktif hâlin görüntüleri kullanıcı isteğiyle alınmadı. Görüntü alınırken misafir sepet senkronu ve yazan bütün istekler engellendi.

## Bilinen eksikler

- Fiyat geçmişi kaydı yok (yasal kontrol elle yapılacak).
- Sepete ekleme ve sepet görüntüleme olaylarında satır fiyatı liste fiyatıdır; otomatik %20'li ayakkabıda olay değeri liste × 0,60 gider, gerçek ödeme ise ×0,8×0,6. Bu fark kampanyadan önce de vardı (otomatik kampanya olaylara yansımıyordu).
- Ürün sayfaları ve akışlar ISR'da: Aktif Et ve Durdur hemen yeniler, ama bitiş anında akış ve JSON-LD en geç 1 saat eski kalabilir. `sale_price_effective_date` ve `priceValidUntil` bunu karşılıyor. Vitrin tarayıcı saatiyle dakika içinde kapanıyor.
- Gerçek iyzico ödemesi denenmedi (ortak veritabanına sipariş yazar).
- `.env.local`'de Muhteşem Kasım'dan kalan `EFSANE_CUMA_TEST_*` hâlâ duruyor (süresi geçti, etkisiz).
- Localhost'ta misafir sepeti doluyken her sayfada bir hydration uyarısı çıkıyor: header'daki sepet sayısı rozeti sunucuda 0, tarayıcıda localStorage'daki adet. Yılsonu'ndan bağımsız, önceden var olan davranış; dokunulmadı.
- Yeni tasarımın aktif hâl görüntüleri `docs/reklam/`'a kaydedilmedi (kullanıcı ekran görüntüsü adımını geçti).
- Commit'ten önce DEPLOY_STATUS.md güncellenecek.
