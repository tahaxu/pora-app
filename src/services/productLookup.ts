import type { ScanMatchSource } from '../types/inci';
import { parseIngredientList } from '../utils/analyzer';
import type { ParsedLabelInfo } from './labelParser';

export interface ProductMatch {
  brand: string;
  productName: string;
  displayName: string;
  category: string;
  meta: string;
  officialImageUrl?: string;
  onlineIngredientsText?: string;
  matchSource: Exclude<ScanMatchSource, 'manual'>;
  confidence: number;
}

interface ObfProduct {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  quantity?: string;
  image_front_url?: string;
  image_url?: string;
  ingredients_text?: string;
  ingredients_text_en?: string;
  ingredients_tags?: string[];
}

const GENERIC_BASE_INGREDIENTS = new Set([
  'aqua',
  'water',
  'eau',
  'aqua water',
  'purified water',
  'glycerin',
  'glycerol',
  'phenoxyethanol',
  'citric acid',
  'sodium hydroxide',
  'disodium edta',
  'tetrasodium edta',
  'tocopherol',
  'parfum',
  'fragrance',
  'aroma',
  'ethylhexylglycerin',
  'caprylyl glycol',
  'sodium chloride',
  'sodium benzoate',
  'potassium sorbate',
  'xanthan gum',
  'carbomer',
  'butylene glycol',
  'propanediol',
]);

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

const toObfSlug = (ingredient: string): string =>
  ingredient
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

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
  if (/(toner|tonic|mist|tonik)/.test(lower)) return 'Toner';
  if (/(mask|peel|exfoliant|maske)/.test(lower)) return 'Mask';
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

function pickProductName(product: ObfProduct): string {
  const raw = (product.product_name_en || product.product_name || '').trim();
  // Clean bilingual slash variants such as "Moisturising Lotion / Loción Hidratante"
  const parts = raw.split(/\s*\/\s*/).map((p) => p.trim()).filter(Boolean);
  return parts[0] || raw || 'Scanned Product';
}

function pickBrand(product: ObfProduct, fallbackBrand?: string | null): string {
  const raw = (product.brands || '').split(',')[0]?.trim();
  if (raw) return raw;
  return fallbackBrand?.trim() || '';
}

function computeIngredientOverlap(
  scannedIngredients: string[],
  product: ObfProduct
): { matchedCount: number; overlapRatio: number } {
  if (scannedIngredients.length === 0) {
    return { matchedCount: 0, overlapRatio: 0 };
  }

  const candidateSet = new Set<string>();
  const onlineText = product.ingredients_text_en || product.ingredients_text || '';
  if (onlineText) {
    for (const item of parseIngredientList(onlineText)) {
      const n = norm(item);
      if (n.length >= 3) candidateSet.add(n);
    }
  }
  if (Array.isArray(product.ingredients_tags)) {
    for (const tag of product.ingredients_tags) {
      const cleaned = norm(tag.replace(/^[a-z]{2}:/, '').replace(/-/g, ' '));
      if (cleaned.length >= 3) candidateSet.add(cleaned);
    }
  }

  if (candidateSet.size === 0) {
    return { matchedCount: 0, overlapRatio: 0 };
  }

  let matchedCount = 0;
  for (const raw of scannedIngredients) {
    const k = norm(raw);
    if (k.length < 3) continue;
    if (candidateSet.has(k)) {
      matchedCount += 1;
      continue;
    }
    // Partial match for variants like "aqua water" vs "aqua"
    for (const cand of candidateSet) {
      if (cand.length >= 5 && (cand.includes(k) || k.includes(cand))) {
        matchedCount += 1;
        break;
      }
    }
  }

  const denom = Math.min(scannedIngredients.length, candidateSet.size) || 1;
  return {
    matchedCount,
    overlapRatio: matchedCount / denom,
  };
}

function toProductMatch(
  product: ObfProduct,
  matchSource: Exclude<ScanMatchSource, 'manual'>,
  confidence: number,
  fallbackBrand?: string | null
): ProductMatch {
  const brand = pickBrand(product, fallbackBrand);
  const rawName = pickProductName(product);
  // Strip duplicated brand prefix from display name if present
  const brandPrefixRegex = brand
    ? new RegExp(`^${brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+`, 'i')
    : null;
  const productName = brandPrefixRegex
    ? rawName.replace(brandPrefixRegex, '').trim() || rawName
    : rawName;
  const displayName =
    brand && !rawName.toLowerCase().includes(brand.toLowerCase())
      ? `${brand} ${productName}`
      : rawName;
  const onlineIngredientsText = (
    product.ingredients_text_en ||
    product.ingredients_text ||
    ''
  ).trim();
  const category = inferCategory(`${brand} ${productName}`);
  const meta = product.quantity?.trim() || category;

  return {
    brand,
    productName,
    displayName,
    category,
    meta,
    officialImageUrl: cleanFrontImage(product),
    onlineIngredientsText: onlineIngredientsText || undefined,
    matchSource,
    confidence,
  };
}

export async function lookupByBarcode(
  barcode: string
): Promise<ProductMatch | null> {
  const cleanCode = barcode.replace(/\D/g, '');
  if (cleanCode.length < 8) return null;

  const data = await fetchJsonWithTimeout<{
    status?: number;
    product?: ObfProduct;
  }>(`https://world.openbeautyfacts.org/api/v2/product/${cleanCode}.json`);

  if (!data?.product || data.status === 0) return null;
  if (!data.product.product_name && !data.product.brands) return null;

  return toProductMatch(data.product, 'barcode', 1.0);
}

