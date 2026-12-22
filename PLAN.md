# PoreCheck — Uygulama Planı ve Tam Ekran Haritası

## 1. Proje Özeti

**PoreCheck (Clinical INCI AI)**, cilt bakım ürünlerinin INCI (uluslararası kozmetik içerik) listelerini gerçek kamera/galeri OCR taramasıyla okuyup gözenek tıkayıcı (*comedogenic*), fungal akne tetikleyici (*Malassezia*) ve tahriş edici bileşenleri kullanıcının cilt profiline göre işaretleyen Android, iOS ve Web (Vercel) uyumlu bir mobil uygulamadır.

### Teknik Yapı
- **Çatı:** Expo SDK 58 + React Native 0.88 + TypeScript (`strict: true`)
- **Açılış & İkonlar:** Özel **PoreCheck** `#0D2B20` koyu orman yeşili marka ikonları ve `expo-splash-screen` yapılandırması (Android 12+ dairesel maske uyumlu).
- **Gerçek OCR & Ürün Tanıma:**
  - `expo-image-manipulator`: Çekilen veya galeriden seçilen fotoğrafları OCR için en uygun boyuta küçültüp sıkıştırır.
  - `expo-text-extractor`: Yerel Android APK (Google ML Kit) ve iOS derlemelerinde cihaz üstü, anlık ve limitsiz OCR *(Expo Go/Web'de güvenle atlanır)*.
  - `OCR.space` yedek bulut OCR: Web ve Expo Go ortamlarında gerçek metin okuma.
  - `Open Beauty Facts` çevrimiçi arama: Barkod, marka/ürün adı veya **marka görünmüyorsa içerik listesi parmak izi (*ingredient fingerprint*)** üzerinden ürünü ve resmi stüdyo fotoğrafını otomatik bulur.
  - Opsiyonel **Gemini AI Vision + Google Search** (`Profile → AI Vision Scanner`): Kullanıcı isterse kendi cihazına ücretsiz Gemini API anahtarını kaydederek markasız şişe tasarımlarından dahi görsel ürün tanıma açabilir.
- **Kalıcı Depolama:** `@react-native-async-storage/async-storage` (onboarding durumu, cilt profili, PoreCheck Pro planı, **My Shelf** marka/resim verileri ve opsiyonel AI anahtarı).
- **Navigasyon:** `@react-navigation/native-stack` + `@react-navigation/bottom-tabs` (`FloatingTabBar`).

---

## 2. Kodlanan Tüm Ekranlar ve Buton Davranışları

1. **`WelcomeScreen`:** `PoreCheck` rozeti, önizleme kartı ve `Get started →` butonu.
2. **`OnboardingSkinTypeScreen` (Adım 1/2):** Tekli cilt tipi seçimi (`Oily`, `Combination`, `Normal`, `Dry`), `edit` modu destekli.
3. **`OnboardingConcernsScreen` (Adım 2/2):** Çoklu tetikleyici seçimi (`Comedones`, `Inflammatory acne`, `Fungal acne`, `Sensitivity`), `edit` modu destekli.
4. **`PaywallScreen` (`PORECHECK PRO`):** `Yearly` / `Monthly` / `Weekly`, `Restore purchases`, `Terms`, `Privacy`.
5. **`ScanScreen` (`Scan Ingredients` — Demo Label kaldırıldı):**
   - **Canlı Kamera (`expo-camera`)**: Deklanşörle fotoğraf çekme, ön/arka çevirme, mobilde fener, **`Gallery`** (`expo-image-picker`), **`Paste`** kısayolu.
   - **Otomatik Gerçek Tarama:** Fotoğraf çekildiğinde veya galeriden seçildiğinde doğrudan gerçek OCR + çevrimiçi marka/ürün/resim araması başlar. Hiçbir zaman varsayılan `Daily Moisturizer` içeriği kullanılmaz.
   - **Eşleşme & Düzenleme:** Ürün bulunursa resmi stüdyo fotoğrafı, marka ve eşleşme rozeti (`Identified from brand`, `Matched by ingredients`, `Barcode match`, `Identified by AI Vision`) gösterilir; bulunamazsa çekilen fotoğraf kalır. Kullanıcı `BRAND`, `PRODUCT NAME` ve `EXTRACTED INGREDIENTS` alanlarını düzenleyebilir.
   - **`Paste manually`:** Boş başlar; marka, ürün adı ve INCI girişi, `Clear` ve isteğe bağlı `Try example`.
   - **`✦ Analyze Ingredients`:** Ürünü marka, resmi fotoğraf ve kaynak bilgisiyle **My Shelf**'e kaydedip **`ResultScreen`**'e gider.
6. **`ResultScreen`:** Resmi ürün fotoğrafı + marka kartı (yoksa çekilen fotoğraf), `ScoreRing`, canlı cilt profili filtresi, `Watch out`, `Safe`, `Unlisted / Neutral` ve raf yer imi.
7. **`SearchScreen`:** **101** INCI bileşeninde canlı arama ve klinik özet kartları.
8. **`ShelfScreen` (`My Shelf`):** Resmi ürün fotoğrafı veya çekilen fotoğraf + skor rozeti + marka etiketi + `All` / `Needs attention` / `Safe` filtreleri.
9. **`ProfileScreen` (`Skin Passport`):** Cilt tipi/sorun düzenleme, **PoreCheck Pro**, **`AI Vision Scanner`** (opsiyonel Gemini anahtarı), `Restore purchases`, `Rate the app`, `Privacy and Terms`, `Medical disclaimer`, `Replay onboarding`.
10. **`FloatingTabBar`:** `Scan` sekmesinde koyu, diğer sekmelerde açık uyarlanabilir alt çubuk.

---

## 3. Çalıştırma ve Derleme

```bash
# Yerel geliştirme (Expo Go)
npm install
npx expo start

# Web / Vercel derlemesi
npm run build:web

# Yeni Android APK derlemesi (güncel splash/ikon + yerleşik ML Kit OCR için)
npx eas-cli@latest build -p android --profile preview
```
