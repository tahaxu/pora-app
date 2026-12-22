import type { IngredientRecord, IrritationRisk } from '../types/inci';
import { normalizeIngredientKey } from '../utils/analyzer';

const GEMINI_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-3-flash-preview',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
] as const;

type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

export interface GeminiCallError {
  kind: 'auth' | 'network' | 'unavailable';
  message: string;
}

type GeminiCallResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: GeminiCallError };

function safeParseJson<T>(raw: string): T | null {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const objMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!objMatch) return null;
    try {
      return JSON.parse(objMatch[0]) as T;
    } catch {
      return null;
    }
  }
}

export async function callGeminiJson<T>(params: {
  apiKey: string;
  parts: GeminiPart[];
  timeoutMs?: number;
}): Promise<GeminiCallResult<T>> {
  const key = params.apiKey.trim();
  if (!key) {
    return {
      ok: false,
      error: {
        kind: 'auth',
        message:
          'AI service is not configured for this build. Add EXPO_PUBLIC_GEMINI_API_KEY to your environment variables.',
      },
    };
  }

  let lastMessage = 'Gemini service is temporarily unavailable.';
  let sawNetworkError = false;

  for (const model of GEMINI_MODELS) {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      params.timeoutMs ?? 24000
    );

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: params.parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.1,
          },
        }),
      });

      sawNetworkError = false;

      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          error: {
            kind: 'auth',
            message:
              'AI service authorization failed. Please verify the EXPO_PUBLIC_GEMINI_API_KEY configuration.',
          },
        };
      }

      if (
        res.status === 404 ||
        res.status === 429 ||
        res.status === 500 ||
        res.status === 503
      ) {
        lastMessage = `Model ${model} returned HTTP ${res.status}.`;
        continue;
      }

      if (!res.ok) {
        lastMessage = `Request failed with HTTP ${res.status}.`;
        continue;
      }

      const json = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };

      const text =
        json.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || '')
          .join('')
          .trim() || '';

      const parsed = safeParseJson<T>(text);
      if (parsed) {
        return { ok: true, data: parsed };
      }

      lastMessage = 'Could not parse AI response as JSON.';
    } catch {
      sawNetworkError = true;
      lastMessage = 'Network error or timeout while reaching Gemini.';
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    ok: false,
    error: {
      kind: sawNetworkError ? 'network' : 'unavailable',
      message: lastMessage,
    },
  };
}

export interface GeminiOcrExtractionResult {
  ok: boolean;
  hasIngredients: boolean;
  ingredients: string[];
  error?: string;
  errorKind?: GeminiCallError['kind'];
}

export async function extractIngredientsFromImageWithGemini(
  base64: string,
  apiKey: string,
  mimeType = 'image/jpeg'
): Promise<GeminiOcrExtractionResult> {
  const prompt =
    'Inspect this image for a real cosmetic or skincare ingredients list in ANY language (e.g., labeled INGREDIENTS, İÇİNDEKİLER, INGRÉDIENTS, INGREDIENTES, ZUTATEN, or a clear full comma-separated list of skincare/cosmetic ingredients on a back label). ' +
    'Rules: ' +
    '1. If the image is a front-of-bottle label with only marketing claims (such as "with 3 essential ceramides & hyaluronic acid"), a selfie, a random object, a receipt, or too blurry to read actual ingredients, return hasIngredients=false and ingredients=[]. ' +
    '2. If a real ingredients list is visible, transcribe EVERY visible ingredient in exact order, rejoining hyphenated line breaks (e.g. "Niacina-\\nmide" -> "Niacinamide"). ' +
    '3. Keep chemical locant commas intact inside a single ingredient string (e.g. "1,2-Hexanediol", "1,3-Propanediol"). ' +
    '4. Strip headers ("INGREDIENTS:", "İÇİNDEKİLER:"), organic footnote asterisks (*, **), "+/-" markers, legend notes ("*from organic farming"), trailing "Made in...", usage directions, warnings, PAO ("12M", "24M"), volume ("50ml"), batch/F.I.L. codes, URLs, and barcodes. ' +
    '5. Do NOT guess or return brand/product names. ' +
    'Return ONLY valid JSON: {"hasIngredients": boolean, "reason": string, "ingredients": string[]}.';

  const result = await callGeminiJson<{
    hasIngredients?: boolean;
    reason?: string;
    ingredients?: string[];
  }>({
    apiKey,
    parts: [
      { text: prompt },
      { inlineData: { mimeType, data: base64 } },
    ],
    timeoutMs: 26000,
  });

  if (!result.ok) {
    return {
      ok: false,
      hasIngredients: false,
      ingredients: [],
      error: result.error.message,
      errorKind: result.error.kind,
    };
  }

  const list = Array.isArray(result.data.ingredients)
    ? result.data.ingredients
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter((item) => item.length >= 2)
    : [];

  if (!result.data.hasIngredients || list.length === 0) {
    return {
      ok: false,
      hasIngredients: false,
      ingredients: [],
      error:
        'No ingredients list found in this image. Please capture or select a clear photo of the INGREDIENTS / İÇİNDEKİLER section.',
    };
  }

  return {
    ok: true,
    hasIngredients: true,
    ingredients: list,
  };
}

