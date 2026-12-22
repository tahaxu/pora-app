# PoreCheck — Clinical INCI AI

**PoreCheck**, Android, iOS (**Expo Go**) ve Web (**Vercel**) uyumlu, **Expo SDK 58 + React Native + TypeScript** ile geliştirilmiş modern bir cilt bakım içerik (INCI) analiz uygulamasıdır.

## Öne Çıkan Özellikler
- **Tam 10 Ekranlı Akış:**
  1. `WelcomeScreen` (Karşılama)
  2. `OnboardingSkinTypeScreen` (Adım 1/2 — Cilt Tipi)
  3. `OnboardingConcernsScreen` (Adım 2/2 — Cilt Sorunları)
  4. `PaywallScreen` (`PORECHECK PRO` plan seçimi ve yasal modallar)
  5. `ScanScreen` (**Canlı kamera ile ürün çekme**, galeriden yükleme, simüle Auto-OCR demo etiket önizlemesi ve manuel INCI yapıştırma)
  6. `ResultScreen` (`ScoreRing` uyum skoru, fotoğraf kartı, raf yer imi, cilt profili filtresi ve içerik detay modalı)
  7. `SearchScreen` (**56** INCI bileşeninde canlı arama ve klinik özet kartları)
  8. `ShelfScreen` (`My Shelf` — cilt profiline duyarlı canlı skorlar ve filtreler)
  9. `ProfileScreen` (`Skin Passport`, PoreCheck Pro yönetimi, puanlama ve onboarding tekrarı)
  10. `FloatingTabBar` (`Scan`, `Search`, `Shelf`, `Profile` için uyarlanabilir alt sekme çubuğu)
- **Kalıcı Yerel Durum (`AsyncStorage`):** Onboarding tamamlanma durumu, cilt profili, PoreCheck Pro seçimi ve raf ürünleri cihazda saklanır.
- **Gerçek Kamera Desteği:** `expo-camera` ile fotoğraf çekme (ön/arka çevirme, mobil fener), `expo-image-picker` ile galeriden görsel seçme ve web'de kamerasız tarayıcılar için otomatik yedek görünüm.

Tüm ekranların ve buton davranışlarının detaylı listesi için [PLAN.md](./PLAN.md) dosyasına bakabilirsiniz.

## Kurulum ve Expo Go ile Çalıştırma

```bash
npm install
npx expo start
```

- **iOS:** Kamera uygulamasıyla terminaldeki QR kodu okutup Expo Go içinde açın.
- **Android:** **Expo Go** uygulamasındaki QR tarayıcıyla kodu okutun.
- **Farklı ağdaysanız:** `npx expo start --tunnel`

## Teknik Doğrulama ve Web / Vercel Derlemesi

```bash
npx tsc --noEmit
npx expo install --check
npx expo export --platform android --platform ios
npm run build:web
```

[vercel.json](./vercel.json) yapılandırması `npx expo export --platform web` komutuyla `dist/` çıktısını yayınlar ve tüm rotaları `index.html` dosyasına yönlendirir.

## Android APK Oluşturma (EAS Build)

[eas.json](./eas.json) içindeki `preview` profili doğrudan cihaza kurulabilir `.apk` üretecek şekilde yapılandırılmıştır (`android.package`: `com.tahaxu.porecheck`):

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

Derleme tamamlandığında EAS tarafından verilen bağlantıdan veya QR koddan `.apk` dosyasını Android cihazınıza indirip doğrudan kurabilirsiniz.
