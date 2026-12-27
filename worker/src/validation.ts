import { ALLOWED_LANGUAGES } from './prompts';
import type {
  GenerateRoutineResponse,
  IngredientRecord,
  IrritationRisk,
  OcrIngredientsResponse,
  ProxyRequestPayload,
  RoutineProductInput,
  SearchIngredientResponse,
  SupportedMimeType,
  TranslateIngredientsResponse,
  TranslationInputItem,
  ValidateIngredientsResponse,
  ValidationResultItem,
} from './types';

export const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB JSON request body limit
export const MAX_IMAGE_BYTES = 1_500_000; // 1.5 MB decoded image limit
const MAX_INGREDIENTS_PER_BATCH = 25;
const MAX_INGREDIENT_LENGTH = 80;
const MAX_SEARCH_QUERY_LENGTH = 80;
const MAX_TRANSLATE_ITEMS = 12;
const MAX_ROUTINE_PRODUCTS = 30;
const MAX_FIELD_LENGTH = 600;
const MAX_ARRAY_LEN = 8;

const ALLOWED_SKIN_TYPES = new Set(['oily', 'combination', 'normal', 'dry']);
const ALLOWED_CONCERNS = new Set([
  'comedones',
  'inflammatory',
  'fungal',
  'sensitivity',
]);

const ALLOWED_MIME_TYPES = new Set<SupportedMimeType>([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const BASE64_REGEX = /^[A-Za-z0-9+/]+={0,2}$/;

const FORBIDDEN_ROOT_KEYS = new Set([
  'prompt',
  'systemInstruction',
  'system_instruction',
  'contents',
  'parts',
  'model',
  'apiKey',
  'api_key',
  'generationConfig',
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeIngredientKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b\d+(?:[.,]\d+)?\s*%/g, ' ')
    .replace(/[*†‡•·▪●.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function slugifyId(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `ing-${Date.now()}`
  );
}

function sanitizeLanguage(value: unknown, fallback = 'English'): string | null {
  if (value === undefined) return fallback;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!ALLOWED_LANGUAGES.has(trimmed)) return null;
  return trimmed;
}

function estimateBase64DecodedBytes(b64: string): number {
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.floor((b64.length * 3) / 4) - padding;
}

function assertOnlyKeys(obj: Record<string, unknown>, allowed: string[]): boolean {
  const allowedSet = new Set(allowed);
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_ROOT_KEYS.has(key) || !allowedSet.has(key)) {
      return false;
    }
  }
  return true;
}

export async function readBoundedJsonBody(
  request: Request,
  maxBytes = MAX_BODY_BYTES
): Promise<
  | { ok: true; data: unknown }
  | { ok: false; status: 400 | 413; error: string; message: string }
> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return {
        ok: false,
        status: 413,
        error: 'payload_too_large',
        message: 'Request body exceeds the maximum allowed size.',
      };
    }
  }

  if (!request.body) {
    return {
      ok: false,
      status: 400,
      error: 'empty_body',
      message: 'Request body is required.',
    };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return {
        ok: false,
        status: 413,
        error: 'payload_too_large',
        message: 'Request body exceeds the maximum allowed size.',
      };
    }
    chunks.push(value);
  }

  if (totalBytes === 0) {
    return {
      ok: false,
      status: 400,
      error: 'empty_body',
      message: 'Request body is required.',
    };
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(combined);
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return {
      ok: false,
      status: 400,
      error: 'invalid_json',
      message: 'Request body must be valid UTF-8 JSON.',
    };
  }
}

