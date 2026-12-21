# Pora — Uygulama Planı ve Ekran Haritası

## 1. Proje Özeti ve Expo Go Uyumluluk Kararı

**Pora (Clinical INCI AI)**, cilt bakım ürünlerinin INCI (uluslararası kozmetik içerik) listelerini analiz ederek gözenek tıkayıcı (*comedogenic*), fungal akne tetikleyici (*Malassezia*) ve tahriş edici bileşenleri kullanıcının cilt profiline göre işaretleyen modern bir Android ve iOS mobil uygulamasıdır.

### Teknik Tercihler
- **Çatı:** Expo SDK 58 + React Native 0.88 + TypeScript (strict mode)
- **Tasarım Dili:** Koyu orman yeşili (`#0D2B20`), sıcak krem arka plan (`#F8F7F2`), zümrüt yeşili vurgu (`#2D8C6A`), mercan risk rengi (`#E45E3E`) ve kehribar fungal akne uyarı rengi (`#D98A2B`) ile klinik ama modern bir görünüm.
- **Dil Politikası:** Dokümantasyon (`PLAN.md`, `README.md`) Türkçedir; uygulama içi arayüz metinleri ve buton etiketleri paylaşılan Pora tasarım taslaklarına sadık kalınarak İngilizce, içerik adları ise evrensel INCI formatındadır.

### Neden Ekstra Yerel Cihaz Eklentisi Eklenmedi?
Aşama 1 sürümünde `expo-camera`, `expo-notifications`, `expo-location` gibi özel native build (Development Build) gerektirebilecek eklentiler bilinçli olarak **eklenmemiştir**. Bunun amacı, uygulamanın herhangi bir native derleme veya kurulum uğraşı olmadan doğrudan App Store / Google Play üzerindeki **standart Expo Go** uygulamasıyla QR kod okutularak anında açılabilmesidir. Gerçek zamanlı kamera etiket okuma özelliği, Aşama 1'de etkileşimli ve animasyonlu **simüle Auto-OCR etiket önizlemesi** + **gerçek manuel INCI listesi yapıştırma** ile karşılanır.

---

## 2. Aşama 1 — Bu Sürümde Kodlanan 2 Temel Ekran

Bu ilk sürümde yalnızca aşağıdaki **2 temel ekran** (ve bunların içindeki satır içi detay/filtre pencereleri) eksiksiz olarak kodlanmıştır.

### Ekran 1: Ana Ekran (`HomeScreen` — `Scan Ingredients`)
Kullanıcının ürün içeriğini incelediği, örnek etiketler arasında geçiş yaptığı veya kendi kopyaladığı INCI listesini yapıştırıp analizi başlattığı başlangıç ekranıdır.