interface RawGeminiIngredientItem {
  input?: string;
  status?: 'valid' | 'label_noise' | 'invalid';
  isRealCosmeticIngredient?: boolean;
  inciName?: string;
  category?: string;
  safetyScore?: number;
  comedogenicRating?: number;
  fungalAcneTrigger?: boolean;
  irritationRisk?: string;
  whyItAffectsYou?: string;
  quickVerdict?: string;
  bestFor?: string[];
  watchOutIf?: string[];
  keyBenefits?: string[];
}

function normalizeIrritation(value?: string): IrritationRisk {
  const lower = (value || '').toLowerCase();
  if (lower.includes('high')) return 'High';
  if (lower.includes('mod')) return 'Moderate';
  if (lower.includes('very')) return 'Very Low';
  return 'Low';
}

function normalizeSafetyScore(raw?: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 82;
  const scaled = raw > 0 && raw <= 1 ? raw * 100 : raw;
  return Math.max(10, Math.min(98, Math.round(scaled)));
}

function normalizeComedogenic(raw?: number): 0 | 1 | 2 | 3 | 4 | 5 {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 0;
  const clamped = Math.max(0, Math.min(5, Math.round(raw)));
  return clamped as 0 | 1 | 2 | 3 | 4 | 5;
}

const slugifyId = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `ing-${Date.now()}`;

function toIngredientRecord(
  match: RawGeminiIngredientItem,
  originalQuery: string
): IngredientRecord {
  const inciName = (match.inciName || originalQuery).trim();
  const aliasCandidates = [
    originalQuery.trim().toLowerCase(),
    normalizeIngredientKey(originalQuery),
    inciName.toLowerCase(),
    normalizeIngredientKey(inciName),
  ];

  const aliases = Array.from(new Set(aliasCandidates.filter(Boolean)));

  return {
    id: `ai-${slugifyId(inciName)}`,
    inciName,
    aliases,
    category: (match.category || 'Cosmetic ingredient').trim(),
    safetyScore: normalizeSafetyScore(match.safetyScore),
    comedogenicRating: normalizeComedogenic(match.comedogenicRating),
    fungalAcneTrigger: Boolean(match.fungalAcneTrigger),
    irritationRisk: normalizeIrritation(match.irritationRisk),
    whyItAffectsYou: (
      match.whyItAffectsYou ||
      'Evaluated dynamically against your skin type and acne trigger filters.'
    ).trim(),
    quickVerdict: (
      match.quickVerdict ||
      'Real skincare/cosmetic ingredient evaluated dynamically by PoreCheck AI.'
    ).trim(),
    bestFor: Array.isArray(match.bestFor)
      ? match.bestFor.filter((x) => typeof x === 'string' && x.trim())
      : [],
    watchOutIf: Array.isArray(match.watchOutIf)
      ? match.watchOutIf.filter((x) => typeof x === 'string' && x.trim())
      : [],
    keyBenefits: Array.isArray(match.keyBenefits)
      ? match.keyBenefits.filter((x) => typeof x === 'string' && x.trim())
      : [],
  };
}

export interface GeminiValidationResult {
  ok: boolean;
  validRecords: IngredientRecord[];
  ignoredNoise: string[];
  invalidNames: string[];
  error?: string;
  errorKind?: GeminiCallError['kind'];
}

