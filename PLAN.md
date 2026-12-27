# PoreCheck — Uygulama Planı ve Ekran Haritası

## 1. Proje Özeti

**PoreCheck (Clinical INCI AI)**, Android, iOS ve Web (Vercel) uyumlu, **Expo SDK 58 + React Native + TypeScript** ile geliştirilmiş, **Cloudflare Workers AI Proxy** ve yerleşik çevrimdışı 101 maddelik sözlük destekli cilt bakım analiz uygulamasıdır.

### Güncel Tarama, Arama ve Doğrulama Akışı
1. **Güvenli proxy mimarisi:** İstemci kodunda hiçbir gizli API anahtarı bulunmaz. Tüm yapay zeka çağrıları `EXPO_PUBLIC_AI_PROXY_URL` adresindeki `worker/` Cloudflare Worker servisine `POST` olarak gönderilir.
2. **Görsel sıkıştırma ve timeout/iptal:** Fotoğraflar `expo-image-manipulator` ile sıkıştırılarak gönderilir; istekler zaman aşımı ve `AbortController` iptali ile yönetilir.
3. **İçerik yoksa / bulanıksa uyarı:** Fotoğraf yalnızca ön etiket, yüz, nesne veya okunaksız bulanık görsel içeriyorsa Worker `status: "UNCLEAR"` döner ve kullanıcıya net uyarı gösterilir.
4. **INCI zorunluluğu yok & Sıfır `Unlisted`:** Yerel **101** maddelik sözlük dışındaki gerçek cilt bakım ve kozmetik bileşenleri proxy üzerinden çözümlenip `dynamicIngredients` önbelleğine kaydedilir. Proxy kapalı/erişilemezse veya `429`/`5xx` dönerse uygulama çökmez; çevrimdışı sözlük ve nazik uyarı mesajı çalışmaya devam eder.
5. **Etiket gürültüsü temizleme & anlamsız girdi kontrolü:** `F.I.L. D215085/2`, `12M`, `24M`, `50ml` gibi ambalaj kalıntıları temizlenir; alakasız/rastgele kelimeler hata verir.
6. **Yapay zeka destekli Ingredient Search:** `Search` ekranı yerel sözlüğe ek olarak herhangi bir kozmetik bileşenini proxy üzerinden arar ve önbelleğe kaydeder.
7. **Kullanıcı girişli marka/ürün fotoğrafı:** `Scan` ekranındaki isteğe bağlı **BRAND** ve **PRODUCT NAME** alanları doldurulursa resmi ürün fotoğrafı çevrimiçi aranır.

## 2. Proxy ve Ortam Değişkeni Yapılandırması

`GEMINI_API_KEY` yalnızca `worker/` Cloudflare Worker içinde secret olarak (`env.GEMINI_API_KEY`) saklanır. İstemci tarafında `.env.example` yalnızca `EXPO_PUBLIC_AI_PROXY_URL` içerir:
- **Cloudflare Worker:** `worker/` klasöründe `npx wrangler secret put GEMINI_API_KEY` ve `npm run deploy` çalıştırın.
- **Vercel Web:** *Project Settings → Environment Variables* bölümüne `EXPO_PUBLIC_AI_PROXY_URL` ekleyip **Redeploy** yapın.
- **EAS Build:** Expo / EAS *Environment Variables* bölümüne `EXPO_PUBLIC_AI_PROXY_URL` (ve iOS abonelikleri için herkese açık `EXPO_PUBLIC_RC_IOS_KEY`) ekleyip yeniden build alın.
- **Yerel geliştirme:** `.env.local` dosyasına `EXPO_PUBLIC_AI_PROXY_URL=...` yazın (gitignore'dadır).

## 3. Ekranlar

1. `WelcomeScreen`, `OnboardingSkinTypeScreen`, `OnboardingConcernsScreen`, `PaywallScreen`
2. `ScanScreen`: Canlı kamera (`expo-camera`), `Gallery` (`expo-image-picker`), `Paste manually`, isteğe bağlı `BRAND` / `PRODUCT NAME`, görsel sıkıştırma, AI proxy OCR ve çevrimdışı sözlük desteği.
3. `ResultScreen`: Resmi veya çekilen ürün fotoğrafı, `ScoreRing`, canlı cilt profili filtresi, `Watch out` ve `Safe` (sıfır `Unlisted`), raf yer imi.
4. `SearchScreen`: Yerel sözlük + `dynamicIngredients` + iptal edilebilir canlı AI proxy araması.
5. `ShelfScreen` (`My Shelf`): Başlangıçta boş gelir; yalnızca kullanıcının taradığı/eklediği ürünleri ve skor rozetlerini listeler.
6. `ProfileScreen` (`Skin Passport`): Profil düzenleme, PoreCheck Pro, yasal bilgi, puanlama modalları ve ücretsiz tarama sayacını koruyan `Clear All Data`.
7. `FloatingTabBar`: Uyarlanabilir alt sekme çubuğu.
