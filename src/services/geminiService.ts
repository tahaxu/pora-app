import type { IngredientRecord } from '../types/inci';

export type ProxyCallErrorKind =
  | 'not_configured'
  | 'rate_limited'
  | 'auth'
  | 'bad_request'
  | 'network'
  | 'unavailable'
  | 'aborted';

export interface ProxyCallError {
  kind: ProxyCallErrorKind;
  message: string;
  status?: number;
}

type ProxyCallResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ProxyCallError };

export type SupportedProxyMimeType = 'image/jpeg' | 'image/png' | 'image/webp';

function readAiProxyUrl(): string {
  const raw =
    typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_AI_PROXY_URL
      ? process.env.EXPO_PUBLIC_AI_PROXY_URL.trim()
      : '';
  if (!raw) return '';
  const cleaned = raw.replace(/\/+$/, '');
  if (!/^https?:\/\/.+/i.test(cleaned)) return '';
  return cleaned;
}

const AI_PROXY_URL = readAiProxyUrl();

export function isAiProxyConfigured(): boolean {
  return AI_PROXY_URL.length > 0;
}

function linkAbortSignal(
  target: AbortController,
  external?: AbortSignal
): () => void {
  if (!external) return () => undefined;
  if (external.aborted) {
    target.abort();
    return () => undefined;
  }
  const onAbort = () => target.abort();
  external.addEventListener('abort', onAbort);
  return () => external.removeEventListener('abort', onAbort);
}

/**
 * Sends a structured action payload to the PoreCheck Cloudflare Worker proxy.
 * Never includes any API key or free-form prompt from the client.
 */
async function postToAiProxy<T>(params: {
  payload: Record<string, unknown>;
  timeoutMs?: number;
  signal?: AbortSignal;
}): Promise<ProxyCallResult<T>> {
  if (!AI_PROXY_URL) {
    return {
      ok: false,
      error: {
        kind: 'not_configured',
        message: 'Online AI analysis is currently unavailable.',
      },
    };
  }

  if (params.signal?.aborted) {
    return {
      ok: false,
      error: {
        kind: 'aborted',
        message: 'Request cancelled.',
      },
    };
  }

  const controller = new AbortController();
  let timedOut = false;
  const unlink = linkAbortSignal(controller, params.signal);
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, params.timeoutMs ?? 24_000);

  try {
    const response = await fetch(AI_PROXY_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        // Future RevenueCat verification hook:
        // 'X-App-User-Id': appUserId,
      },
      body: JSON.stringify(params.payload),
    });

    const parsedBody = (await response.json().catch(() => null)) as
      | (Record<string, unknown> & { message?: string })
      | null;

    if (!response.ok) {
      const serverMsg =
        typeof parsedBody?.message === 'string' && parsedBody.message.trim()
          ? parsedBody.message.trim()
          : `AI proxy returned HTTP ${response.status}.`;

      if (response.status === 429) {
        return {
          ok: false,
          error: { kind: 'rate_limited', status: 429, message: serverMsg },
        };
      }
      if (response.status === 401 || response.status === 403) {
        return {
          ok: false,
          error: { kind: 'auth', status: response.status, message: serverMsg },
        };
      }
      if (
        response.status === 400 ||
        response.status === 413 ||
        response.status === 415
      ) {
        return {
          ok: false,
          error: {
            kind: 'bad_request',
            status: response.status,
            message: serverMsg,
          },
        };
      }
      return {
        ok: false,
        error: {
          kind: 'unavailable',
          status: response.status,
          message: serverMsg,
        },
      };
    }

    if (!parsedBody) {
      return {
        ok: false,
        error: {
          kind: 'unavailable',
          status: response.status,
          message: 'AI proxy returned an invalid response.',
        },
      };
    }

    return { ok: true, data: parsedBody as T };
  } catch {
    if (params.signal?.aborted && !timedOut) {
      return {
        ok: false,
        error: {
          kind: 'aborted',
          message: 'Request cancelled.',
        },
      };
    }
    return {
      ok: false,
      error: {
        kind: 'network',
        message: 'Could not reach AI proxy or request timed out.',
      },
    };
  } finally {
    clearTimeout(timer);
    unlink();
  }
}

