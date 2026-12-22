# PoreCheck — Uygulama Planı ve Ekran Haritası

## 1. Proje Özeti

**PoreCheck (Clinical INCI AI)**, Android, iOS ve Web (Vercel) uyumlu, **Expo SDK 58 + React Native + TypeScript** ile geliştirilmiş, **Google Gemini Vision OCR** ve sıkı INCI doğrulama destekli cilt bakım içerik analiz uygulamasıdır.

### Güncel Tarama & Doğrulama Akışı
1. **Otomatik marka/ürün tahmini kaldırıldı:** Fotoğraf çekildiğinde veya galeriden seçildiğinde yalnızca gerçek `INGREDIENTS / İÇİNDEKİLER` listesi okunur.
2. **İçerik yoksa hata:** Fotoğraf yalnızca ön etiket, yüz, nesne veya okunaksız bulanık görsel içeriyorsa net hata mesajı gösterilir; analiz ilerlemez.
3. **Sıfır `Unlisted`:** Yerel **101** maddelik sözlükte olmayan her içerik analiz öncesi Gemini AI ile doğrulanır ve klinik puanı (`safetyScore`, `comedogenicRating`, `fungalAcneTrigger`, `irritationRisk`, `quickVerdict`, `bestFor`, `watchOutIf`, `keyBenefits`) üretilip cihazdaki kalıcı `dynamicIngredients` önbelleğine kaydedilir. `ResultScreen`'de `Unlisted` bölümü yoktur.
4. **Sahte / geçersiz içerik kontrolü:** Gerçekte olmayan veya anlamsız kelimeler (ör. `asdasd123`, `araba lastigi`) hata verir ve analiz ekranına geçişi engeller.
5. **Kullanıcı girişli marka/ürün fotoğrafı:** `Scan` ekranındaki isteğe bağlı **BRAND** ve **PRODUCT NAME** alanları doldurulursa **Open Beauty Facts** (ve gerekirse Wikipedia) üzerinden ürünün resmi fotoğrafı aranır; bulunursa hem **Result** hem **My Shelf** ekranında o fotoğraf gösterilir. Bulunamazsa çekilen fotoğraf kalır.

## 2. Gemini API Anahtarı Yapılandırması

Güvenlik nedeniyle API anahtarı açık GitHub deposuna yazılmaz. Şu yollardan biriyle tanımlanır:
- **Uygulama içinden:** `Profile → AI Vision Scanner` (yalnızca cihazda `AsyncStorage` içinde saklanır).
- **Ortam değişkeni (EAS / Vercel):** `EXPO_PUBLIC_GEMINI_API_KEY` (bkz. `.env.example`).

## 3. Ekranlar

1. `WelcomeScreen`, `OnboardingSkinTypeScreen`, `OnboardingConcernsScreen`, `PaywallScreen`
2. `ScanScreen`: Canlı kamera (`expo-camera`), `Gallery` (`expo-image-picker`), `Paste manually`, isteğe bağlı `BRAND` / `PRODUCT NAME`, gerçek Gemini OCR ve analiz öncesi sıkı doğrulama.
3. `ResultScreen`: Resmi veya çekilen ürün fotoğrafı, `ScoreRing`, canlı cilt profili filtresi, `Watch out` ve `Safe` (sıfır `Unlisted`), raf yer imi.
4. `SearchScreen`: **101** INCI bileşeninde canlı arama.
5. `ShelfScreen` (`My Shelf`): Resmi veya çekilen fotoğraf + skor rozeti + marka etiketi + filtreler.
6. `ProfileScreen` (`Skin Passport`): Profil düzenleme, `AI Vision Scanner` anahtar yönetimi, PoreCheck Pro, modallar.
7. `FloatingTabBar`: Uyarlanabilir alt sekme çubuğu.