export async function validateAndEnrichIngredientsWithGemini(
  ingredientNames: string[],
  apiKey: string,
  languageName?: string
): Promise<GeminiValidationResult> {
  if (ingredientNames.length === 0) {
    return { ok: true, validRecords: [], ignoredNoise: [], invalidNames: [] };
  }

  const validRecords: IngredientRecord[] = [];
  const ignoredNoise: string[] = [];
  const invalidNames: string[] = [];
  const BATCH_SIZE = 25;
  const langClause =
    languageName && languageName.toLowerCase() !== 'english'
      ? `6. Write ALL human-readable text fields (category, whyItAffectsYou, quickVerdict, bestFor, watchOutIf, keyBenefits) in natural, accurate ${languageName}. Keep "inciName" in standard INCI/English and "irritationRisk" as one of "Very Low"|"Low"|"Moderate"|"High". `
      : '';

  for (let i = 0; i < ingredientNames.length; i += BATCH_SIZE) {
    const batch = ingredientNames.slice(i, i + BATCH_SIZE);

    const prompt =
      'You are a clinical cosmetic chemist evaluating candidate strings as skincare or cosmetic ingredients. ' +
      `Input list: ${JSON.stringify(batch)}\n` +
      'Rules: ' +
      '1. Inputs do NOT need to be formal INCI names. Accept ANY real cosmetic, skincare, haircare, botanical, herbal, vitamin, mineral, acid, oil, butter, extract, peptide, ferment, polymer, surfactant, emulsifier, preservative, UV filter, colorant (CI 77891 etc.), fragrance component, concentration-annotated active (e.g. "Niacinamide 5%"), or common-language / Turkish / multilingual ingredient name (e.g. "Su", "Gliserin", "B5 Vitamini", "Hyaluronik Asit", "Gül Suyu", "Çay Ağacı Yağı", "Aloe Vera", "Shea Butter", "Snail Mucin", "Bakuchiol", "Tranexamic Acid", "1,2-Hexanediol", "C12-15 Alkyl Benzoate"). ' +
      '2. Tolerate minor OCR spelling typos on real ingredients by mapping "inciName" to the clean standard cosmetic or INCI name. ' +
      '3. Classify EVERY input item with "status": ' +
      '- "valid": Any real skincare/cosmetic/botanical/chemical/common ingredient (INCI or non-INCI, any language). ' +
      '- "label_noise": Non-ingredient packaging/label metadata that leaked from OCR (e.g. batch codes like "F.I.L. D215085/2", "Code F.I.L.", "Made in France", "12M", "24M", "50ml", "Organic", "May Contain", marketing taglines, footnote disclaimers). ' +
      '- "invalid": Obvious non-ingredient gibberish, random keyboard mashing (e.g. "asdasd123", "xyz999"), or completely unrelated everyday objects/words (e.g. "araba", "araba lastigi", "kalem", "bilgisayar", "hello world", "pizza"). ' +
      '4. Return exactly one result object per input string in the exact same order, copying "input" verbatim. ' +
      '5. For every "valid" item, assign accurate dermatological metadata: ' +
      'safetyScore MUST be an integer from 0 to 100 (90-98 very safe hydrators/solvents, 75-89 safe/mild, 50-65 fungal acne triggers or moderate irritants, 15-45 strong pore cloggers or harsh irritants). ' +
      'comedogenicRating MUST be integer 0-5. ' +
      'fungalAcneTrigger MUST be true for esters/fatty acids/polysorbates/stearates/distearates/oleates/most plant oils that feed Malassezia yeast (false for squalane, pure MCT, silicones, mineral oil, petrolatum, glycols, water, ceramides, hyaluronic acid, niacinamide). ' +
      'whyItAffectsYou: 1-2 clear clinical sentences. quickVerdict: 1-2 clear TL;DR sentences. bestFor: 2-4 short tags. watchOutIf: 1-3 concise bullets. keyBenefits: 2-4 concise bullets. ' +
      langClause +
      'Return ONLY valid JSON: {"results": [{"input": string, "status": "valid"|"label_noise"|"invalid", "isRealCosmeticIngredient": boolean, "inciName": string, "category": string, "safetyScore": number, "comedogenicRating": 0|1|2|3|4|5, "fungalAcneTrigger": boolean, "irritationRisk": "Very Low"|"Low"|"Moderate"|"High", "whyItAffectsYou": string, "quickVerdict": string, "bestFor": string[], "watchOutIf": string[], "keyBenefits": string[]}]}.';

    const res = await callGeminiJson<{ results?: RawGeminiIngredientItem[] }>({
      apiKey,
      parts: [{ text: prompt }],
      timeoutMs: 30000,
    });

    if (!res.ok) {
      return {
        ok: false,
        validRecords: [],
        ignoredNoise: [],
        invalidNames: [],
        error: res.error.message,
        errorKind: res.error.kind,
      };
    }

    const returned = Array.isArray(res.data.results) ? res.data.results : [];
    const byExact = new Map<string, RawGeminiIngredientItem>();
    const byNormalized = new Map<string, RawGeminiIngredientItem>();

    for (const row of returned) {
      if (row.input) {
        const lower = row.input.trim().toLowerCase();
        if (lower && !byExact.has(lower)) byExact.set(lower, row);
        const norm = normalizeIngredientKey(row.input);
        if (norm && !byNormalized.has(norm)) byNormalized.set(norm, row);
      }
    }

    for (let idx = 0; idx < batch.length; idx++) {
      const original = batch[idx];
      const exactKey = original.trim().toLowerCase();
      const normKey = normalizeIngredientKey(original);

      const match =
        byExact.get(exactKey) ??
        byNormalized.get(normKey) ??
        (returned.length === batch.length ? returned[idx] : undefined);

      if (!match) {
        invalidNames.push(original);
        continue;
      }

      const status =
        match.status ??
        (match.isRealCosmeticIngredient ? 'valid' : 'invalid');

      if (status === 'label_noise') {
        ignoredNoise.push(original);
        continue;
      }

      if (status !== 'valid') {
        invalidNames.push(original);
        continue;
      }

      validRecords.push(toIngredientRecord(match, original));
    }
  }

  return {
    ok: true,
    validRecords,
    ignoredNoise,
    invalidNames,
  };
}

