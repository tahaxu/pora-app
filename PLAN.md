# PoreCheck — Uygulama Planı ve Tam Ekran Haritası

## 1. Proje Özeti

**PoreCheck (Clinical INCI AI)**, cilt bakım ürünlerinin INCI (uluslararası kozmetik içerik) listelerini analiz ederek gözenek tıkayıcı (*comedogenic*), fungal akne tetikleyici (*Malassezia*) ve tahriş edici bileşenleri kullanıcının cilt profiline göre işaretleyen Android, iOS (Expo Go) ve Web (Vercel) uyumlu bir mobil uygulamadır.

### Teknik Yapı
- **Çatı:** Expo SDK 58 + React Native 0.88 + TypeScript (`strict: true`)
- **Kamera & Medya:** `expo-camera` (canlı kamera çekimi, ön/arka çevirme, flaş/fener kontrolü), `expo-image-picker` (galeriden fotoğraf seçme / web yükleme)
- **Kalıcı Depolama:** `@react-native-async-storage/async-storage` (onboarding durumu, cilt profili, PoreCheck Pro planı ve My Shelf ürünleri cihazda saklanır)
- **Navigasyon:** `@react-navigation/native-stack` + `@react-navigation/bottom-tabs` (alt kısımda uyarlanabilir yüzen `FloatingTabBar`)
- **Tasarım Dili:** Koyu orman yeşili (`#0D2B20`), sıcak krem yüzey (`#F8F7F2`), zümrüt yeşili (`#2D8C6A`), mercan risk rengi (`#E45E3E`) ve kehribar fungal akne uyarı rengi (`#D98A2B`)

---

## 2. Kodlanan Tüm Ekranlar ve Buton Davranışları

Tasarım taslaklarındaki **10 ekranın tamamı** ve satır içi modal pencereler eksiksiz olarak kodlanmıştır.

### 1. Karşılama Ekranı (`WelcomeScreen`)
- **Üst rozet (`PoreCheck` / `Clinical INCI AI`)** ve canlı önizleme kartı (`Daily Moisturizer • 50 ml`, `38 / 100`).
- **`Get started →` butonu:** Kullanıcıyı `OnboardingSkinType` (Adım 1/2) ekranına yönlendirir.

### 2. Onboarding Adım 1/2 — Cilt Tipi (`OnboardingSkinTypeScreen`)
- **`<` (Geri):** Karşılama ekranına (veya `edit` modunda Profil ekranına) döner.
- **Cilt Tipi Kartları (`Oily`, `Combination`, `Normal`, `Dry`):** Tekli seçim yapar; seçili kartta `Best match` rozeti ve onay işareti gösterilir.
- **`Continue →` / `Save Skin Type`:** Seçimi `AppContext` (`AsyncStorage`) içine kaydeder; onboarding akışında Adım 2/2'ye geçer, Profil'den `edit` modunda açıldıysa geri döner.

### 3. Onboarding Adım 2/2 — Cilt Sorunları (`OnboardingConcernsScreen`)
- **`<` (Geri):** Önceki ekrana döner.
- **Tetikleyici Filtre Kartları (`Comedones`, `Inflammatory acne`, `Fungal acne`, `Sensitivity`):** Çoklu aç/kapa yapar; alttaki `active trigger filter(s)` sayacını canlı günceller.
- **`Continue →` / `Save Concerns`:** Filtreleri kaydeder; onboarding akışında `Paywall` ekranına geçer, Profil'den `edit` modunda açıldıysa geri döner.

### 4. Abonelik Ekranı (`PaywallScreen` — `PORECHECK PRO`)
- **`×` (Kapat):** Onboarding'i tamamlayıp ana sekmelere (`Scan`) geçer; `manage` modunda Profil ekranına döner.
- **Plan Kartları (`Yearly`, `Monthly`, `Weekly`):** Aktif seçimi ve alt faturalandırma metnini günceller.
- **`Try free for 5 days` / `Switch Plan` / `Start Plan`:** Yerel önizleme modunda PoreCheck Pro durumunu aktifleştirir ve ana uygulamaya geçer.
- **`Restore purchases`, `Terms`, `Privacy`:** Satın alma geri yükleme ve yasal bilgilendirme modal pencerelerini açar.

### 5. Ana Sekme Çubuğu (`FloatingTabBar`)
- **`Scan`, `Search`, `Shelf`, `Profile`** sekmeleri arasında geçiş sağlar.
- `Scan` sekmesinde koyu orman yeşili, diğer üç sekmede açık beyaz/krem temaya otomatik uyum sağlar.

