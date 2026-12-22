# PoreCheck — Clinical INCI AI

**PoreCheck**, Android, iOS ve Web (**Vercel**) uyumlu, **Expo SDK 58 + React Native + TypeScript** ile geliştirilmiş cilt bakım içerik (INCI) analiz uygulamasıdır.

## Özellikler
- **Gerçek Gemini Vision OCR:** Fotoğraftaki `INGREDIENTS / İÇİNDEKİLER` listesini yüksek doğrulukla okur; içerik listesi olmayan fotoğraflarda hata verir.
- **Sıfır `Unlisted` & Sahte İçerik Engelleme:** Yerel **101** maddelik INCI sözlüğünde bulunmayan maddeler Gemini AI tarafından doğrulanır. Gerçek kozmetik bileşeni olmayan ifadeler reddedilir; gerçek bileşenler klinik puan ve açıklamalarla önbelleğe kaydedilir.
- **İsteğe Bağlı Marka/Ürün Fotoğrafı:** `Scan` ekranında kullanıcı marka ve ürün adını girerse resmi ürün fotoğrafı çevrimiçi aranıp **Result** ve **My Shelf** ekranlarında gösterilir.
- **Markalı Açılış Ekranı & İkonlar:** `#0D2B20` koyu orman yeşili **PoreCheck** ikon seti ve Android 12+ uyumlu `expo-splash-screen`.

## Ortam Değişkeni (`EXPO_PUBLIC_GEMINI_API_KEY`)

Güvenlik için API anahtarı GitHub deposuna gömülmez. Kullanmak için:
- **Uygulama içi:** `Profile → AI Vision Scanner` bölümüne yapıştırın.
- **Vercel Web:** *Project Settings → Environment Variables* içine `EXPO_PUBLIC_GEMINI_API_KEY` ekleyin ve **Redeploy** yapın.
- **EAS Android APK:** Expo / EAS *Environment Variables* içine `EXPO_PUBLIC_GEMINI_API_KEY` ekleyin, ardından:
  ```bash
  npx eas-cli@latest build -p android --profile preview
  ```
- Yerel geliştirme için `.env.example` dosyasını `.env.local` olarak kopyalayıp anahtarınızı girin.

Detaylı ekran akışı için [PLAN.md](./PLAN.md) dosyasına bakabilirsiniz.
