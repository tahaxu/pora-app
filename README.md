# PoreCheck — Clinical INCI AI

**PoreCheck**, Android, iOS ve Web (**Vercel**) uyumlu, **Expo SDK 58 + React Native + TypeScript** ile geliştirilmiş gerçek OCR ve çevrimiçi ürün tanıma destekli bir cilt bakım içerik (INCI) analiz uygulamasıdır.

## Öne Çıkan Özellikler
- **Markalı Açılış Ekranı ve Uygulama İkonları:** Özel `#0D2B20` koyu orman yeşili **PoreCheck** ikon seti ve Android 12+ uyumlu `expo-splash-screen` yapılandırması.
- **Gerçek Kamera / Galeri OCR (Demo Label Kaldırıldı):**
  - Yerel Android APK / iOS derlemelerinde **cihaz üstü ML Kit / Vision OCR** (`expo-text-extractor`) ile anlık ve limitsiz etiket okuma.
  - Web ve Expo Go ortamlarında otomatik **OCR.space** yedek metin tanıma.
  - Çekilen veya galeriden seçilen fotoğraftaki gerçek INCI listesini okur (asla varsayılan `Daily Moisturizer` içeriğine düşmez).
- **Otomatik Marka, Ürün Adı ve Resmi Fotoğraf Bulma:**
  - Etikette barkod veya marka görünüyorsa **Open Beauty Facts** üzerinden resmi ürün adını ve stüdyo fotoğrafını bulup **Sonuç** ve **My Shelf** ekranlarında gösterir.
  - Marka görünmüyorsa **içerik listesi parmak izi (*ingredient fingerprint*)** ile çevrimiçi arama yaparak ürünü eşleştirir; bulunamazsa çekilen fotoğrafı korur.
  - **Opsiyonel Gemini AI Vision + Google Search** (`Profile → AI Vision Scanner`): Cihazınızda saklanan ücretsiz bir Gemini API anahtarıyla markasız şişe tasarımlarından dahi tanıma yapılabilir.
- **101 Gerçek INCI Bileşeni:** Yaygın tüm nemlendirici, temizleyici, serum ve güneş kremi içeriklerini kapsayan klinik sözlük (`SearchScreen` ve analiz motoru).
- **Kalıcı Yerel Durum (`AsyncStorage`):** Onboarding, cilt profili, PoreCheck Pro planı ve marka/resim bilgili **My Shelf** ürünleri cihazda saklanır.

Tüm ekranlar ve buton davranışları için [PLAN.md](./PLAN.md) dosyasına bakabilirsiniz.

## Kurulum ve Doğrulama

```bash
npm install
npx expo start
npx tsc --noEmit
npm run build:web
```

## Android APK Derlemesi (EAS Build)

Güncel ikon/splash ekranı ve cihaz üstü ML Kit OCR modülünü içeren yeni bir `.apk` için:

```bash
npx eas-cli@latest build -p android --profile preview
```