### 6. Tarama Ekranı (`ScanScreen` — `Scan Ingredients`)
- **`Scan label` / `Paste manually` sekmeleri:** Kamera/etiket tarama modu ile manuel INCI yapıştırma modu arasında geçiş yapar.
- **Kamera Çekim Modu (varsayılan `Live Camera`):**
  - **`Open Camera`:** Cihaz/tarayıcı kamera iznini ister (`expo-camera`).
  - **Canlı Kamera Deklanşör Butonu:** `CameraView.takePictureAsync()` ile ürün fotoğrafını çeker ve önizlemeye alır.
  - **Flaş / Fener İkonu (Android/iOS):** Arka kamera fenerini açar/kapatır.
  - **Kamera Çevirme İkonu:** Ön ve arka kamera arasında geçiş yapar.
  - **`Gallery` / `Pick from Gallery`:** `expo-image-picker` ile galeriden fotoğraf seçer (web'de kamera yoksa dosya yükleme açar).
  - **`Demo Label` / `Demo`:** Simüle edilmiş renkli Auto-OCR etiket önizlemesine geçer.
  - **`Retake` (Fotoğraf çekildikten sonra):** Fotoğrafı temizleyip canlı kameraya geri döner.
- **Fotoğraf Çekildiğinde / `Demo Label` Modunda:**
  - Çekilen fotoğrafın hemen altında ürün adı ve INCI düzenleme alanı açılır (Expo Go/Web önizlemesinde gerçek OCR servisi olmadığı için kullanıcı şişedeki metni düzenleyebilir veya hazır örnek seçebilir).
  - **Örnek Ürün Chipleri (`Daily Moisturizer`, `Niacinamide Serum`, `Cleansing Oil`, `Barrier Gel Cream`):** Seçilen ürünün içeriğini yükler ve canlı renkli risk vurgularını günceller.
- **`Paste manually` Modu:**
  - Ürün adı alanı, INCI metin alanı, **`Reset sample`** (varsayılan `Daily Moisturizer` listesini geri yükler) ve **`Clear`** (listeyi temizler).
- **`✦ Analyze Ingredients`:** Liste boşsa uyarı verir; doluysa ürünü otomatik olarak **My Shelf**'e kaydeder (çekilmiş fotoğraf varsa `photoUri` ile birlikte) ve **Sonuç / Detay Ekranı (`ResultScreen`)**'na geçer.

### 7. Sonuç / Detay Ekranı (`ResultScreen`)
- **`<` (Geri):** Önceki ekrana döner.
- **Yer İmi İkonu (Sağ üst):** Ürünü **My Shelf** listesine kaydeder veya çıkarır.
- **Çekilen Ürün Fotoğrafı Kartı** *(ürün fotoğraflandıysa)*: Küçük ürün görselini ve raf durumunu gösterir.
- **Skor Kartı (`ScoreRing`) ve Aktif Profil Chipleri (`Edit`):** `SkinProfileModal` penceresini açar; değişiklikte skoru ve listeyi anında yeniden hesaplar.
- **`Watch out (N)` Kartları, `Safe (N)` ve `Unlisted / Neutral (N)` Chipleri:** Dokunulan bileşen için `IngredientDetailModal` penceresini açar.
- **`Scan Another Product`:** `Scan` sekmesine döner.

### 8. İçerik Arama Ekranı (`SearchScreen`)
- **Arama Çubuğu ve `×` Temizleme:** **56** INCI bileşenini ad, takma ad veya kategoriye göre canlı süzer.
- **Hızlı / Eşleşen Chipler:** Varsayılan olarak `Dimethicone` seçili gelir; dokunulan bileşenin tam klinik kartını (`COMEDOGENIC`, `FUNGAL ACNE`, `IRRITATION`, `QUICK VERDICT (TL;DR)`, `BEST FOR`, `WATCH OUT IF`, `KEY BENEFITS`) gösterir.

### 9. Rafım Ekranı (`ShelfScreen` — `My Shelf`)
- **Özet Banner:** Aktif cilt profiline göre güvenli ve değişim önerilen ürün sayısını canlı hesaplar (`4 of 6 products are safe • 2 need a swap`).
- **Filtre Sekmeleri (`All`, `Needs attention`, `Safe`):** Ürünleri anlık filtreler.
- **Ürün Kartları (`View scan →`):** İlgili ürünün tam analiz raporunu (`ResultScreen`) açar. Fotoğraf çekilen ürünlerde küçük fotoğraf rozeti görünür.

### 10. Profil / Skin Passport Ekranı (`ProfileScreen`)
- **`SKIN TYPE -> Edit`:** `OnboardingSkinType` (`mode: 'edit'`) ekranını açar.
- **`CONCERNS -> Edit`:** `OnboardingConcerns` (`mode: 'edit'`) ekranını açar.
- **`PoreCheck Pro -> Manage / Upgrade`:** `Paywall` (`mode: 'manage'`) ekranını açar.
- **`Restore purchases`, `Rate the app`, `Privacy and Terms`, `Medical disclaimer`:** İlgili etkileşimli modal pencerelerini açar.
- **`Replay onboarding`:** Onboarding durumunu sıfırlayıp `Welcome` ekranını baştan oynatır.

---

## 3. Çalıştırma ve Yayınlama

```bash
# Yerel geliştirme (Expo Go)
npm install
npx expo start

# Web statik çıktı (Vercel)
npm run build:web
```

> **Not:** Expo Go'da `expo-camera` ve `expo-image-picker` doğrudan çalışır. Web'de (Vercel HTTPS üzerinde) tarayıcı kamerası mevcutsa canlı kamera açılır; kamera yoksa veya izin verilmezse otomatik olarak galeri/dosya yükleme ve `Demo Label` seçenekleri sunulur.