| Öğe / Buton | Konum | Tıklanınca / Etkileşimde Ne Olur? |
|---|---|---|
| **`• X ingredients detected` sayacı** | Sağ üst başlık alanı | Seçili veya yapıştırılan INCI metnindeki geçerli bileşen sayısını canlı olarak gösterir (salt bilgi göstergesidir). |
| **`Scan label` sekmesi** | Üst mod seçici (sol) | Kamera eklentisi gerektirmeyen, tarama çizgisi animasyonlu simüle **Auto-OCR etiket önizleme** moduna geçer. İçerik listesinde gözenek tıkayıcı, fungal akne tetikleyici, tahriş edici ve faydalı aktifler aktif cilt profiline göre anlık renkli vurgulanır. |
| **`Paste manually` sekmesi** | Üst mod seçici (sağ) | Kullanıcının Sephora, Ulta veya marka web sitelerinden kopyaladığı herhangi bir INCI içerik listesini yapıştırıp düzenleyebileceği metin giriş modunu açar. |
| **Örnek Ürün Chipleri** (`Daily Moisturizer`, `Niacinamide Serum`, `Cleansing Oil`, `Barrier Gel Cream`) | Etiket önizleme kartının altı (`Scan label` modu) | Seçilen örnek ürünün adını, hacim/kategori bilgisini ve INCI içerik listesini yükler. Sağ üstteki bileşen sayacını ve etiket üzerindeki renkli risk vurgularını anında günceller. |
| **Ürün Adı Alanı** (`Product name`) | Manuel kartın üst kısmı (`Paste manually` modu) | Analiz sonuç ekranında başlık olarak gösterilecek ürün adını kullanıcının düzenlemesini sağlar. |
| **INCI Metin Alanı** | Manuel kartın ortası (`Paste manually` modu) | Yapıştırılan veya yazılan içerik listesini virgül/noktalı virgül/satır sonuna göre canlı ayrıştırır, yinelenen maddeleri temizler ve `• X ingredients detected` sayacını anında günceller. |
| **`Reset sample` butonu** | Manuel metin alanı üst çubuğu | Manuel metin alanını ve ürün adını varsayılan `Daily Moisturizer` (12 içerik) örneğine geri döndürür; varsa doğrulama uyarısını temizler. |
| **`Clear` butonu** | Manuel metin alanı üst çubuğu | Metin alanını tamamen boşaltarak yeni bir INCI listesi yapıştırmaya hazır hale getirir. |
| **`✦ Analyze Ingredients` butonu** | Ekranın alt sabit aksiyon alanı | İçerik listesi boşsa ekran üzerinde satır içi bir uyarı mesajı gösterir. Liste doluysa yerel klinik INCI analiz motorunu çalıştırır ve hesaplanan parametrelerle **Ekran 2 (`ResultScreen`)**'e geçiş yapar. |

---

### Ekran 2: Sonuç / Detay Ekranı (`ResultScreen` — Ürün Analiz Raporu)
Analiz edilen ürünün cilt profiline göre hesaplanan genel uyum skorunu, risk dağılımını, dikkat edilmesi gereken maddeleri ve güvenli bileşenleri gösteren sonuç ekranıdır.

| Öğe / Buton | Konum | Tıklanınca / Etkileşimde Ne Olur? |
|---|---|---|
| **`<` (Geri Butonu)** | Sol üst köşe | Ana Ekrana (`HomeScreen`) geri döner. |
| **Filtre / Profil İkon Butonu** | Sağ üst köşe | Satır içi **Cilt Profili Filtre Penceresini (`SkinProfileModal`)** açar. |
| **Aktif Cilt Profili Chipleri** (`Oily`, `Comedones`, `Fungal acne` vb. ve `Edit` göstergesi) | Koyu yeşil özet skor kartı içi | Dokunulduğunda **Cilt Profili Filtre Penceresini (`SkinProfileModal`)** açar. |
| **`Watch out (N)` Riskli İçerik Kartları** (`Tap card to inspect →`) | Skor kartının hemen altındaki liste | Tıklanan riskli bileşen için satır içi **İçerik Detay Penceresini (`IngredientDetailModal`)** açar. Komedojenik puan (0–5), Fungal Akne durumu, Tahriş riski, `QUICK VERDICT (TL;DR)`, `BEST FOR`, `WATCH OUT IF` ve `KEY BENEFITS` bilgileri görüntülenir. |
| **`Safe (N)` Güvenli İçerik Chipleri** | Riskli liste altındaki yeşil noktalı etiketler | Tıklanan güvenli bileşen için aynı **İçerik Detay Penceresini (`IngredientDetailModal`)** açar. |
| **`Unlisted / Neutral (N)` Chipleri** *(yalnızca bilinmeyen özel INCI girildiğinde görünür)* | Güvenli liste altı | Aşama 1 yerel sözlüğünde henüz bulunmayan özel bileşenler için bilgilendirme penceresini açar. |
| **`Scan Another Product` butonu** | Sayfa altı ana aksiyon butonu | Ana Ekrana (`HomeScreen`) dönerek yeni bir ürün taraması veya liste yapıştırması yapılmasını sağlar. |

