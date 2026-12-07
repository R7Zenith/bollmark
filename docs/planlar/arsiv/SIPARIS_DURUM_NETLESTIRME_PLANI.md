Durum: uygulandı (2026-12-07), push edildi. Ek: sipariş listesine ürün fotoğraflı "Ürün Bilgileri" sütunu (bkz. docs/gunluk/2026-12.md)

# Sipariş Durumlarını Panelde Netleştirme Planı

**Amaç:** Admin panelde (Genel Bakış + Siparişler) tek bakışta şunu ayırt etmek:
hangi sipariş **yeni** (ödendi, henüz bakılmadı), hangisi **görüldü / hazırlanacak**,
hangisi **kargoda**, hangisi **teslim edildi**, hangisi **ödeme ekranında yarım kaldı**.
Ödemesi tamamlanmamış siparişler "yeni sipariş" gibi görünmesin, sayılara karışmasın.

Kapsam: yalnız admin panel. Müşteri tarafı, iyzico akışı ve e-postalar değişmez
(tek küçük istisna: ödeme onaylanınca `viewedAt` sıfırlanır, bkz. 3.4).
**Şema değişikliği yok**, `prisma db push` gerekmez.

---

## 1. Mevcut durum (kodda doğrulandı)

| Yer | Bugün ne yapıyor | Sorun |
|---|---|---|
| `src/app/(site)/api/orders/route.ts` | Sipariş, iyzico ekranı açılmadan **önce** `status=PENDING_PAYMENT`, `paymentStatus=UNPAID` olarak DB'ye yazılıyor. | Müşteri ödeme ekranından geri dönse de kayıt panelde duruyor (bu doğru, sepet/kupon için gerekli). |
| `orders-table.tsx` ve `admin/page.tsx` "Son Siparişler" | `viewedAt === null` ise **yeşil "YENİ SİPARİŞ"** rozeti. Ödenip ödenmediğine bakmıyor. | Ödenmemiş, hatta süresi dolup iptal olmuş siparişler de "YENİ SİPARİŞ" görünüyor. **Şikâyetin kök nedeni bu.** |
| `orders-table.tsx` kolonlar | "Ödeme Durumu" başlıklı kolon aslında `order.status`'u (Hazırlanıyor/Kargolandı vb.) gösteriyor; yanında ayrıca "Ödeme" (`paymentStatus`) ve "Kargo Durumu" kolonları var. | Aynı satırda 3–4 rozet, başlık yanlış, "Ödendi" ve "Teslim Edildi" aynı yeşil, "Hazırlanıyor" ve "Kargolandı" aynı mavi. |
| `lib/order-query.ts` sekmeler | Tümü / Ödenmedi / Açık / Kapatıldı. | Süresi dolup iptal olan ödenmemiş siparişler "Kapatıldı"da teslim edilenlerle karışıyor. "Yeni" ya da "Kargoda" sekmesi yok. |
| `orders-filters.tsx` | "Tüm ödeme durumları" açılır listesi aslında `order.status` filtreliyor. | Etiket yanıltıcı. |
| `admin/page.tsx` Genel Bakış | "Toplam Sipariş", aylık sipariş, 30 gün grafiği **ödenmemiş + iptal** siparişleri de sayıyor. "Ödeme Bekleyen" kartı var. | Sayılar şişik; yapılacak iş (yeni / hazırlanacak) görünmüyor. |
| `lib/order-stats.ts` | Siparişler sayfası özet kartı "Siparişler" sayısı da ödenmemişleri sayıyor. | Aynı şişme. |
| `admin/layout.tsx` sidebar rozeti | Siparişler rozeti yalnız `needsAttention` sayısı. | Yeni sipariş geldiğini menüden anlamak mümkün değil. |
| `siparisler/[id]/page.tsx` | Detay açılınca `viewedAt` doluyor ("görüldü"). | Ödenmemiş sipariş açılıp sonra müşteri tekrar deneyip öderse, sipariş "görüldü" kalıyor ve hiç "yeni" görünmüyor. |
| E-posta | `notifyAdminNewOrder` yalnız ödeme onaylanınca (`reconcile.ts`) gidiyor. | **Sorun yok**, dokunulmayacak. |

