# PoreCheck — Uygulama Planı ve Ekran Haritası

## 1. Proje Özeti

**PoreCheck (Clinical INCI AI)**, Android, iOS ve Web (Vercel) uyumlu, **Expo SDK 58 + React Native + TypeScript** ile geliştirilmiş, **Google Gemini Vision OCR** ve dinamik yapay zeka içerik analiz destekli cilt bakım analiz uygulamasıdır.

### Güncel Tarama, Arama ve Doğrulama Akışı
1. **Otomatik marka/ürün tahmini kaldırıldı:** Fotoğraf çekildiğinde veya galeriden seçildiğinde yalnızca gerçek `INGREDIENTS / İÇİNDEKİLER` listesi okunur.
2. **İçerik yoksa hata:** Fotoğraf yalnızca ön etiket, yüz, nesne veya okunaksız bulanık görsel içeriyorsa net hata mesajı gösterilir; analiz ilerlemez.
3. **INCI zorunluluğu yok & Sıfır `Unlisted`:** Yerel **101** maddelik sözlük dışındaki tüm gerçek cilt bakım ve kozmetik bileşenleri (INCI, İngilizce, Türkçe, yaygın isimler, `*` organik dipnotlu girdiler, `%` oranlı ifadeler, `1,2-Hexanediol` gibi virgüllü kimyasal adlar, `CI 77891` renklendiriciler) Gemini AI tarafından esnek biçimde çözümlenir ve klinik puanı üretilip `dynamicIngredients` önbelleğine kaydedilir. `ResultScreen`'de `Unlisted` bölümü yoktur.
4. **Etiket gürültüsü temizleme & anlamsız girdi kontrolü:** `F.I.L. D215085/2`, `12M`, `24M`, `50ml` gibi ambalaj/barkod kalıntıları otomatik temizlenir. Gerçekte olmayan veya tamamen alakasız/rastgele kelimeler (ör. `asdasd123`, `araba lastigi`) hata verir.
5. **Yapay zeka destekli Ingredient Search:** `Search` ekranı yerel sözlüğe ek olarak herhangi bir kozmetik/cilt bakım bileşenini (İngilizce veya Türkçe, INCI zorunlu değil) Gemini AI ile arayıp tam klinik kartıyla gösterir ve önbelleğe kaydeder.
6. **Kullanıcı girişli marka/ürün fotoğrafı:** `Scan` ekranındaki isteğe bağlı **BRAND** ve **PRODUCT NAME** alanları doldurulursa **Open Beauty Facts** (ve gerekirse Wikipedia) üzerinden ürünün resmi fotoğrafı aranır; bulunursa hem **Result** hem **My Shelf** ekranında o fotoğraf gösterilir. Bulunamazsa çekilen fotoğraf kalır.

## 2. Gemini API Anahtarı Yapılandırması

Güvenlik nedeniyle API anahtarı herkese açık (public) GitHub deposuna gömülmez ve kullanıcıya Profil ekranında anahtar girişi gösterilmez. Uygulama anahtarı yalnızca ortam değişkeninden okur:
- **Vercel Web:** *Project Settings → Environment Variables* bölümüne `EXPO_PUBLIC_GEMINI_API_KEY` ekleyip **Redeploy** yapın.
- **EAS Android APK:** Expo / EAS *Environment Variables* bölümüne `EXPO_PUBLIC_GEMINI_API_KEY` ekleyip yeniden build alın.
- **Yerel geliştirme:** `.env.local` dosyasına `EXPO_PUBLIC_GEMINI_API_KEY=...` yazın (gitignore'dadır).

## 3. Ekranlar

1. `WelcomeScreen`, `OnboardingSkinTypeScreen`, `OnboardingConcernsScreen`, `PaywallScreen`
2. `ScanScreen`: Canlı kamera (`expo-camera`), `Gallery` (`expo-image-picker`), `Paste manually`, isteğe bağlı `BRAND` / `PRODUCT NAME`, gerçek Gemini OCR ve esnek AI doğrulama/puanlama.
3. `ResultScreen`: Resmi veya çekilen ürün fotoğrafı, `ScoreRing`, canlı cilt profili filtresi, `Watch out` ve `Safe` (sıfır `Unlisted`), raf yer imi.
4. `SearchScreen`: Yerel sözlük + `dynamicIngredients` + herhangi bir içerik için canlı Gemini AI araması.
5. `ShelfScreen` (`My Shelf`): Resmi veya çekilen fotoğraf + skor rozeti + marka etiketi + filtreler.
6. `ProfileScreen` (`Skin Passport`): Profil düzenleme, PoreCheck Pro, yasal bilgi ve puanlama modalları (API anahtarı girişi yoktur).
7. `FloatingTabBar`: Uyarlanabilir alt sekme çubuğu.