export function validateProxyRequest(
  raw: unknown
):
  | { ok: true; payload: ProxyRequestPayload }
  | { ok: false; error: string; message: string } {
  if (!isPlainObject(raw)) {
    return {
      ok: false,
      error: 'invalid_payload',
      message: 'Payload must be a JSON object.',
    };
  }

  for (const forbidden of FORBIDDEN_ROOT_KEYS) {
    if (forbidden in raw) {
      return {
        ok: false,
        error: 'forbidden_field',
        message: 'Free-form prompts and upstream overrides are not allowed.',
      };
    }
  }

  const action = raw.action;
  if (typeof action !== 'string') {
    return {
      ok: false,
      error: 'missing_action',
      message: 'A valid action field is required.',
    };
  }

  if (action === 'ocr_ingredients') {
    if (!assertOnlyKeys(raw, ['action', 'imageBase64', 'mimeType'])) {
      return {
        ok: false,
        error: 'invalid_fields',
        message: 'Unexpected fields in ocr_ingredients payload.',
      };
    }
    const mimeType = raw.mimeType;
    if (
      typeof mimeType !== 'string' ||
      !ALLOWED_MIME_TYPES.has(mimeType as SupportedMimeType)
    ) {
      return {
        ok: false,
        error: 'invalid_mime_type',
        message: 'mimeType must be image/jpeg, image/png, or image/webp.',
      };
    }
    if (typeof raw.imageBase64 !== 'string') {
      return {
        ok: false,
        error: 'invalid_image',
        message: 'imageBase64 must be a base64 string.',
      };
    }
    const cleaned = raw.imageBase64.replace(/\s+/g, '');
    if (
      cleaned.length < 16 ||
      cleaned.length % 4 !== 0 ||
      !BASE64_REGEX.test(cleaned)
    ) {
      return {
        ok: false,
        error: 'invalid_image',
        message: 'imageBase64 is not valid base64 data.',
      };
    }
    if (estimateBase64DecodedBytes(cleaned) > MAX_IMAGE_BYTES) {
      return {
        ok: false,
        error: 'image_too_large',
        message: 'Compressed image exceeds maximum allowed size (1.5 MB).',
      };
    }
    return {
      ok: true,
      payload: {
        action: 'ocr_ingredients',
        imageBase64: cleaned,
        mimeType: mimeType as SupportedMimeType,
      },
    };
  }

  if (action === 'validate_ingredients') {
    if (!assertOnlyKeys(raw, ['action', 'ingredients', 'language'])) {
      return {
        ok: false,
        error: 'invalid_fields',
        message: 'Unexpected fields in validate_ingredients payload.',
      };
    }
    if (!Array.isArray(raw.ingredients) || raw.ingredients.length === 0) {
      return {
        ok: false,
        error: 'invalid_ingredients',
        message: 'ingredients must be a non-empty array of strings.',
      };
    }
    if (raw.ingredients.length > MAX_INGREDIENTS_PER_BATCH) {
      return {
        ok: false,
        error: 'batch_too_large',
        message: `At most ${MAX_INGREDIENTS_PER_BATCH} ingredients per request.`,
      };
    }
    const sanitized: string[] = [];
    for (const item of raw.ingredients) {
      if (typeof item !== 'string') {
        return {
          ok: false,
          error: 'invalid_ingredients',
          message: 'Each ingredient must be a string.',
        };
      }
      const trimmed = item.trim();
      if (!trimmed || trimmed.length > MAX_INGREDIENT_LENGTH) {
        return {
          ok: false,
          error: 'invalid_ingredients',
          message: 'Ingredient names must be 1 to 80 characters long.',
        };
      }
      sanitized.push(trimmed);
    }
    const language = sanitizeLanguage(raw.language);
    if (!language) {
      return {
        ok: false,
        error: 'invalid_language',
        message: 'Unsupported language value.',
      };
    }
    return {
      ok: true,
      payload: {
        action: 'validate_ingredients',
        ingredients: sanitized,
        language,
      },
    };
  }

  if (action === 'search_ingredient') {
    if (!assertOnlyKeys(raw, ['action', 'query', 'language'])) {
      return {
        ok: false,
        error: 'invalid_fields',
        message: 'Unexpected fields in search_ingredient payload.',
      };
    }
    if (typeof raw.query !== 'string') {
      return {
        ok: false,
        error: 'invalid_query',
        message: 'query must be a string.',
      };
    }
    const trimmed = raw.query.trim();
    if (trimmed.length < 2 || trimmed.length > MAX_SEARCH_QUERY_LENGTH) {
      return {
        ok: false,
        error: 'invalid_query',
        message: 'query must be between 2 and 80 characters.',
      };
    }
    const language = sanitizeLanguage(raw.language);
    if (!language) {
      return {
        ok: false,
        error: 'invalid_language',
        message: 'Unsupported language value.',
      };
    }
    return {
      ok: true,
      payload: {
        action: 'search_ingredient',
        query: trimmed,
        language,
      },
    };
  }

  if (action === 'translate_ingredients') {
    if (!assertOnlyKeys(raw, ['action', 'items', 'language'])) {
      return {
        ok: false,
        error: 'invalid_fields',
        message: 'Unexpected fields in translate_ingredients payload.',
      };
    }
    const language = sanitizeLanguage(raw.language, '');
    if (!language || language === 'English') {
      return {
        ok: false,
        error: 'invalid_language',
        message: 'A supported non-English target language is required.',
      };
    }
    if (!Array.isArray(raw.items) || raw.items.length === 0) {
      return {
        ok: false,
        error: 'invalid_items',
        message: 'items must be a non-empty array.',
      };
    }
    if (raw.items.length > MAX_TRANSLATE_ITEMS) {
      return {
        ok: false,
        error: 'batch_too_large',
        message: `At most ${MAX_TRANSLATE_ITEMS} items per translation request.`,
      };
    }

    const items: TranslationInputItem[] = [];
    for (const entry of raw.items) {
      if (
        !isPlainObject(entry) ||
        !assertOnlyKeys(entry, [
          'id',
          'category',
          'quickVerdict',
          'whyItAffectsYou',
          'bestFor',
          'watchOutIf',
          'keyBenefits',
        ])
      ) {
        return {
          ok: false,
          error: 'invalid_items',
          message: 'Each translation item must contain only allowed fields.',
        };
      }
      const id = typeof entry.id === 'string' ? entry.id.trim() : '';
      const category =
        typeof entry.category === 'string' ? entry.category.trim() : '';
      const quickVerdict =
        typeof entry.quickVerdict === 'string' ? entry.quickVerdict.trim() : '';
      const whyItAffectsYou =
        typeof entry.whyItAffectsYou === 'string'
          ? entry.whyItAffectsYou.trim()
          : '';
      if (
        !id ||
        id.length > 100 ||
        category.length > 120 ||
        quickVerdict.length > MAX_FIELD_LENGTH ||
        whyItAffectsYou.length > MAX_FIELD_LENGTH
      ) {
        return {
          ok: false,
          error: 'invalid_items',
          message: 'Translation item field exceeds allowed bounds.',
        };
      }
      const bestFor = sanitizeStringArray(entry.bestFor);
      const watchOutIf = sanitizeStringArray(entry.watchOutIf);
      const keyBenefits = sanitizeStringArray(entry.keyBenefits);
      if (!bestFor || !watchOutIf || !keyBenefits) {
        return {
          ok: false,
          error: 'invalid_items',
          message: 'Translation array fields must be bounded string arrays.',
        };
      }
      items.push({
        id,
        category,
        quickVerdict,
        whyItAffectsYou,
        bestFor,
        watchOutIf,
        keyBenefits,
      });
    }

    return {
      ok: true,
      payload: {
        action: 'translate_ingredients',
        items,
        language,
      },
    };
  }

  if (action === 'generate_routine') {
    if (
      !assertOnlyKeys(raw, [
        'action',
        'products',
        'skinType',
        'concerns',
        'language',
      ])
    ) {
      return {
        ok: false,
        error: 'invalid_fields',
        message: 'Unexpected fields in generate_routine payload.',
      };
    }

    if (
      typeof raw.skinType !== 'string' ||
      !ALLOWED_SKIN_TYPES.has(raw.skinType)
    ) {
      return {
        ok: false,
        error: 'invalid_skin_type',
        message: 'Unsupported skinType value.',
      };
    }

    if (!Array.isArray(raw.concerns) || raw.concerns.length > 4) {
      return {
        ok: false,
        error: 'invalid_concerns',
        message: 'concerns must be an array of supported skin concerns.',
      };
    }
    const concerns: ('comedones' | 'inflammatory' | 'fungal' | 'sensitivity')[] = [];
    for (const c of raw.concerns) {
      if (typeof c !== 'string' || !ALLOWED_CONCERNS.has(c)) {
        return {
          ok: false,
          error: 'invalid_concerns',
          message: 'Unsupported concern value.',
        };
      }
      concerns.push(c as 'comedones' | 'inflammatory' | 'fungal' | 'sensitivity');
    }

    if (!Array.isArray(raw.products) || raw.products.length === 0) {
      return {
        ok: false,
        error: 'invalid_products',
        message: 'products must be a non-empty array.',
      };
    }
    if (raw.products.length > MAX_ROUTINE_PRODUCTS) {
      return {
        ok: false,
        error: 'batch_too_large',
        message: `At most ${MAX_ROUTINE_PRODUCTS} products per routine request.`,
      };
    }

    const products: RoutineProductInput[] = [];
    for (const entry of raw.products) {
      if (
        !isPlainObject(entry) ||
        !assertOnlyKeys(entry, ['id', 'name', 'brand', 'category', 'actives'])
      ) {
        return {
          ok: false,
          error: 'invalid_products',
          message: 'Each product must contain only allowed fields.',
        };
      }
      const id = typeof entry.id === 'string' ? entry.id.trim() : '';
      const name = typeof entry.name === 'string' ? entry.name.trim() : '';
      const brand = typeof entry.brand === 'string' ? entry.brand.trim() : '';
      const category =
        typeof entry.category === 'string' ? entry.category.trim() : 'Skincare';
      if (
        !id ||
        id.length > 100 ||
        !name ||
        name.length > 120 ||
        brand.length > 100 ||
        category.length > 60
      ) {
        return {
          ok: false,
          error: 'invalid_products',
          message: 'Product field exceeds allowed bounds.',
        };
      }
      const actives = sanitizeStringArray(entry.actives ?? []);
      if (!actives) {
        return {
          ok: false,
          error: 'invalid_products',
          message: 'Product actives must be a bounded string array.',
        };
      }
      products.push({
        id,
        name,
        ...(brand ? { brand } : {}),
        category: category || 'Skincare',
        actives,
      });
    }

    const language = sanitizeLanguage(raw.language);
    if (!language) {
      return {
        ok: false,
        error: 'invalid_language',
        message: 'Unsupported language value.',
      };
    }

    return {
      ok: true,
      payload: {
        action: 'generate_routine',
        products,
        skinType: raw.skinType as 'oily' | 'combination' | 'normal' | 'dry',
        concerns,
        language,
      },
    };
  }

  return {
    ok: false,
    error: 'invalid_action',
    message: `Unsupported action: ${action}`,
  };
}

function sanitizeStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > MAX_ARRAY_LEN) return null;
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || item.length > MAX_FIELD_LENGTH) return null;
    out.push(item.trim());
  }
  return out;
}

function normalizeIrritation(value: unknown): IrritationRisk {
  const lower = typeof value === 'string' ? value.toLowerCase() : '';
  if (lower.includes('high')) return 'High';
  if (lower.includes('mod')) return 'Moderate';
  if (lower.includes('very')) return 'Very Low';
  return 'Low';
}

function normalizeSafetyScore(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  const scaled = raw > 0 && raw <= 1 ? raw * 100 : raw;
  return Math.max(10, Math.min(98, Math.round(scaled)));
}

function normalizeComedogenic(raw: unknown): (0 | 1 | 2 | 3 | 4 | 5) | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  return Math.max(0, Math.min(5, Math.round(raw))) as 0 | 1 | 2 | 3 | 4 | 5;
}

function toStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    .map((x) => x.trim().slice(0, MAX_FIELD_LENGTH))
    .slice(0, MAX_ARRAY_LEN);
}

function toIngredientRecord(
  row: Record<string, unknown>,
  originalInput: string
): IngredientRecord | null {
  const inciName =
    typeof row.inciName === 'string' && row.inciName.trim()
      ? row.inciName.trim().slice(0, 120)
      : originalInput.trim().slice(0, 120);
  const safetyScore = normalizeSafetyScore(row.safetyScore);
  const comedogenicRating = normalizeComedogenic(row.comedogenicRating);
  if (!inciName || safetyScore === null || comedogenicRating === null) {
    return null;
  }

  const aliases = Array.from(
    new Set(
      [
        originalInput.trim().toLowerCase(),
        normalizeIngredientKey(originalInput),
        inciName.toLowerCase(),
        normalizeIngredientKey(inciName),
      ].filter(Boolean)
    )
  );

  return {
    id: `ai-${slugifyId(inciName)}`,
    inciName,
    aliases,
    category:
      typeof row.category === 'string' && row.category.trim()
        ? row.category.trim().slice(0, 120)
        : 'Cosmetic ingredient',
    safetyScore,
    comedogenicRating,
    fungalAcneTrigger: Boolean(row.fungalAcneTrigger),
    irritationRisk: normalizeIrritation(row.irritationRisk),
    whyItAffectsYou:
      typeof row.whyItAffectsYou === 'string' && row.whyItAffectsYou.trim()
        ? row.whyItAffectsYou.trim().slice(0, MAX_FIELD_LENGTH)
        : 'Evaluated dynamically against your skin type and acne trigger filters.',
    quickVerdict:
      typeof row.quickVerdict === 'string' && row.quickVerdict.trim()
        ? row.quickVerdict.trim().slice(0, MAX_FIELD_LENGTH)
        : 'Cosmetic ingredient evaluated dynamically by PoreCheck AI.',
    bestFor: toStringList(row.bestFor),
    watchOutIf: toStringList(row.watchOutIf),
    keyBenefits: toStringList(row.keyBenefits),
  };
}