Not: Ödeme ve kargo için ayrı rozetler zaten var (eski plandaki karar uygulanmış). Sorun rozet eksikliği değil, **fazla ve çakışan rozet** + "yeni" mantığının ödemeye bakmaması.

---

## 2. Önerilen çözüm: tek "Aşama" rozeti

Her sipariş için mevcut alanlardan (`status`, `paymentStatus`, `paidAt`, `viewedAt`, `shipment.status`) **tek bir aşama** türetilir. Listede bu aşama tek, büyük, renkli rozet olarak gösterilir. Ödeme ve kargo ayrıntısı rozetin altında küçük gri metin olur.

| Aşama (kod) | Etiket | Renk | Kural (öncelik sırasıyla) |
|---|---|---|---|
| `KONTROL` | Ödeme incelemede | mor | `paymentStatus = REVIEW` |
| `IPTAL_IADE` | İptal / İade | kırmızı (soluk) | `status ∈ {REFUNDED}` veya `paymentStatus = REFUNDED` veya (`status = CANCELLED` ve `paidAt` dolu) |
| `ODEME_YARIM` | Ödeme yarım kaldı | gri, soluk satır | (`status = CANCELLED` ve `paidAt` boş) veya (`status = PENDING_PAYMENT` ve `paymentStatus = FAILED`) veya (`status = PENDING_PAYMENT` ve `paymentExpiresAt` geçmiş) |
| `ODEME_BEKLIYOR` | Ödeme bekliyor | gri çerçeveli + saat ikonu | `status = PENDING_PAYMENT` (kalan tüm durumlar) |
| `TESLIM` | Teslim edildi | soluk yeşil | `status = DELIVERED` veya `shipment.status = TESLIM_EDILDI` |
| `KARGODA` | Kargoda | mavi (indigo) | `status = SHIPPED` veya `shipment.status ∈ {KARGOYA_VERILDI, DAGITIMDA}` |
| `YENI` | ● Yeni | **dolu zümrüt yeşili, beyaz yazı**, satır açık yeşil zemin + sol kenar çizgisi | `status = PAID` ve `viewedAt` boş |
| `HAZIRLANACAK` | Hazırlanacak | turuncu/amber | kalan ödenmiş siparişler (`PAID` görüldü, `PREPARING`) |

`needsAttention` aşama değildir: mevcut küçük kırmızı **"Dikkat"** rozeti aşamanın yanında kalmaya devam eder.

Rozet altındaki küçük metin örnekleri: "Ödendi · Kargo yok", "Ödendi · Yurtiçi 1234567", "Süresi doldu, 2 saat önce", "Kart reddedildi".

Tablonun üstünde tek satır **renk açıklaması** (lejant): ● Yeni · Hazırlanacak · Kargoda · Teslim edildi · Ödeme bekliyor · Ödeme yarım kaldı.

---

## 3. Değişiklikler

### 3.1 Ortak mantık: `src/lib/order-stage.ts` (yeni)
- `OrderStage` tipi, `orderStageLabel`, `orderStageTone`, `orderStageHint` (alt metin).
- `getOrderStage(order)` saf fonksiyon (yukarıdaki tablo, aynı öncelik sırası).
- `orderStageWhere(stage): Prisma.OrderWhereInput` aynı kuralların Prisma karşılığı (sekme sayıları ve filtre için). Aşamalar birbirini dışlamalı.
- `PAID_ORDER_WHERE` = "gerçek sipariş" tanımı (ödenmiş; `ODEME_BEKLIYOR` ve `ODEME_YARIM` hariç). Dashboard ve özet kartları bunu kullanır.
- `src/lib/order-stage.test.ts`: her aşama için örnek sipariş, öncelik çakışmaları (ör. CANCELLED+paidAt → IPTAL_IADE, CANCELLED+paidAt yok → ODEME_YARIM, REVIEW her şeyin önünde).

