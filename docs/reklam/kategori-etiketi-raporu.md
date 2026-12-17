# Meta katalog akışı: kategori etiketi (custom_label_2) raporu

Tarih: 2026-12-17. Kaynak: localhost `/feed/meta.xml` çıktısı (canlıyla aynı Neon veritabanı).

Amaç: Meta katalog reklam şablonunda ürünün kategorisini göstermek.

## İstisna: SWEATSHIRT

Türkçe büyük harf kuralı (`toLocaleUpperCase("tr-TR")`) her `i` harfini `İ` yapar ve "Sweatshirt"i `SWEATSHİRT` olarak yazar. Kelime İngilizce olduğu için istisna eklendi; etiket `SWEATSHIRT` olarak çıkıyor (22 ürün, 169 varyant).

## Değişen dosyalar

- `src/lib/merchant-feed.ts`: Meta formatında her `<item>`'a `<g:custom_label_2>` eklendi. Değer, `product_type`'ın " > " ile ayrılan son parçasının büyük harfli hâli. `product_type` boşsa alan yazılmaz. Dosyanın başındaki açıklama da güncellendi.
- `docs/reklam/kategori-etiketi-raporu.md`: bu rapor.

Veritabanı şeması değişmedi.

## Değerler ve sayılar

Ürün = farklı `item_group_id`. Varyant = akıştaki `<item>` satırı.

| custom_label_2 | Ürün | Varyant | Stokta varyant | product_type |
|---|---:|---:|---:|---|
| TAKI & BİJUTERİ | 91 | 125 | 102 | Kadın > Aksesuar > Takı & Bijuteri |
| GÖMLEK | 42 | 241 | 165 | Erkek > Gömlek, Kadın > Gömlek |
| PANTOLON | 41 | 233 | 141 | Erkek > Pantolon, Kadın > Pantolon |
| TİŞÖRT | 40 | 243 | 123 | Erkek > Tişört, Kadın > Tişört |
| ELBİSE | 32 | 157 | 102 | Kadın > Elbise |
| KOT PANTOLON | 29 | 245 | 173 | Erkek > Kot Pantolon, Kadın > Kot Pantolon |
| İÇ GİYİM | 26 | 122 | 122 | Kadın > İç Giyim |
| CEKET | 24 | 124 | 102 | Erkek > Ceket, Kadın > Ceket |
| PARFÜM | 23 | 23 | 22 | Erkek > Aksesuar > Parfüm, Kadın > Aksesuar > Parfüm |
| SWEATSHIRT | 22 | 169 | 101 | Erkek > Sweatshirt, Kadın > Sweatshirt |
| ÇORAP | 21 | 29 | 26 | Kadın > Aksesuar > Çorap, Unisex > Aksesuar > Çorap |
| MONT & KABAN | 20 | 127 | 87 | Erkek > Mont & Kaban, Erkek Çocuk > Mont & Kaban, Kadın > Mont & Kaban, Kız Çocuk > Mont & Kaban |
| AYAKKABI | 18 | 208 | 173 | Erkek > Aksesuar > Ayakkabı, Kadın > Aksesuar > Ayakkabı |
| BLUZ | 17 | 109 | 68 | Kadın > Bluz |
| MAYO & BİKİNİ | 17 | 77 | 43 | Kadın > Mayo & Bikini |
| ETEK | 16 | 76 | 49 | Kadın > Etek |
| ŞORT | 16 | 86 | 49 | Erkek > Şort, Kadın > Şort |
| KAZAK & SÜVETER | 14 | 59 | 26 | Kadın > Kazak & Süveter |
| KEMER | 13 | 42 | 33 | Erkek > Aksesuar > Kemer, Kadın > Aksesuar > Kemer |
| ÇANTA | 10 | 30 | 15 | Kadın > Aksesuar > Çanta |
| ŞAPKA & BERE | 10 | 11 | 11 | Kadın > Aksesuar > Şapka & Bere, Unisex > Aksesuar > Şapka & Bere |
| YELEK | 9 | 44 | 25 | Kadın > Yelek |
| AKSESUAR | 8 | 8 | 6 | Kadın > Aksesuar |
| EŞOFMAN ALTI | 8 | 68 | 25 | Erkek > Eşofman Altı, Kadın > Eşofman Altı |
| ŞAL & ATKI | 8 | 10 | 10 | Kadın > Aksesuar > Şal & Atkı |
| HIRKA | 4 | 19 | 11 | Kadın > Hırka |
| SIRT ÇANTASI | 4 | 9 | 8 | Unisex > Aksesuar > Sırt Çantası |
| BOXER | 3 | 12 | 12 | Erkek > Boxer |
| CROP | 1 | 3 | 3 | Kadın > Crop |
| TAKIM | 1 | 4 | 3 | Kadın > Takım |
| TRENÇKOT | 1 | 6 | 4 | Kadın > Trençkot |
| **Toplam (31 değer)** | **589** | **2.719** | **1.840** | |

`AKSESUAR` etiketli 8 ürün doğrudan ana "Aksesuar" kategorisinde, alt kategorileri yok.

## Kontroller

- **Kural:** 2.719 satırın hepsinde etiket, `product_type`'ın son parçasıyla uyuşuyor (Sweatshirt istisnası dahil). Bir ürünün tüm varyantları aynı etiketi alıyor.
- **Boş product_type:** Şu an akışta böyle ürün yok; bu durum gerçek veriyle denenemedi.
- **Türkçe karakterler:** İ, Ş, Ç, Ü, Ö doğru çıkıyor, bozuk karakter yok. Ğ hiçbir kategori adının son parçasında geçmediği için akışta görülmedi.
- **XML:** İki akış da katı bir XML ayrıştırıcıdan (.NET `XmlDocument`) hatasız geçti.
- **Google akışı:** Değişiklik öncesi ve sonrası çıktı birebir aynı.
- **Meta akışının kalanı:** `custom_label_2` çıkarıldığında önceki çıktıyla birebir aynı; `custom_label_1` değişmedi, `custom_label_0` kullanılmıyor.
- **TypeScript:** Tip denetimi hatasız.