export function validateOcrResponse(raw: unknown): OcrIngredientsResponse {
  if (!isPlainObject(raw)) {
    return {
      status: 'UNCLEAR',
      ingredients: [],
      reason: 'Could not read a clear ingredients list from this photo.',
    };
  }

  const clarity = raw.clarity;
  const hasIngredients = raw.hasIngredients === true;
  const reason =
    typeof raw.reason === 'string' && raw.reason.trim()
      ? raw.reason.trim().slice(0, 240)
      : 'Photo is blurry or does not show a clear ingredients list.';

  const list = Array.isArray(raw.ingredients)
    ? raw.ingredients
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim())
        .filter((item) => item.length >= 2 && item.length <= 120)
        .slice(0, 120)
    : [];

  if (clarity === 'unclear' || !hasIngredients || list.length === 0) {
    return {
      status: 'UNCLEAR',
      ingredients: [],
      reason,
    };
  }

  return {
    status: 'OK',
    ingredients: list,
  };
}

export function validateBatchValidationResponse(
  raw: unknown,
  batch: string[]
): ValidateIngredientsResponse {
  if (!isPlainObject(raw) || !Array.isArray(raw.results)) {
    return {
      status: 'UNCLEAR',
      results: [],
      reason: 'Ingredient validation result was ambiguous.',
    };
  }

  const returned = raw.results.filter(isPlainObject);
  if (returned.length === 0) {
    return {
      status: 'UNCLEAR',
      results: [],
      reason: 'Ingredient validation result was empty.',
    };
  }

  const byExact = new Map<string, Record<string, unknown>>();
  const byNorm = new Map<string, Record<string, unknown>>();

  for (const row of returned) {
    if (typeof row.input === 'string' && row.input.trim()) {
      const lower = row.input.trim().toLowerCase();
      if (!byExact.has(lower)) byExact.set(lower, row);
      const norm = normalizeIngredientKey(row.input);
      if (norm && !byNorm.has(norm)) byNorm.set(norm, row);
    }
  }

  const results: ValidationResultItem[] = [];
  for (let idx = 0; idx < batch.length; idx++) {
    const original = batch[idx];
    const match =
      byExact.get(original.trim().toLowerCase()) ??
      byNorm.get(normalizeIngredientKey(original)) ??
      (returned.length === batch.length ? returned[idx] : undefined);

    if (!match) {
      return {
        status: 'UNCLEAR',
        results: [],
        reason: 'Could not verify every ingredient in the list.',
      };
    }

    const status =
      match.status === 'valid' ||
      match.status === 'label_noise' ||
      match.status === 'invalid'
        ? match.status
        : null;

    if (!status) {
      return {
        status: 'UNCLEAR',
        results: [],
        reason: 'Model returned an unrecognized ingredient status.',
      };
    }

    if (status === 'valid') {
      const record = toIngredientRecord(match, original);
      if (!record) {
        return {
          status: 'UNCLEAR',
          results: [],
          reason: 'Ingredient metadata was incomplete.',
        };
      }
      results.push({ input: original, status: 'valid', record });
    } else {
      results.push({ input: original, status });
    }
  }

  return {
    status: 'OK',
    results,
  };
}