export type GeminiIngredientSearchResult =
  | { ok: true; found: true; record: IngredientRecord }
  | { ok: true; found: false; reason: string }
  | { ok: false; error: string; errorKind?: GeminiCallError['kind'] };

export async function searchIngredientWithGemini(
  query: string,
  apiKey: string,
  languageName?: string
): Promise<GeminiIngredientSearchResult> {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      ok: true,
      found: false,
      reason: 'Please enter a skincare or cosmetic ingredient name.',
    };
  }

  const langClause =
    languageName && languageName.toLowerCase() !== 'english'
      ? `4. Write ALL human-readable text fields (reason, category, whyItAffectsYou, quickVerdict, bestFor, watchOutIf, keyBenefits) in natural, accurate ${languageName}. Keep "inciName" in standard INCI/English and "irritationRisk" as one of "Very Low"|"Low"|"Moderate"|"High". `
      : '';

  const prompt =
    `You are a clinical cosmetic chemist evaluating a user search query: ${JSON.stringify(trimmed)}\n` +
    'Rules: ' +
    '1. The query does NOT need to be a formal INCI name. Accept ANY real skincare, cosmetic, haircare, botanical, herbal, vitamin, mineral, acid, oil, butter, extract, peptide, ferment, polymer, surfactant, emulsifier, preservative, UV filter, colorant, chemical, or common-language / Turkish / English / multilingual ingredient name (e.g. "Bakuchiol", "Tranexamic Acid", "1,2-Hexanediol", "Gül Suyu", "Çay Ağacı Yağı", "B5 Vitamini", "Hyaluronik Asit", "Snail Mucin"). Tolerate minor spelling typos. ' +
    '2. Set "found": false ONLY if the query is obvious gibberish (e.g. "asdasd123") or an unrelated non-cosmetic word/object (e.g. "araba lastigi", "kalem", "pizza"). ' +
    '3. If "found": true, provide accurate dermatological metadata: ' +
    'inciName: clean standard cosmetic or INCI name. ' +
    'category: concise role (e.g. "Retinol alternative", "Soothing botanical extract", "Humectant"). ' +
    'safetyScore: integer from 0 to 100 (90-98 very safe, 75-89 safe/mild, 50-65 caution/fungal trigger, 15-45 strong pore clogger or harsh irritant). ' +
    'comedogenicRating: integer 0-5. ' +
    'fungalAcneTrigger: true for Malassezia-feeding esters/fatty acids/polysorbates/most plant oils, false otherwise. ' +
    'irritationRisk: "Very Low" | "Low" | "Moderate" | "High". ' +
    'whyItAffectsYou: 1-2 clear clinical sentences. ' +
    'quickVerdict: 1-2 clear TL;DR sentences. ' +
    'bestFor: 2-4 short tags. ' +
    'watchOutIf: 1-3 concise bullets. ' +
    'keyBenefits: 2-4 concise bullets. ' +
    langClause +
    'Return ONLY valid JSON: {"found": boolean, "reason": string, "inciName": string, "category": string, "safetyScore": number, "comedogenicRating": 0|1|2|3|4|5, "fungalAcneTrigger": boolean, "irritationRisk": "Very Low"|"Low"|"Moderate"|"High", "whyItAffectsYou": string, "quickVerdict": string, "bestFor": string[], "watchOutIf": string[], "keyBenefits": string[]}.';

  const res = await callGeminiJson<
    RawGeminiIngredientItem & { found?: boolean; reason?: string }
  >({
    apiKey,
    parts: [{ text: prompt }],
    timeoutMs: 22000,
  });

  if (!res.ok) {
    return {
      ok: false,
      error: res.error.message,
      errorKind: res.error.kind,
    };
  }

  if (!res.data.found) {
    return {
      ok: true,
      found: false,
      reason:
        res.data.reason?.trim() ||
        `"${trimmed}" does not appear to be a recognized skincare or cosmetic ingredient.`,
    };
  }

  return {
    ok: true,
    found: true,
    record: toIngredientRecord(res.data, trimmed),
  };
}