export async function lookupByBrandAndName(
  brand: string | null,
  productName: string | null,
  extractedIngredients: string[] = []
): Promise<ProductMatch | null> {
  const cleanBrand = brand?.trim() || '';
  const cleanName = productName?.trim() || '';
  if (!cleanBrand && cleanName.length < 4) return null;

  const queries: string[] = [];
  if (cleanBrand && cleanName) {
    queries.push(`${cleanBrand} ${cleanName}`);
    const firstWords = cleanName.split(/\s+/).slice(0, 2).join(' ');
    if (firstWords && firstWords !== cleanName) {
      queries.push(`${cleanBrand} ${firstWords}`);
    }
  } else if (cleanBrand) {
    queries.push(cleanBrand);
  } else {
    queries.push(cleanName);
  }

  let bestProduct: ObfProduct | null = null;
  let bestScore = 0;

  for (const q of queries) {
    const url =
      `https://world.openbeautyfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}` +
      '&search_simple=1&action=process&json=1&page_size=12';
    const data = await fetchJsonWithTimeout<{ products?: ObfProduct[] }>(url);
    const products = data?.products ?? [];

    const normBrand = norm(cleanBrand);
    const nameTokens = norm(cleanName)
      .split(' ')
      .filter((t) => t.length >= 3 && t !== normBrand);

    for (const p of products) {
      if (!p.product_name && !p.product_name_en) continue;
      const pBrand = norm(p.brands || '');
      const pName = norm(p.product_name_en || p.product_name || '');
      const hasImg = Boolean(cleanFrontImage(p));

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

      const { matchedCount } = computeIngredientOverlap(extractedIngredients, p);
      score += Math.min(5, matchedCount);

      if (hasImg) score += 2.5;

      // Require authentic match: brand must match or >= 2 product title words must hit.
      const isAuthentic =
        brandMatches || tokenHits >= 2 || matchedCount >= 3;

      if (isAuthentic && score > bestScore) {
        bestScore = score;
        bestProduct = p;
      }
    }

    if (bestProduct && bestScore >= 7) break;
  }

  if (!bestProduct) return null;
  return toProductMatch(
    bestProduct,
    'brand_search',
    Math.min(1, bestScore / 12),
    cleanBrand
  );
}

export async function lookupByIngredients(
  extractedIngredients: string[]
): Promise<ProductMatch | null> {
  const distinctive = extractedIngredients
    .filter((ing) => {
      const k = norm(ing);
      if (k.length < 4) return false;
      if (GENERIC_BASE_INGREDIENTS.has(k)) return false;
      return true;
    })
    .slice(0, 6);

  if (distinctive.length < 2) return null;

  const slugs = distinctive
    .map(toObfSlug)
    .filter((s) => s.length >= 4 && !s.startsWith('water'));

  if (slugs.length < 2) return null;

  const attempts = [slugs.slice(0, 3), slugs.slice(0, 2)].filter(
    (list) => list.length >= 2
  );

  let candidates: ObfProduct[] = [];
  for (const tagList of attempts) {
    const params = tagList
      .map(
        (slug, i) =>
          `tagtype_${i}=ingredients&tag_contains_${i}=contains&tag_${i}=${encodeURIComponent(slug)}`
      )
      .join('&');
    const url = `https://world.openbeautyfacts.org/cgi/search.pl?action=process&${params}&json=1&page_size=25`;
    const data = await fetchJsonWithTimeout<{ products?: ObfProduct[] }>(url);
    if (data?.products && data.products.length > 0) {
      candidates = data.products;
      break;
    }
  }

  if (candidates.length === 0) return null;

  let best: ObfProduct | null = null;
  let bestScore = 0;

  for (const p of candidates) {
    if (!p.product_name && !p.product_name_en) continue;
    const { matchedCount, overlapRatio } = computeIngredientOverlap(
      extractedIngredients,
      p
    );
    const strongMatch =
      (matchedCount >= 4 && overlapRatio >= 0.35) ||
      (matchedCount >= 3 && overlapRatio >= 0.5);
    if (!strongMatch) continue;

    const hasImg = Boolean(cleanFrontImage(p));
    const score = matchedCount * 2 + overlapRatio * 6 + (hasImg ? 2 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }

  if (!best) return null;
  return toProductMatch(
    best,
    'ingredient_search',
    Math.min(1, bestScore / 14)
  );
}

export async function lookupCleanImageViaWikipedia(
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

export async function identifyProductOnline(
  parsed: ParsedLabelInfo
): Promise<ProductMatch | null> {
  // 1. Barcode is the strongest exact match.
  if (parsed.detectedBarcode) {
    const byCode = await lookupByBarcode(parsed.detectedBarcode);
    if (byCode) return byCode;
  }

  // 2. Visible Brand / Product Name search.
  if (parsed.detectedBrand || parsed.detectedProductName) {
    const byBrand = await lookupByBrandAndName(
      parsed.detectedBrand,
      parsed.detectedProductName,
      parsed.ingredients
    );
    if (byBrand) {
      if (!byBrand.officialImageUrl) {
        byBrand.officialImageUrl = await lookupCleanImageViaWikipedia(
          `${byBrand.brand} ${byBrand.productName}`.trim()
        );
      }
      return byBrand;
    }
  }

  // 3. Unlabeled / back-of-bottle ingredient-fingerprint search.
  if (parsed.ingredients.length >= 3) {
    const byIngredients = await lookupByIngredients(parsed.ingredients);
    if (byIngredients) return byIngredients;
  }

  return null;
}