### 3.2 Rozet tonları: `components/admin/badge.tsx`
Yeni tonlar ekle (mevcutları bozma): `emerald-solid`, `amber`, `indigo`, `purple`, `outline`. Rozete opsiyonel `icon` ve `dot` prop'u.

### 3.3 Siparişler sayfası
- **Sekmeler** (`lib/order-query.ts`, `orders-tabs.tsx`): **Yeni · Hazırlanacak · Kargoda · Teslim edildi · Ödenmeyen · İptal/İade · Tümü**. Her sekmede sayı rozeti; "Yeni" sayısı >0 ise zümrüt yeşili. "Ödenmeyen" sekmesi `ODEME_BEKLIYOR + ODEME_YARIM`'ı birlikte gösterir; içinde iki küçük alt filtre ("Bekleyen" / "Yarım kalan").
- **"Tümü" artık ödenmemişleri içermez** (yalnız gerçek siparişler + `KONTROL`). Sayfa varsayılan sekmesi "Tümü" kalır.
- Eski URL'ler bozulmasın: `sekme=odenmedi → odenmeyen`, `acik → tumu`, `kapatildi → teslim`.
- **Tablo** (`orders-table.tsx`): "Ödeme Durumu", "Ödeme", "Kargo Durumu" kolonları kaldırılır, yerine tek **"Aşama"** kolonu (rozet + alt metin + gerekirse "Dikkat"). Satır stili: `YENI` açık yeşil zemin + kalın sipariş no; `ODEME_*` satırları `opacity-60`. `DataTable`'da satır sınıfı desteği yoksa opsiyonel `getRowClassName` prop'u eklenir (diğer tabloları etkilemeden).
- **Toplu işlemler**: "Görüldü olarak işaretle" ve "Yeni olarak işaretle (okunmadı)" eklenir (`/api/admin/siparisler/bulk`). Toplu durum değişikliği yapılan siparişlerde `viewedAt` de dolar.
- **Filtre** (`orders-filters.tsx`): yanıltıcı "Tüm ödeme durumları" listesi kaldırılır (sekmeler bu işi yapıyor); kargo filtresi kalır. `durum` parametresi URL'de çalışmaya devam eder (geriye uyumluluk).
- **Özet kartı** (`lib/order-stats.ts`): "Siparişler" sayısı `PAID_ORDER_WHERE` ile.
- **CSV dışa aktarma** yeni sekme mantığıyla tutarlı kalmalı (aynı `buildOrdersWhere`).

### 3.4 "Görüldü" mantığı
- Detay sayfası: `viewedAt` **yalnız ödenmiş** siparişte doldurulur (ödenmemiş sipariş açılınca "görüldü" sayılmaz).
- Detay sayfası başlığına aşama rozeti + "Yeni olarak işaretle" küçük düğmesi.
- `lib/payment/orders/reconcile.ts`: sipariş `PAID`'e geçtiği anda (`late` değilse) `viewedAt: null` yazılır. Böylece önce ödenmemişken açılan, sonra ödenen sipariş yine "Yeni" düşer. Sıfır tutarlı sipariş yolunda (`status: "PAID"` yapılan `updateMany`) da aynısı.

### 3.5 Genel Bakış (dashboard, `admin/page.tsx`)
- En üstte **4 iş kartı** (tıklanınca ilgili sekmeye gider):
  1. **Yeni sipariş** (`YENI` sayısı) — >0 ise zümrüt kenarlık ve vurgu
  2. **Hazırlanacak**
  3. **Kargoda**
  4. **Ödemesi yarım kalan (son 7 gün)** — soluk/gri, bilgi amaçlı
- Altında mevcut kartlar: Ciro, Bu ay sipariş (yalnız ödenmiş), Toplam ürün. "Ödeme Bekleyen" kartı kaldırılır (4. iş kartı yerini alır).
- "Toplam Sipariş", aylık karşılaştırma ve **30 gün grafiği** yalnız ödenmiş siparişleri sayar (`PAID_ORDER_WHERE`).
- **Son Siparişler**: yalnız ödenmiş siparişler, aşama rozetiyle. Listenin altına tek satır: "Son 24 saatte 3 ödeme yarım kaldı →" (Ödenmeyen sekmesine link; 0 ise gizli).