export function validateSearchResponse(
  raw: unknown,
  query: string
): SearchIngredientResponse {
  if (!isPlainObject(raw)) {
    return {
      status: 'UNCLEAR',
      found: false,
      reason: 'Could not determine a clear ingredient result.',
    };
  }

  const reason =
    typeof raw.reason === 'string' && raw.reason.trim()
      ? raw.reason.trim().slice(0, 300)
      : undefined;

  if (raw.unclear === true) {
    return {
      status: 'UNCLEAR',
      found: false,
      reason: reason || 'Search query was ambiguous.',
    };
  }

  if (raw.found === false) {
    return {
      status: 'OK',
      found: false,
      reason:
        reason ||
        `"${query}" does not appear to be a recognized skincare or cosmetic ingredient.`,
    };
  }

  if (raw.found === true) {
    const record = toIngredientRecord(raw, query);
    if (!record) {
      return {
        status: 'UNCLEAR',
        found: false,
        reason: 'Returned ingredient details were incomplete.',
      };
    }
    return {
      status: 'OK',
      found: true,
      record,
    };
  }

  return {
    status: 'UNCLEAR',
    found: false,
    reason: 'Model returned an ambiguous search response.',
  };
}

export function validateTranslationResponse(
  raw: unknown,
  sourceItems: TranslationInputItem[]
): TranslateIngredientsResponse {
  if (!isPlainObject(raw) || !Array.isArray(raw.items)) {
    return {
      status: 'UNCLEAR',
      items: [],
      reason: 'Translation response was invalid.',
    };
  }

  const candidates = raw.items.filter(isPlainObject);
  const byId = new Map<string, Record<string, unknown>>();
  for (const item of candidates) {
    if (typeof item.id === 'string' && item.id.trim()) {
      byId.set(item.id.trim(), item);
    }
  }

  const items = [];
  for (const src of sourceItems) {
    const cand = byId.get(src.id);
    if (!cand) continue;
    const str = (val: unknown, fallback: string) =>
      typeof val === 'string' && val.trim()
        ? val.trim().slice(0, MAX_FIELD_LENGTH)
        : fallback;
    const arr = (val: unknown, fallback: string[]) =>
      Array.isArray(val) &&
      val.length === fallback.length &&
      val.every((x) => typeof x === 'string')
        ? val.map((x) => (x as string).trim().slice(0, MAX_FIELD_LENGTH))
        : fallback;

    items.push({
      id: src.id,
      category: str(cand.category, src.category),
      quickVerdict: str(cand.quickVerdict, src.quickVerdict),
      whyItAffectsYou: str(cand.whyItAffectsYou, src.whyItAffectsYou),
      bestFor: arr(cand.bestFor, src.bestFor),
      watchOutIf: arr(cand.watchOutIf, src.watchOutIf),
      keyBenefits: arr(cand.keyBenefits, src.keyBenefits),
    });
  }

  if (items.length === 0) {
    return {
      status: 'UNCLEAR',
      items: [],
      reason: 'No valid translations returned.',
    };
  }

  return {
    status: 'OK',
    items,
  };
}

