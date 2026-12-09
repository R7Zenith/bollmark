# Ana sayfa: Yılsonu Edit videosu, yerleştirme önerisi

9 Aralık 2026. Bu belge yalnız inceleme ve öneridir; kod yazılmadı, veritabanına dokunulmadı.

## Videolar (hazır, `out/`)

| Dosya | Ölçü | Süre | Boyut |
|---|---|---|---|
| yilsonu-edit-16x9-anasayfa.mp4 | 1920×1080 | 11,4 sn | 2,8 MB |
| yilsonu-edit-9x16-anasayfa.mp4 | 1080×1920 | 11,4 sn | 2,6 MB |
| yilsonu-edit-{16x9,9x16}-anasayfa-poster.webp / .jpg | ilk kare | | 145–150 KB (webp), 265–270 KB (jpg) |

Videolar H.264 High, yuv420p, faststart, ses izi yok. Kapanış kartı yok; sonda geri çekilerek ilk kareye dönüyor, döngü dikişsiz. Posterler ilk karenin aynısı, bu yüzden poster → video geçişinde sıçrama olmaz.

## 1. Mevcut durum (incelenen dosyalar)

- `src/app/(site)/page.tsx`: hero `HomeHero`. **Yılsonu aktifken hero'nun üstünde** `YilsonuAnasayfaBandi` var (gece mavisi, "Yılsonu İndirimi", geri sayım, "Alışverişe başla"). Yani hero sayfanın en üstünde değil, bu bandın altında.
- `components/home/home-hero.tsx`: slaytları tarayıcı saatiyle `visibleSlides` ile seçiyor. DB slaytları `HomeSlideView` ile, Kalp Topla ise koddan gelen bir sistem slaytı olarak basılıyor.
- `components/home/home-slide.tsx`: iki tür var, `IMAGE_ONLY` (tıklanabilir görsel) ve `TEXT_OVERLAY` (görsel + HTML başlık/buton). Görsel `<picture>` ile basılıyor (md altı mobil, üstü masaüstü dosyası). İlk slayt `fetchPriority="high"` ile LCP adayı. Yükseklik `min-h-svh`, görsel `object-cover`.
- `components/home/hero-carousel.tsx`: Embla, her slayt sabit 6 sn. Oklar dikey ortada ve kenarda, noktalar altta ortada. "Hareketi azalt" kontrolü kullanıcı isteğiyle bilerek yok (9 Kasım). Tek slayt kalırsa kontrolsüz statik hero gibi davranıyor.
- Admin "Anasayfa Banner'ları" (`admin/bannerlar`, `HomeSlide` modeli): yalnız görsel alanları var (`desktopImageUrl`, `mobileImageUrl`). **Video alanı yok.** `kind` alanı serbest metin (`IMAGE_ONLY | TEXT_OVERLAY | KALP_TOPLA`).
- Sitede `<video>` kullanılan bir yer yok. CSP başlığı yok, yani video için ek izin gerekmiyor. `sw.js` videoya dokunmuyor.

**Sonuç: hero slaytı video desteklemiyor.**

## 2. Önerilen en sade çözüm (veritabanı şeması değişmez)

Kalp Topla'daki "koddan gelen sistem slaytı" yaklaşımının bir benzeri, ama DB satırı da gerekmiyor:

1. Yeni bir bileşen `components/home/hero-yilsonu-video.tsx` (client). `HomeHero` içinde `useYilsonu().active` doğruysa **ilk slayt** olarak eklenir. Kampanya 31 Aralık 23:59'da bitince bant ve şeritle aynı saatte kendiliğinden kaybolur. Panelden açma/kapama yapılamaz; bu bilinçli, çünkü bant da öyle çalışıyor.
2. Dosyalar `public/anasayfa/yilsonu/` altına konur (4 dosya, toplam ~6 MB). Yerelde R2 yazma anahtarı olmadığı için public yolu en kolayı.
3. Slaytın yapısı:
   - Altta `<picture>`: md altında 9:16 poster, üstünde 16:9 poster (webp), `fetchPriority="high"`. Mevcut `SlidePicture` ile aynı mantık; ilk boyamada LCP öğesi bu görsel olur.
   - Üstte `<video muted loop playsInline autoPlay preload="metadata" poster=…>`. Kaynak, mount'tan sonra `matchMedia("(min-width: 768px)")` ile seçilir. Böylece yalnız ekrana uyan dosya iner; `<source media>` desteğine güvenilmez. Video `playing` olayında görünür hale gelir; poster ile ilk kare aynı olduğu için geçiş fark edilmez.
   - `prefers-reduced-motion: reduce` ise `<video>` hiç basılmaz, yalnız poster kalır (brief'teki istek). Not: carousel'in kendisi kullanıcı kararıyla bu tercihe bakmıyor, ona dokunulmaz.
   - Slaytın tamamı bir bağlantı (`IMAGE_ONLY` gibi), `aria-label="Yılsonu İndirimi: tüm ürünlerde net %40"`. Hedefi senin kararın: `/urunler` (bandın "Alışverişe başla"sı ile aynı) ya da `/yilsonu-indirimi`.
   - Video slaytı aktif değilken (`useHeroSlideActive()` false) duraklatılır, aktif olunca baştan oynar.
4. Carousel süresi: slaytlar 6 sn'de geçiyor, video ise 11,4 sn. Önerim: `HeroCarousel`'a slayt başına süre desteği eklemek (video slaytı için 11,4 sn, döngü bir kez tam oynar). İstenmezse 6 sn'de geçer; video yarıda kesilir ama çirkin durmaz.

## 3. Slaytın başlığı ve butonu video yazısıyla çakışır mı?

- Video slaytında HTML başlık/buton **olmayacak** (yazı zaten videonun içinde). Bu yüzden çakışma yok.
- Carousel kontrolleri: noktalar ve durdur düğmesi altta ortada, videonun alt satırı ise dikey ortada, çakışmıyor. Masaüstü okları kenarda dikey ortada; yazı ekranın %27–73'ü arasında, oklar yalnız fotoğrafların üstüne düşüyor.
- Saydam header: Yılsonu bandı hero'nun üstünde olduğu için header videonun üstüne binmiyor.
- **İçerik tekrarı:** bant "Yılsonu İndirimi, tüm ürünlerde %40" diyor, hemen altında video "NET %40" diyor. Bu bir karar konusu; bkz. 6. bölüm.

## 4. Kırpma riski (dikkat)

Hero `min-h-svh` + `object-cover` olduğu için video, ekran oranına göre kırpılır:

- **Mobil:** telefonlarda görünür alan genelde 9:19,5 civarı (oran 0,44–0,50), video ise 0,5625. Yanlardan %6–11 kesilir. Videodaki "NET %40" genişliğin ~%85'ini kaplıyor, dar telefonlarda **"N" ve "0" harflerinin kenarı kesilebilir.**
  Öneri: mobil ana sayfa videosunu yazı ~%20 küçültülmüş olarak yeniden render etmek (196 → ~160 px; görüntünün geri kalanı aynı). Bu, Remotion'da tek bir değer değişikliği ve onayına bağlı.
- **Masaüstü:** 16:9'dan geniş ekranlarda (ör. 1920×950) üstten ve alttan ~%5'er kesilir. Üçlü karelerde saç ucu kırpılabilir; yazı ve ürünler etkilenmez. Kabul edilebilir; istenirse `object-position: 50% 30%` ile kesim alta kaydırılabilir.

## 5. Sayfa hızı (LCP)

- LCP öğesi poster görseli olur (webp 145–150 KB). Bugünkü ilk slayt görseliyle aynı sınıfta, `fetchPriority="high"`.
- Mobilde Yılsonu bandı hero'nun üstünde ve büyük metin içeriyor; LCP büyük olasılıkla zaten bu bant. Video ekranın altında kalabilir.
- Video (2,6–2,8 MB) `preload="metadata"` ile başlar, autoplay olunca iner. LCP'yi bekletmez ama mobil veride ilk açılışta ~2,7 MB ek indirme demek. İsteğe bağlı iyileştirme: video, slayt görünür olunca (IntersectionObserver) yüklensin, `navigator.connection.saveData` açıksa yalnız poster gösterilsin.
- ISR/önbellek etkisi yok: dosyalar statik ve sayfa HTML'ine yalnız yolları girer.

## 6. Veritabanı şeması

**Önerilen çözümde şema değişmiyor, veri satırı da eklenmiyor.**

Panelden yönetilebilir bir video slaytı istenirse (açma/kapama, sıra, kendi video dosyasını yükleme) `HomeSlide`'a `desktopVideoUrl` / `mobileVideoUrl` gibi alanlar gerekir. Bu bir **şema değişikliği**; prod ve local aynı Neon veritabanı olduğu için bu öneride yapılmıyor. Ayrıca açık onay gerekir. Ara yol: `kind = "YILSONU_VIDEO"` değeriyle Kalp Topla gibi bir sistem satırı. `kind` serbest metin olduğu için şema değişmez, ama prod veritabanına bir satır eklemek gerekir; bunu da ayrı onaya bırakıyorum.

## 7. Karar bekleyenler

1. Slaytın tıklayınca gideceği yer: `/urunler` mi, `/yilsonu-indirimi` mi?
2. Mobil videoda yazı ~%20 küçültülerek yeniden render edilsin mi? (Önerim: evet.)
3. Video slaytı 11,4 sn mi kalsın (carousel'a slayt başına süre), yoksa 6 sn'de mi geçsin?
4. Bant ile video aynı mesajı veriyor: ikisi de kalsın mı?
5. Uygulama, önerilen sade yolla (koddan sistem slaytı, şema yok) yapılsın mı?