### 3.6 Sidebar rozeti (`admin/layout.tsx`, `admin-shell.tsx`, `sidebar.tsx`)
- Siparişler menüsünde **yeşil sayı = yeni (görülmemiş, ödenmiş) sipariş**. `needsAttention` > 0 ise yanında küçük kırmızı nokta/sayı. Ödenmemiş siparişler hiçbir rozete girmez.

---

## 4. Kabul kriterleri (localhost'ta kontrol)
1. Ödeme ekranına gidip geri dönülen bir test siparişi: listede "Yeni" **değil**, gri "Ödeme bekliyor"; Ödenmeyen sekmesinde; dashboard'daki yeni sayısına ve sidebar rozetine **girmiyor**.
2. Süresi dolup iptal olan ödenmemiş sipariş: "Ödeme yarım kaldı", İptal/İade sekmesinde değil.
3. Ödenmiş ve hiç açılmamış sipariş: zümrüt "● Yeni", yeşil satır; detay açılınca "Hazırlanacak"a döner, sidebar sayısı düşer.
4. Kargoya verilen sipariş "Kargoda", teslim edilen "Teslim edildi".
5. Dashboard kartları sekmelere doğru linkliyor, sayılar sekme sayılarıyla aynı.
6. `npm test`, `npm run lint`, `npx tsc --noEmit` temiz.

---

## 5. Claude Code prompt'u

Aşağıdaki metni Claude Code'a olduğu gibi yapıştırın.

```
docs/planlar/SIPARIS_DURUM_NETLESTIRME_PLANI.md dosyasını baştan sona oku ve uygula.

Kurallar:
- Yüklü skill'leri kullan (işe uygun olanları önce listele, uygula; özellikle Next.js/React/UI ve kod inceleme skill'leri). AGENTS.md ve karpathy-guidelines.md'ye uy; bu Next.js sürümüne özgü API'ler için node_modules/next/dist/docs/ altına bak.
- Önce planın 1. bölümündeki tespitleri koda bakarak doğrula. Plandan farklı bir şey bulursan (ör. DataTable'da satır sınıfı zaten varsa, bulk "Ödendi" yolu paidAt yazmıyorsa) uygulamadan önce bana kısaca söyle ve en makul çözümle devam et.
- Şema değişikliği YOK; prisma db push çalıştırma.
- Sıra: 3.1 order-stage.ts + test → 3.2 rozet tonları → 3.3 Siparişler sayfası → 3.4 görüldü mantığı + reconcile → 3.5 dashboard → 3.6 sidebar.
- Bitince: npm test, npm run lint, npx tsc --noEmit çalıştır; hataları düzelt.
- Sonra npm run dev ile localhost'u aç (çalışıyorsa yeniden başlatma) ve bana kontrol için şu adresleri ver: /admin, /admin/siparisler, /admin/siparisler?sekme=yeni, /admin/siparisler?sekme=odenmeyen. Mümkünse ekran görüntüsü al. Planın 4. bölümündeki kabul kriterlerini tek tek kontrol edip sonucu yaz. Test için ödemesi yarım kalmış bir sipariş yoksa localhost'ta sepete ürün ekleyip iyzico ekranından geri dönerek bir tane oluştur.
- Burada DUR ve onayımı bekle. Commit atma.
- Ben "yerel commit at" dediğimde: önce DEPLOY_STATUS.md'yi güncelle (yapılanlar, değişen dosyalar, kalan işler; "Açık işler" tablosu dahil) ve docs/planlar/README.md tablosuna bu planın durumunu yaz, planın ilk satırını "Durum: uygulandı (tarih), push bekliyor" yap; SONRA tek bir yerel commit at.
- Ben açıkça söylemeden git push YAPMA, Vercel'e deploy etme.
```
