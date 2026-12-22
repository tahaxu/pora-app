import type { IngredientRecord, IrritationRisk } from '../types/inci';

const GEMINI_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-3-flash-preview',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
] as const;

type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

interface GeminiCallError {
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

async function callGeminiJson<T>(params: {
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
        message: 'Gemini API key is missing.',
      },
    };
  }

  let lastMessage = 'Gemini service is temporarily unavailable.';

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

      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          error: {
            kind: 'auth',
            message:
              'Invalid or unauthorized Gemini API key. Check your key in Profile → AI Vision Scanner.',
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
      lastMessage = 'Network error or timeout while reaching Gemini.';
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    ok: false,
    error: {
      kind: 'unavailable',
      message: lastMessage,
    },
  };
}

export interface GeminiOcrExtractionResult {
  ok: boolean;
  hasIngredients: boolean;
  ingredients: string[];
  error?: string;
}

export async function extractIngredientsFromImageWithGemini(
  base64: string,
  apiKey: string
): Promise<GeminiOcrExtractionResult> {
  const prompt =
    'Inspect this image strictly for a real cosmetic or skincare INCI INGREDIENTS list (e.g., labeled INGREDIENTS, İÇİNDEKİLER, INGRÉDIENTS, INGREDIENTES, ZUTATEN, or a clear full comma-separated list of cosmetic chemicals on a back label). ' +
    'Rules: ' +
    '1. If the image is a front-of-bottle label with only marketing claims (such as "with 3 essential ceramides & hyaluronic acid"), a selfie, a random object, a receipt, or too blurry to read actual ingredients, return hasIngredients=false and ingredients=[]. ' +
    '2. If a real ingredients list is visible, transcribe EVERY visible ingredient verbatim in exact order, rejoining hyphenated line breaks (e.g. "Niacina-\\nmide" -> "Niacinamide"). ' +
    '3. Strip headers ("INGREDIENTS:", "İÇİNDEKİLER:"), trailing "Made in...", usage directions, warnings, batch codes, URLs, and barcodes. ' +
    '4. Do NOT guess or return brand/product names. ' +
    'Return ONLY valid JSON: {"hasIngredients": boolean, "reason": string, "ingredients": string[]}.';

  const result = await callGeminiJson<{
    hasIngredients?: boolean;
    reason?: string;
    ingredients?: string[];
  }>({
    apiKey,
    parts: [
      { text: prompt },
      { inlineData: { mimeType: 'image/jpeg', data: base64 } },
    ],
    timeoutMs: 26000,
  });

  if (!result.ok) {
    return {
      ok: false,
      hasIngredients: false,
      ingredients: [],
      error: result.error.message,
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

export interface GeminiValidationResult {
  ok: boolean;
  validRecords: IngredientRecord[];
  invalidNames: string[];
  error?: string;
}

export async function validateAndEnrichIngredientsWithGemini(
  ingredientNames: string[],
  apiKey: string
): Promise<GeminiValidationResult> {
  if (ingredientNames.length === 0) {
    return { ok: true, validRecords: [], invalidNames: [] };
  }

  const validRecords: IngredientRecord[] = [];
  const invalidNames: string[] = [];
  const BATCH_SIZE = 25;

  for (let i = 0; i < ingredientNames.length; i += BATCH_SIZE) {
    const batch = ingredientNames.slice(i, i + BATCH_SIZE);

    const prompt =
      'You are a clinical cosmetic chemist evaluating candidate strings as real cosmetic/skincare INCI ingredients. ' +
      `Input list: ${JSON.stringify(batch)}\n` +
      'Rules: ' +
      '1. Be STRICT about validation: random gibberish (e.g. "asdasd123"), everyday non-cosmetic objects or Turkish/English words that are not cosmetic ingredients (e.g. "araba lastigi", "kalem", "hello world"), pure numbers, or invented fake chemical names MUST have isRealCosmeticIngredient=false. ' +
      '2. Recognize legitimate INCI names, bilingual slash labels (e.g. "AQUA/WATER"), botanical extracts, polymers, crosspolymers, colorants (CI 77891, etc.), preservatives, and minor 1-letter OCR typos of real cosmetic ingredients (mapping inciName to the canonical INCI name). ' +
      '3. For every real ingredient (isRealCosmeticIngredient=true), assign accurate dermatological metadata: ' +
      'safetyScore MUST be an integer from 0 to 100 (90-98 very safe hydrators/solvents, 75-89 safe/mild, 50-65 fungal acne triggers or moderate irritants, 15-45 strong pore cloggers or harsh irritants). ' +
      'comedogenicRating MUST be integer 0-5. ' +
      'fungalAcneTrigger MUST be true for esters/fatty acids/polysorbates/stearates/distearates/oleates/most plant oils that feed Malassezia yeast (false for squalane, pure MCT, silicones, mineral oil, petrolatum, glycols, water, ceramides, hyaluronic acid, niacinamide). ' +
      'Return ONLY valid JSON: {"results": [{"input": string, "isRealCosmeticIngredient": boolean, "inciName": string, "category": string, "safetyScore": number, "comedogenicRating": 0|1|2|3|4|5, "fungalAcneTrigger": boolean, "irritationRisk": "Very Low"|"Low"|"Moderate"|"High", "whyItAffectsYou": string, "quickVerdict": string, "bestFor": string[], "watchOutIf": string[], "keyBenefits": string[]}]}.';

    const res = await callGeminiJson<{ results?: RawGeminiIngredientItem[] }>({
      apiKey,
      parts: [{ text: prompt }],
      timeoutMs: 28000,
    });

    if (!res.ok) {
      return {
        ok: false,
        validRecords: [],
        invalidNames: [],
        error: res.error.message,
      };
    }

    const returned = Array.isArray(res.data.results) ? res.data.results : [];
    const byInput = new Map<string, RawGeminiIngredientItem>();
    for (const row of returned) {
      if (row.input) {
        byInput.set(row.input.trim().toLowerCase(), row);
      }
    }

    for (let idx = 0; idx < batch.length; idx++) {
      const original = batch[idx];
      const match = byInput.get(original.trim().toLowerCase()) ?? returned[idx];

      if (!match || !match.isRealCosmeticIngredient) {
        invalidNames.push(original);
        continue;
      }

      const inciName = (match.inciName || original).trim();
      const aliases = Array.from(
        new Set(
          [original.trim().toLowerCase(), inciName.toLowerCase()].filter(
            Boolean
          )
        )
      );

      validRecords.push({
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
          'Real cosmetic INCI ingredient evaluated by clinical AI.'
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
      });
    }
  }

  return {
    ok: true,
    validRecords,
    invalidNames,
  };
}
