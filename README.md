# Pora — Clinical INCI AI (Expo Go Başlangıç Uygulaması)

**Pora**, Android ve iOS uyumlu, **Expo (React Native + TypeScript)** ile geliştirilmiş modern bir cilt bakım içerik (INCI) analiz uygulamasıdır.

Bu ilk aşama (Aşama 1), kamera veya bildirim gibi ekstra yerel cihaz eklentisi **eklenmeden**, App Store ve Google Play üzerindeki **standart Expo Go** uygulamasıyla doğrudan açılıp test edilebilecek şekilde **2 temel ekran** ile hazırlanmıştır.

## Ekranlar (Aşama 1)
1. **Ana Ekran (`HomeScreen` — `Scan Ingredients`)**
   - Simüle edilmiş **Auto-OCR etiket önizleme** modu (gerçek zamanlı renkli tetikleyici vurgusu + tarama çizgisi animasyonu)
   - Gerçek **INCI listesi yapıştırma** (`Paste manually`) modu, `Reset sample` ve `Clear` butonları
   - 4 hazır örnek ürün (`Daily Moisturizer`, `Niacinamide Serum`, `Cleansing Oil`, `Barrier Gel Cream`)
2. **Sonuç / Detay Ekranı (`ResultScreen`)**
   - `react-native-svg` tabanlı dairesel uyum skoru (`ScoreRing`)
   - Aktif cilt profilini (`Oily`, `Combination`, `Normal`, `Dry` + tetikleyici filtreler) değiştirip skoru anında yeniden hesaplayan **Cilt Profili Filtre Penceresi** (`SkinProfileModal`)
   - `Watch out`, `Safe` ve `Unlisted / Neutral` listeleri
   - Herhangi bir bileşene dokunulduğunda açılan **İçerik Detay Penceresi** (`IngredientDetailModal`)

Ekranların tamamı, her butonun görevi ve Aşama 2+ yol haritası için [PLAN.md](./PLAN.md) dosyasına göz atabilirsiniz.

## Kurulum ve Expo Go ile Çalıştırma

```bash
npm install
npx expo start
```

- **iOS:** Telefonunuzun Kamera uygulamasıyla terminaldeki QR kodu okutup Expo Go içinde açın.
- **Android:** **Expo Go** uygulamasındaki QR tarayıcıyla kodu okutun.
- **Farklı ağdaysanız:** `npx expo start --tunnel` komutunu kullanın.

## Teknik Doğrulama ve Web Derleme Komutları

```bash
npx tsc --noEmit
npx expo install --check
npx expo export --platform android --platform ios
npm run build:web
```

## Web ve Vercel Yayınlama

Projede `react-dom` ve `react-native-web` paketleri ile [vercel.json](./vercel.json) yapılandırması hazırdır:

- **Build Command:** `npx expo export --platform web`
- **Output Directory:** `dist`
- **SPA Yönlendirme:** Tüm yollar `index.html` dosyasına yönlendirilir (`rewrites`).

Vercel panelinde projeyi GitHub'dan bağladığınızda `vercel.json` otomatik olarak kullanılır. Eğer daha önce panelde manuel *Build Command* veya *Output Directory* ayarı yaptıysanız varsayılana sıfırlayıp yeniden **Redeploy** edin.
