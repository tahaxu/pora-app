# PoreCheck AI Proxy (Cloudflare Workers)

Bağımsız, gizli anahtarı (`GEMINI_API_KEY`) yalnızca Cloudflare Worker secret ortamında saklayan proxy servisidir.

## Seçenek A — Bilgisayarsız (Cloudflare Web Paneli)
Ek paket veya build adımı gerektirmeyen tek parça düz JavaScript sürümü [`worker.js`](./worker.js) dosyasındadır:
1. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Create Worker** → **Deploy**.
2. **Edit code** ekranında mevcut kodu silip [`worker.js`](./worker.js) içeriğini yapıştırın ve **Deploy** edin.
3. **Settings** → **Variables and Secrets** → **Add** → türü **Secret**, adı `GEMINI_API_KEY` olacak şekilde Gemini anahtarınızı kaydedin.

## Seçenek B — Wrangler CLI (TypeScript Kaynağı)
```bash
cd worker
npm install
npx wrangler login
npx wrangler secret put GEMINI_API_KEY
npm run deploy
```

Deploy çıktısında dönen `https://porecheck-ai-proxy.<alt-alan-adiniz>.workers.dev` adresini Expo projesinde `EXPO_PUBLIC_AI_PROXY_URL` olarak tanımlayın.