export interface ProxyOcrExtractionResult {
  ok: boolean;
  unclear?: boolean;
  hasIngredients: boolean;
  ingredients: string[];
  error?: string;
  errorKind?: ProxyCallErrorKind;
}

export async function extractIngredientsFromImageWithProxy(params: {
  base64: string;
  mimeType?: SupportedProxyMimeType;
  signal?: AbortSignal;
}): Promise<ProxyOcrExtractionResult> {
  const mimeType: SupportedProxyMimeType =
    params.mimeType === 'image/png' || params.mimeType === 'image/webp'
      ? params.mimeType
      : 'image/jpeg';

  const result = await postToAiProxy<{
    status?: 'OK' | 'UNCLEAR';
    ingredients?: string[];
    reason?: string;
  }>({
    payload: {
      action: 'ocr_ingredients',
      imageBase64: params.base64,
      mimeType,
    },
    timeoutMs: 26_000,
    signal: params.signal,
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

  if (result.data.status === 'UNCLEAR' || list.length === 0) {
    return {
      ok: false,
      unclear: true,
      hasIngredients: false,
      ingredients: [],
      error:
        result.data.reason ||
        'Photo is blurry or no clear ingredients list was found.',
    };
  }

  return {
    ok: true,
    hasIngredients: true,
    ingredients: list,
  };
}

export interface ProxyValidationResult {
  ok: boolean;
  unclear?: boolean;
  validRecords: IngredientRecord[];
  ignoredNoise: string[];
  invalidNames: string[];
  error?: string;
  errorKind?: ProxyCallErrorKind;
}

export async function validateAndEnrichIngredientsWithProxy(params: {
  ingredientNames: string[];
  languageName?: string;
  signal?: AbortSignal;
}): Promise<ProxyValidationResult> {
  if (params.ingredientNames.length === 0) {
    return { ok: true, validRecords: [], ignoredNoise: [], invalidNames: [] };
  }

  const validRecords: IngredientRecord[] = [];
  const ignoredNoise: string[] = [];
  const invalidNames: string[] = [];
  const BATCH_SIZE = 25;

  for (let i = 0; i < params.ingredientNames.length; i += BATCH_SIZE) {
    const batch = params.ingredientNames.slice(i, i + BATCH_SIZE);
    const payload: Record<string, unknown> = {
      action: 'validate_ingredients',
      ingredients: batch,
    };
    if (params.languageName) {
      payload.language = params.languageName;
    }

    const res = await postToAiProxy<{
      status?: 'OK' | 'UNCLEAR';
      reason?: string;
      results?: {
        input?: string;
        status?: 'valid' | 'label_noise' | 'invalid';
        record?: IngredientRecord;
      }[];
    }>({
      payload,
      timeoutMs: 28_000,
      signal: params.signal,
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

    if (res.data.status === 'UNCLEAR' || !Array.isArray(res.data.results)) {
      return {
        ok: false,
        unclear: true,
        validRecords: [],
        ignoredNoise: [],
        invalidNames: [],
        error: res.data.reason || 'Could not clearly verify the ingredient list.',
        errorKind: 'unavailable',
      };
    }

    for (const row of res.data.results) {
      const input = typeof row.input === 'string' ? row.input : '';
      if (row.status === 'label_noise') {
        if (input) ignoredNoise.push(input);
      } else if (row.status === 'valid' && row.record) {
        validRecords.push(row.record);
      } else if (input) {
        invalidNames.push(input);
      }
    }
  }

  return {
    ok: true,
    validRecords,
    ignoredNoise,
    invalidNames,
  };
}

export type ProxyIngredientSearchResult =
  | { ok: true; found: true; record: IngredientRecord }
  | { ok: true; found: false; unclear?: boolean; reason: string }
  | { ok: false; error: string; errorKind?: ProxyCallErrorKind };

export async function searchIngredientWithProxy(params: {
  query: string;
  languageName?: string;
  signal?: AbortSignal;
}): Promise<ProxyIngredientSearchResult> {
  const trimmed = params.query.trim();
  if (trimmed.length < 2) {
    return {
      ok: true,
      found: false,
      reason: 'Please enter a skincare or cosmetic ingredient name.',
    };
  }

  const payload: Record<string, unknown> = {
    action: 'search_ingredient',
    query: trimmed,
  };
  if (params.languageName) {
    payload.language = params.languageName;
  }

  const res = await postToAiProxy<{
    status?: 'OK' | 'UNCLEAR';
    found?: boolean;
    record?: IngredientRecord;
    reason?: string;
  }>({
    payload,
    timeoutMs: 22_000,
    signal: params.signal,
  });

  if (!res.ok) {
    return {
      ok: false,
      error: res.error.message,
      errorKind: res.error.kind,
    };
  }

  if (res.data.status === 'UNCLEAR') {
    return {
      ok: true,
      found: false,
      unclear: true,
      reason:
        res.data.reason ||
        `"${trimmed}" could not be identified clearly. Try the exact INCI name.`,
    };
  }

  if (!res.data.found || !res.data.record) {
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
    record: res.data.record,
  };
}

export interface ProxyTranslationItem {
  id: string;
  category: string;
  quickVerdict: string;
  whyItAffectsYou: string;
  bestFor: string[];
  watchOutIf: string[];
  keyBenefits: string[];
}

export async function translateIngredientsWithProxy(params: {
  items: ProxyTranslationItem[];
  languageName: string;
  signal?: AbortSignal;
}): Promise<ProxyCallResult<{ status: 'OK' | 'UNCLEAR'; items: ProxyTranslationItem[] }>> {
  if (params.items.length === 0) {
    return { ok: true, data: { status: 'OK', items: [] } };
  }

  return postToAiProxy<{
    status: 'OK' | 'UNCLEAR';
    items: ProxyTranslationItem[];
  }>({
    payload: {
      action: 'translate_ingredients',
      items: params.items,
      language: params.languageName,
    },
    timeoutMs: 28_000,
    signal: params.signal,
  });
}

export interface RoutineProxyProduct {
  id: string;
  name: string;
  brand?: string;
  category: string;
  actives: string[];
}

export interface ProxyGenerateRoutineResult {
  ok: boolean;
  unclear?: boolean;
  morning: string[];
  noon: string[];
  evening: string[];
  summary?: string;
  error?: string;
  errorKind?: ProxyCallErrorKind;
}

export async function generateRoutineWithProxy(params: {
  products: RoutineProxyProduct[];
  skinType: 'oily' | 'combination' | 'normal' | 'dry';
  concerns: ('comedones' | 'inflammatory' | 'fungal' | 'sensitivity')[];
  languageName?: string;
  signal?: AbortSignal;
}): Promise<ProxyGenerateRoutineResult> {
  if (params.products.length === 0) {
    return {
      ok: false,
      morning: [],
      noon: [],
      evening: [],
      error: 'No products available to build a routine.',
      errorKind: 'bad_request',
    };
  }

  const sanitizedProducts = params.products.slice(0, 30).map((item) => ({
    id: item.id,
    name: item.name.trim().slice(0, 100),
    ...(item.brand?.trim() ? { brand: item.brand.trim().slice(0, 80) } : {}),
    category: item.category.trim().slice(0, 40) || 'Skincare',
    actives: item.actives
      .map((a) => a.trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 8),
  }));

  const payload: Record<string, unknown> = {
    action: 'generate_routine',
    products: sanitizedProducts,
    skinType: params.skinType,
    concerns: params.concerns,
  };
  if (params.languageName) {
    payload.language = params.languageName;
  }

  const res = await postToAiProxy<{
    status?: 'OK' | 'UNCLEAR';
    morning?: string[];
    noon?: string[];
    evening?: string[];
    summary?: string;
    reason?: string;
  }>({
    payload,
    timeoutMs: 26_000,
    signal: params.signal,
  });

  if (!res.ok) {
    return {
      ok: false,
      morning: [],
      noon: [],
      evening: [],
      error: res.error.message,
      errorKind: res.error.kind,
    };
  }

  const toIds = (val: unknown) =>
    Array.isArray(val) ? val.filter((x): x is string => typeof x === 'string') : [];

  if (res.data.status === 'UNCLEAR') {
    return {
      ok: false,
      unclear: true,
      morning: [],
      noon: [],
      evening: [],
      error: res.data.reason || 'Could not generate a clear routine.',
      errorKind: 'unavailable',
    };
  }

  return {
    ok: true,
    morning: toIds(res.data.morning),
    noon: toIds(res.data.noon),
    evening: toIds(res.data.evening),
    summary: typeof res.data.summary === 'string' ? res.data.summary : undefined,
  };
}
