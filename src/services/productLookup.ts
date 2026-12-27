interface ObfProduct {
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  image_front_url?: string;
  image_url?: string;
}

const REQUEST_TIMEOUT_MS = 9000;

async function fetchJsonWithTimeout<T>(url: string): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'PoreCheck/1.0 (Clinical INCI AI)',
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const norm = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export function inferCategory(text: string): string {
  const lower = text.toLowerCase();
  if (/(spf|sunscreen|sun care|güneş|gunes|uv\b|fluid.*spf)/.test(lower)) {
    return 'Sunscreen';
  }
  if (/(serum|ampoule|essence|concentrate)/.test(lower)) return 'Serum';
  if (/(cleans|wash|foam|micellar|gel wash|reinig|temizle)/.test(lower)) {
    return 'Cleanser';
  }
  if (/(eye\s*cream|eye\s*gel|eye\s*care|göz|goz)/.test(lower)) {
    return 'Eye Care';
  }
  if (
    /(exfoliat\w*|eksfoliyan|peel|scrub|\baha\b|\bbha\b|glycolic|salicylic|lactic|mandelic)/.test(
      lower
    )
  ) {
    return 'Exfoliant';
  }
  if (/(toner|tonic|mist|tonik)/.test(lower)) return 'Toner';
  if (/(mask|maske)/.test(lower)) return 'Mask';
  if (/(oil|balm|yağ|yag)/.test(lower)) return 'Oil';
  if (/(moistur|lotion|cream|gel|hydrat|nemlendir|krem)/.test(lower)) {
    return 'Moisturizer';
  }
  return 'Skincare';
}

function cleanFrontImage(product: ObfProduct): string | undefined {
  const raw = product.image_front_url || product.image_url;
  if (!raw || typeof raw !== 'string') return undefined;
  if (!raw.startsWith('https://')) return undefined;
  if (/placeholder|no[-_]?image|invalid/i.test(raw)) return undefined;
  return raw;
}

async function lookupCleanImageViaWikipedia(
  query: string
): Promise<string | undefined> {
  const clean = query.trim();
  if (clean.length < 3) return undefined;
  const url =
    `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(clean)}` +
    '&gsrlimit=2&prop=pageimages&piprop=thumbnail&pithumbsize=500&format=json&origin=*';
  const data = await fetchJsonWithTimeout<{
    query?: { pages?: Record<string, { thumbnail?: { source?: string } }> };
  }>(url);
  const pages = data?.query?.pages;
  if (!pages) return undefined;
  for (const page of Object.values(pages)) {
    const src = page.thumbnail?.source;
    if (src && src.startsWith('https://')) {
      return src;
    }
  }
  return undefined;
}

/**
 * Looks up an official product photo ONLY when the user explicitly entered
 * a brand and/or product name. Never runs automatically from OCR alone.
 */
export async function lookupOfficialProductPhoto(
  brand: string,
  productName: string
): Promise<string | undefined> {
  const cleanBrand = brand.trim();
  const cleanName = productName.trim();
  if (!cleanBrand && !cleanName) return undefined;

  const queries: string[] = [];
  if (cleanBrand && cleanName) {
    queries.push(`${cleanBrand} ${cleanName}`);
    const shortName = cleanName.split(/\s+/).slice(0, 2).join(' ');
    if (shortName && shortName !== cleanName) {
      queries.push(`${cleanBrand} ${shortName}`);
    }
  } else {
    queries.push(cleanBrand || cleanName);
  }

  const normBrand = norm(cleanBrand);
  const nameTokens = norm(cleanName)
    .split(' ')
    .filter((t) => t.length >= 3 && t !== normBrand);

  for (const q of queries) {
    const url =
      `https://world.openbeautyfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}` +
      '&search_simple=1&action=process&json=1&page_size=10';
    const data = await fetchJsonWithTimeout<{ products?: ObfProduct[] }>(url);
    const products = data?.products ?? [];

    let bestImg: string | undefined;
    let bestScore = 0;

    for (const p of products) {
      const img = cleanFrontImage(p);
      if (!img) continue;

      const pBrand = norm(p.brands || '');
      const pName = norm(p.product_name_en || p.product_name || '');

      let score = 0;
      const brandMatches = Boolean(
        normBrand && (pBrand.includes(normBrand) || pName.includes(normBrand))
      );
      if (brandMatches) score += 4;

      let tokenHits = 0;
      for (const tok of nameTokens) {
        if (pName.includes(tok)) tokenHits += 1;
      }
      score += tokenHits * 2;

      const isAuthentic =
        (cleanBrand && cleanName
          ? brandMatches && tokenHits >= 1
          : brandMatches || tokenHits >= 2) ||
        (cleanBrand && !cleanName && brandMatches);

      if (isAuthentic && score > bestScore) {
        bestScore = score;
        bestImg = img;
      }
    }

    if (bestImg) return bestImg;
  }

  if (cleanBrand && cleanName) {
    return lookupCleanImageViaWikipedia(`${cleanBrand} ${cleanName}`);
  }

  return undefined;
}
