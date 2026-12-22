# PoreCheck — Clinical INCI AI

**PoreCheck**, Android, iOS ve Web (**Vercel**) uyumlu, **Expo SDK 58 + React Native + TypeScript** ile geliştirilmiş cilt bakım içerik analiz uygulamasıdır.

## Özellikler
- **Gerçek Gemini Vision OCR:** Fotoğraftaki `INGREDIENTS / İÇİNDEKİLER` listesini yüksek doğrulukla okur; içerik listesi olmayan fotoğraflarda hata verir.
- **Esnek AI İçerik Analizi & Sıfır `Unlisted`:** Resmi INCI adı girilmesi zorunlu değildir. Yerel **101** maddelik sözlük dışındaki tüm gerçek kozmetik/cilt bakım bileşenleri (İngilizce, Türkçe, yaygın isimler, `1,2-Hexanediol` gibi virgüllü kimyasal adlar, `*` organik dipnotlu veya `%` oranlı ifadeler) Gemini AI ile çözümlenip klinik olarak puanlanır; `F.I.L.` / `12M` gibi ambalaj gürültüsü temizlenir ve alakasız/sahte ifadeler reddedilir.
- **AI Destekli Ingredient Search:** `Search` ekranı yerel sözlük dışında kalan herhangi bir cilt bakım içeriğini (INCI, İngilizce veya Türkçe) Gemini AI ile analiz ederek tam klinik kart olarak sunar ve cihazda önbelleğe alır.
- **İsteğe Bağlı Marka/Ürün Fotoğrafı:** `Scan` ekranında kullanıcı marka ve ürün adını girerse resmi ürün fotoğrafı çevrimiçi aranıp **Result** ve **My Shelf** ekranlarında gösterilir.
- **Çoklu Dil Desteği (Tier-1 + Türkçe):** `Profile → Language` menüsünden **13 dil** (English, Türkçe, Deutsch, Français, Español, Italiano, Nederlands, Svenska, Dansk, Norsk, Suomi, 日本語, 한국어) anlık olarak seçilir ve cihazda saklanır. Tüm arayüz metinleri, AI arama/analiz açıklamaları ve yerel içeriklerin klinik detayları (INCI adları korunarak) seçili dilde gösterilir.
- **3 Ücretsiz Tarama & 5 Ücretsiz Arama Hakkı + Paywall:** Ücretsiz kullanıcıların tarama (3 hak) ve `Ingredient Search` arama (5 hak) kotası `AsyncStorage` üzerinde tutulur; kalan haklar ilgili ekranlarda ve Profilde gösterilir. Tarama hakkı dolduğunda Paywall açılır; arama hakkı dolduğunda ise kullanıcı içerik aratmaya devam edebilir ancak sonuçlar bulanık/okunmaz ve kilitli gösterilir. Yıllık plan **3 gün ücretsiz denemeli** ve App Store uyumlu fiyat/yasal bağlantı düzenine sahiptir.
- **Ham Fotoğraf OCR, Raf Düzenleme & Veri Temizleme:** Kamera/galeriden alınan ham fotoğraflar AI ile yeniden üretilmeden/değiştirilmeden doğrudan içerik okuma akışına gönderilir. `Shelf` ekranında her ürünün marka ve ürün adı düzenlenebilir. `Profile` ayarlarında onaylı **Tüm Verileri Temizle** seçeneği ve `LEGAL_URLS` sabitini kullanan tek bir birleşik **Gizlilik ve Şartlar** modalı bulunur.
- **Apple App Store & RevenueCat Hazırlığı:** `app.json` içinde hem `ios.bundleIdentifier` hem `android.package` değerleri `"com.porecheck.app"` olarak ayarlanmıştır; `supportsTablet: false`, `ios.config.usesNonExemptEncryption: false`, `ios.privacyManifests` (`PrivacyInfo.xcprivacy`), `expo-notifications` ve Türkçe kamera/galeri izin açıklamaları yapılandırılmıştır. iOS abonelikleri RevenueCat (`pro` entitlement, `$rc_annual` / `$rc_monthly` / `$rc_weekly` paketleri) üzerinden yönetilir; `$rc_annual` 3 gün ücretsiz deneme başladığında 48 saat sonrasına tek seferlik yerel hatırlatma bildirimi planlanır (iptal/yeniden satın alımda önceki bildirimler temizlenir). Yasal bağlantılar `LEGAL_URLS` sabitinde Apple Standard EULA olarak tanımlıdır. Uygulama oylama için native `expo-store-review` kullanılır ve `eas.json` `production` profili `autoIncrement: true` ile Expo SDK 58 (Xcode 26 / iOS 26 uyumlu) için hazırdır.
- **Markalı Açılış Ekranı & İkonlar:** `#0D2B20` koyu orman yeşili **PoreCheck** ikon seti ve Android 12+ uyumlu `expo-splash-screen`.

## Ortam Değişkenleri (`EXPO_PUBLIC_GEMINI_API_KEY`, `EXPO_PUBLIC_RC_IOS_KEY`)

Güvenlik için API anahtarları herkese açık GitHub deposuna gömülmez ve Profil ekranında anahtar giriş kutusu bulunmaz. Çalıştırmak için:
- **Vercel Web:** *Project Settings → Environment Variables* içine `EXPO_PUBLIC_GEMINI_API_KEY` ekleyin ve **Redeploy** yapın.
- **EAS iOS Production Build:** Expo / EAS *Environment Variables* (`production`) içine hem `EXPO_PUBLIC_GEMINI_API_KEY` hem `EXPO_PUBLIC_RC_IOS_KEY` ekleyin, ardından:
  ```bash
  npx eas-cli@latest build -p ios --profile production
  ```
- **Yerel geliştirme:** `.env.local` içine `EXPO_PUBLIC_GEMINI_API_KEY=...` ve `EXPO_PUBLIC_RC_IOS_KEY=...` tanımlayın (Git'e gönderilmez).

Detaylı ekran akışı için [PLAN.md](./PLAN.md) dosyasına bakabilirsiniz.