export function validateRoutineResponse(
  raw: unknown,
  products: RoutineProductInput[]
): GenerateRoutineResponse {
  if (!isPlainObject(raw)) {
    return {
      status: 'UNCLEAR',
      morning: [],
      noon: [],
      evening: [],
      reason: 'Routine response was invalid.',
    };
  }

  const validIds = new Set(products.map((p) => p.id));
  const cleanIds = (value: unknown): string[] => {
    if (!Array.isArray(value)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of value) {
      if (typeof item !== 'string') continue;
      const trimmed = item.trim();
      if (!trimmed || !validIds.has(trimmed) || seen.has(trimmed)) continue;
      seen.add(trimmed);
      out.push(trimmed);
    }
    return out;
  };

  const morning = cleanIds(raw.morning);
  const noon = cleanIds(raw.noon);
  const evening = cleanIds(raw.evening);

  if (morning.length === 0 && noon.length === 0 && evening.length === 0) {
    return {
      status: 'UNCLEAR',
      morning: [],
      noon: [],
      evening: [],
      reason: 'Could not organize products into a valid routine.',
    };
  }

  const summary =
    typeof raw.summary === 'string' && raw.summary.trim()
      ? raw.summary.trim().slice(0, 300)
      : undefined;

  return {
    status: 'OK',
    morning,
    noon,
    evening,
    summary,
  };
}