#### Satır İçi Pencere 1: İçerik Detay Penceresi (`IngredientDetailModal`)
- **`×` (Kapat) butonu** (sağ üst) ve **`Done` butonu** (alt kısım): Detay penceresini kapatır ve sonuç ekranına döner.
- Kaydırılabilir alanda klinik metrik kartları (`COMEDOGENIC`, `FUNGAL ACNE`, `IRRITATION`), koyu yeşil özet değerlendirme (`QUICK VERDICT (TL;DR)`), `BEST FOR`, `WATCH OUT IF` ve `KEY BENEFITS` bölümlerini gösterir. Sözlükte olmayan maddeler için nötr bilgi açıklaması sunar.

#### Satır İçi Pencere 2: Cilt Profili Filtre Penceresi (`SkinProfileModal`)
- **`×` (Kapat) butonu**: Değişiklikleri kaydetmeden pencereyi kapatır.
- **Cilt Tipi Seçenekleri** (`Oily`, `Combination`, `Normal`, `Dry`): Tekli seçim yapar; taslak profili günceller.
- **Tetikleyici Filtre Seçenekleri** (`Comedones`, `Inflammatory acne`, `Fungal acne`, `Sensitivity`): Çoklu aç/kapa yapar; aktif tetikleyici sayısını günceller.
- **`Apply & Recalculate` butonu**: Seçilen cilt profilini `SkinProfileContext` üzerinden kaydeder, pencereyi kapatır ve hem Sonuç Ekranındaki skor/risk dağılımını hem de Ana Ekrandaki canlı etiket vurgularını anında yeniden hesaplar.

---

## 3. Aşama 2 ve Sonrası — Planlanan Ekranlar (Yol Haritası)

Paylaşılan tasarım taslaklarına göre sonraki sürümlerde eklenmesi planlanan ekranlar ve öngörülen buton davranışları aşağıdadır. Bu ekranlar **Aşama 1 kod kapsamına dahil değildir** *(Aşama 2+ Planlanan)*.

1. **Karşılama Ekranı (`Welcome`)** *(Aşama 2+ Planlanan)*:
   - Önizleme kartı (`Daily Moisturizer • 38/100`), temel fayda maddeleri.
   - `Get started →`: Onboarding Adım 1/2 ekranına geçer.
2. **Onboarding Adım 1/2 (`What's your skin type?`)** *(Aşama 2+ Planlanan)*:
   - `<`: Karşılama ekranına döner.
   - `Oily`, `Combination`, `Normal`, `Dry`: Kullanıcının cilt tipini seçer.
   - `Continue →`: Onboarding Adım 2/2 ekranına geçer.
3. **Onboarding Adım 2/2 (`What are you dealing with?`)** *(Aşama 2+ Planlanan)*:
   - `<`: Adım 1'e döner.
   - `Comedones`, `Inflammatory acne`, `Fungal acne`, `Sensitivity`: Çoklu tetikleyici filtresi seçer.
   - `Continue →`: Seçimleri kaydedip abonelik/tanıtım veya Ana Ekrana geçer.
4. **Abonelik Ekranı (`Pora Pro Paywall`)** *(Aşama 2+ Planlanan)*:
   - `×`: Ücretsiz devam etmek üzere ekranı kapatır.
   - `Yearly` / `Monthly` / `Weekly`: Plan seçimi yapar.
   - `Try free for 5 days`: Satın alma/deneme akışını başlatır.
   - `Restore purchases`, `Terms`, `Privacy`: Satın alma geri yükleme ve yasal bilgilendirme pencerelerini açar.
5. **Alt Sekme Çubuğu (`Scan`, `Search`, `Shelf`, `Profile`)** *(Aşama 2+ Planlanan)*:
   - İlgili 4 ana sekme arasında hızlı geçiş sağlar.
6. **İçerik Arama Ekranı (`Ingredient Search`)** *(Aşama 2+ Planlanan)*:
   - Arama çubuğu ve `×` temizleme butonu: INCI sözlüğünde canlı arama yapar.
   - Hızlı bileşen chipleri (`Dimethicone`, `Isopropyl Myristate`, `Niacinamide` vb.): İlgili içerik detay kartını anında yükler.
