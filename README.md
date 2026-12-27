# PoreCheck — Clinical INCI AI

**PoreCheck**, Android, iOS ve Web (**Vercel**) uyumlu, **Expo SDK 58 + React Native + TypeScript** ile geliştirilmiş cilt bakım içerik analiz uygulamasıdır.

## Özellikler
- **Güvenli AI Proxy Mimarisi (Cloudflare Workers):** İstemci (Expo) kodunda hiçbir gizli Gemini API anahtarı tutulmaz. Fotoğraf okuma, içerik doğrulama, arama ve çeviri istekleri bağımsız [`worker/`](./worker) Cloudflare Worker proxy'sine (`EXPO_PUBLIC_AI_PROXY_URL`) gönderilir; `GEMINI_API_KEY` yalnızca Worker secret olarak saklanır.
- **Gerçek AI Vision OCR & Görsel Sıkıştırma:** Kamera/galeriden alınan fotoğraf proxy'ye gönderilmeden önce `expo-image-manipulator` ile yeniden boyutlandırılıp JPEG olarak sıkıştırılır (orijinal görüntü ekranda korunur). Proxy erişilemezse, `429`/`5xx` dönerse veya internet yoksa uygulama çökmez; yerleşik 101 maddelik çevrimdışı sözlük ve nazik uyarı mesajları çalışmaya devam eder.
- **Esnek AI İçerik Analizi & Sıfır `Unlisted`:** Yerel **101** maddelik sözlük dışındaki gerçek kozmetik/cilt bakım bileşenleri proxy üzerinden doğrulanıp puanlanır; `F.I.L.` / `12M` gibi ambalaj gürültüsü temizlenir ve alakasız/sahte ifadeler reddedilir.
- **AI Destekli Ingredient Search:** `Search` ekranı yerel sözlük dışında kalan cilt bakım içeriklerini proxy üzerinden analiz eder ve cihazda önbelleğe alır; istekler zaman aşımı ve `AbortController` iptal desteğine sahiptir.
- **İsteğe Bağlı Marka/Ürün Fotoğrafı:** `Scan` ekranında kullanıcı marka ve ürün adını girerse resmi ürün fotoğrafı çevrimiçi aranıp **Result** ve **My Shelf** ekranlarında gösterilir.
- **Çoklu Dil Desteği (Tier-1 + Türkçe):** `Profile → Language` menüsünden **13 dil** (English, Türkçe, Deutsch, Français, Español, Italiano, Nederlands, Svenska, Dansk, Norsk, Suomi, 日本語, 한국어) anlık olarak seçilir ve cihazda saklanır.
- **3 Ücretsiz Tarama & 5 Ücretsiz Arama Hakkı + Paywall:** Kotalar `AsyncStorage` üzerinde tutulur. `Profile → Clear All Data` yalnızca kayıtlı raf ürünlerini ve cilt profilini siler; ücretsiz hak sayacını ve abonelik durumunu sıfırlamaz.
- **Apple App Store & RevenueCat Hazırlığı:** `app.json` içinde `ios.bundleIdentifier` ve `android.package` değerleri `"com.porecheck.app"` olarak ayarlanmıştır. iOS abonelikleri RevenueCat (`pro` entitlement) üzerinden yönetilir. Yasal bağlantılar `src/constants/legal.ts` dosyasındadır.
- **Markalı Açılış Ekranı & İkonlar:** `#0D2B20` koyu orman yeşili **PoreCheck** ikon seti ve Android 12+ uyumlu `expo-splash-screen`.

## Ortam Değişkenleri ve Cloudflare Worker Kurulumu

### 1. Cloudflare Worker Proxy (`worker/`)
Detaylı güvenlik ve deploy rehberi için [`worker/README.md`](./worker/README.md) dosyasına bakın:
```bash
cd worker
npm install
npx wrangler login
npx wrangler secret put GEMINI_API_KEY
npm run deploy
```

### 2. İstemci (Expo) Ortam Değişkenleri
`.env.example` dosyasında yalnızca `EXPO_PUBLIC_AI_PROXY_URL` bulunur.
- **Yerel geliştirme:** `.env.local` içine `EXPO_PUBLIC_AI_PROXY_URL=https://<worker-adiniz>.workers.dev` ekleyin (Git'e gönderilmez).
- **Vercel Web:** *Project Settings → Environment Variables* içine `EXPO_PUBLIC_AI_PROXY_URL` ekleyin ve **Redeploy** yapın.
- **EAS iOS/Android Build:** Expo / EAS *Environment Variables* (`production`) içine `EXPO_PUBLIC_AI_PROXY_URL` (ve iOS abonelikleri için istemciye yönelik herkese açık RevenueCat anahtarı `EXPO_PUBLIC_RC_IOS_KEY`) ekleyin, ardından:
  ```bash
  npx eas-cli@latest build -p ios --profile production
  ```

> **Not:** `expo-image-manipulator` native modül içerdiğinden, güncelleme sonrası yeni bir development/production EAS build alınmalıdır.

Detaylı ekran akışı için [PLAN.md](./PLAN.md) dosyasına bakabilirsiniz.