7. **Rafım Ekranı (`My Shelf`)** *(Aşama 2+ Planlanan)*:
   - `All`, `Needs attention`, `Safe` filtre sekmeleri: Kaydedilen ürünleri duruma göre süzer.
   - Ürün kartları ve `View scan →`: İlgili ürünün kayıtlı Sonuç/Detay ekranını açar.
8. **Profil / Skin Passport Ekranı (`Profile`)** *(Aşama 2+ Planlanan)*:
   - `Skin Type -> Edit` ve `Concerns -> Edit`: Cilt profilini düzenleme ekranını açar.
   - `Pora Pro -> Manage`: Abonelik yönetimi ekranını açar.
   - `Restore purchases`, `Rate the app`, `Privacy and Terms`, `Medical disclaimer`: İlgili işlem ve bilgilendirme sayfalarını açar.
9. **Gerçek Kamera OCR, Yerel Bildirimler ve Kalıcı Depolama** *(Aşama 3 — Development Build)*:
   - `expo-camera` / OCR servisi ile gerçek zamanlı etiket tarama, hatırlatma bildirimleri ve taranan ürünlerin cihazda/bulutta saklanması.

---

## 4. Teknik Mimari ve Klasör Yapısı

```text
pora-app/
├── App.tsx                                # Uygulama kökü (SafeAreaProvider, SkinProfileProvider, 2 ekranlı Stack)
├── app.json                               # Expo Go uyumlu yapılandırma (ek yerel plugin yok)
├── PLAN.md                                # Bu doküman (ekranlar, butonlar, yol haritası)
├── README.md                              # Kurulum ve Expo Go çalıştırma rehberi
├── assets/                                # Uygulama simgeleri ve splash görseli
└── src/
    ├── theme/
    │   └── theme.ts                       # Pora renk paleti, boşluklar ve platform uyumlu tipografi
    ├── types/
    │   └── inci.ts                        # TypeScript tipleri ve cilt profili etiket eşlemeleri
    ├── data/
    │   ├── ingredients.ts                 # 45+ klinik INCI bileşen veritabanı (takma adlar, skorlar, notlar)
    │   └── samples.ts                     # 4 örnek cilt bakım ürünü
    ├── utils/
    │   └── analyzer.ts                    # INCI metin ayrıştırıcı ve cilt profiline duyarlı skorlama motoru
    ├── context/
    │   └── SkinProfileContext.tsx         # İki ekran arasında paylaşılan aktif cilt profili state'i
    ├── navigation/
    │   └── types.ts                       # Home ve Result rotaları için tip tanımları
    ├── components/
    │   ├── ScoreRing.tsx                  # react-native-svg tabanlı dairesel uyum skoru göstergesi
    │   ├── IngredientDetailModal.tsx      # İçerik klinik detay modal penceresi
    │   └── SkinProfileModal.tsx           # Cilt tipi ve tetikleyici filtre düzenleme modal penceresi
    └── screens/
        ├── HomeScreen.tsx                 # Ekran 1: Scan Ingredients (Etiket önizleme + Manuel yapıştır)
        └── ResultScreen.tsx               # Ekran 2: Analiz sonucu, risk dağılımı ve detay kartları
```

---

## 5. Expo Go ile Çalıştırma Adımları

1. Bağımlılıkları yükleyin:
   ```bash
   npm install
   ```
2. Expo geliştirme sunucusunu başlatın:
   ```bash
   npx expo start
   ```
3. Telefonunuza App Store veya Google Play'den **Expo Go** uygulamasını yükleyin ve terminalde beliren QR kodu tarayın (iOS'ta Kamera uygulaması, Android'de Expo Go içi QR tarayıcı ile).
4. Bilgisayar ve telefon farklı ağlardaysa tünel modunu kullanın:
   ```bash
   npx expo start --tunnel
   ```
