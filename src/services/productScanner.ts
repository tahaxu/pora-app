import { Platform } from 'react-native';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { requireOptionalNativeModule } from 'expo-modules-core';
import type { IngredientRecord } from '../types/inci';
import { lookupIngredient, parseIngredientList } from '../utils/analyzer';
import {
  extractIngredientsFromImageWithProxy,
  isAiProxyConfigured,
  validateAndEnrichIngredientsWithProxy,
  type ProxyCallErrorKind,
  type SupportedProxyMimeType,
} from './geminiService';

const MAX_PROXY_IMAGE_BYTES = 1_400_000; // Keep comfortably under Worker's 1.5 MB image / 2 MB body cap.

export type ExtractErrorCode =
  | 'no_ingredients'
  | 'unclear_image'
  | 'ai_not_configured'
  | 'ai_auth'
  | 'rate_limited'
  | 'network'
  | 'ai_unavailable'
  | 'aborted';

export type ExtractStageCode = 'ai_vision' | 'backup_ocr' | 'local_ocr';

export type PrepareErrorCode =
  | 'empty'
  | 'invalid_tokens'
  | 'invalid_names'
  | 'no_valid_after_noise'
  | 'ai_not_configured'
  | 'ai_auth'
  | 'rate_limited'
  | 'network'
  | 'ai_unavailable'
  | 'aborted';

export interface ExtractIngredientsOutcome {
  ok: boolean;
  ingredientsText: string;
  engine: 'proxy_ai' | 'mlkit_vision' | 'cloud_ocr' | 'none';
  error?: string;
  errorCode?: ExtractErrorCode;
}

export interface PrepareIngredientsOutcome {
  ok: boolean;
  newRecords: IngredientRecord[];
  cleanedRawText?: string;
  ignoredNoise?: string[];
  invalidNames?: string[];
  error?: string;
  errorCode?: PrepareErrorCode;
}

const STRICT_HEADER_REGEX =
  /(?:^|[\n\r.:;\s])(ingredients|[iİIı][çcÇC][iİIı]ndek[iİIı]ler|ingr[eéEÉ]dients|ingredientes|ingredienti|zutaten|composición|composicion|inci(?:\s+list)?)\s*[:：\-]?\s*/i;

const STOP_MARKER_REGEX =
  /\b(made in|dist\.?\s*by|distributed by|manufactured (?:in|by|for)|directions|how to use|usage|kullan[iİIı]m|uyar[iİIı]|warnings?|caution|batch|lot\s*(?:no)?|exp\.?|www\.|https?:\/\/)\b/i;

const INCI_FALLBACK_KEYWORDS = [
  'aqua',
  'water',
  'glycerin',
  'glycol',
  'alcohol',
  'sodium',
  'niacinamide',
  'dimethicone',
  'ceramide',
  'phenoxyethanol',
  'tocopherol',
  'panthenol',
  'acid',
  'extract',
  'oil',
  'stearate',
  'polysorbate',
  'carbomer',
  'xanthan',
  'hyaluronate',
];

function extractStrictIngredientsFromRawOcr(rawText: string): string[] {
  const cleaned = rawText
    .replace(/\r\n/g, '\n')
    .replace(/([A-Za-zÀ-ÖØ-öø-ÿ])-\s*\n\s*([A-Za-zÀ-ÖØ-öø-ÿ])/g, '$1$2')
    .replace(/[•·▪●|]/g, ', ')
    .trim();

  const headerMatch = STRICT_HEADER_REGEX.exec(cleaned);
  let block = '';

  if (headerMatch && headerMatch.index !== undefined) {
    const after = cleaned.slice(headerMatch.index + headerMatch[0].length);
    const stop = STOP_MARKER_REGEX.exec(after);
    block = stop ? after.slice(0, stop.index) : after;
  } else {
    const lower = cleaned.toLowerCase();
    const hits = INCI_FALLBACK_KEYWORDS.filter((kw) => lower.includes(kw)).length;
    const commas = (cleaned.match(/,/g) || []).length;
    if (hits >= 3 && commas >= 2) {
      block = cleaned;
    }
  }

  if (!block) return [];

  return parseIngredientList(block.replace(/\n+/g, ' ')).filter((item) => {
    if (item.length < 2 || item.length > 75) return false;
    if (/^\d+$/.test(item)) return false;
    if (/[!?]/.test(item)) return false;
    if (/www\.|https?:/i.test(item)) return false;
    return /[A-Za-z]/.test(item);
  });
}

function estimateBase64Bytes(base64: string): number {
  const cleaned = base64.replace(/\s+/g, '');
  const padding = cleaned.endsWith('==') ? 2 : cleaned.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((cleaned.length * 3) / 4) - padding);
}

function normalizeMimeType(mime?: string): SupportedProxyMimeType {
  const lower = (mime ?? '').toLowerCase();
  if (lower.includes('png')) return 'image/png';
  if (lower.includes('webp')) return 'image/webp';
  return 'image/jpeg';
}

async function readRawBase64FromUri(
  uri: string,
  fallbackMime = 'image/jpeg'
): Promise<{ base64?: string; mimeType: SupportedProxyMimeType }> {
  const dataMatch = uri.match(/^data:([^;]+);base64,(.*)$/s);
  if (dataMatch) {
    return {
      mimeType: normalizeMimeType(dataMatch[1] || fallbackMime),
      base64: dataMatch[2],
    };
  }

  try {
    if (typeof FileReader === 'undefined') {
      return { mimeType: normalizeMimeType(fallbackMime) };
    }
    const response = await fetch(uri);
    const blob = await response.blob();
    const mimeType = normalizeMimeType(blob.type || fallbackMime);
    const base64 = await new Promise<string | undefined>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result !== 'string') {
          resolve(undefined);
          return;
        }
        const commaIdx = reader.result.indexOf(',');
        resolve(commaIdx >= 0 ? reader.result.slice(commaIdx + 1) : undefined);
      };
      reader.onerror = () => resolve(undefined);
      reader.readAsDataURL(blob);
    });
    return { base64, mimeType };
  } catch {
    return { mimeType: normalizeMimeType(fallbackMime) };
  }
}

/**
 * Resizes and compresses a captured/picked image into a JPEG payload suitable
 * for the Cloudflare Worker proxy size limit without modifying the displayed photo URI.
 */
async function compressImageForProxy(params: {
  uri: string;
  fallbackBase64?: string;
  fallbackMime?: string;
}): Promise<{ base64?: string; mimeType: SupportedProxyMimeType }> {
  const attempts = [
    { maxDim: 1280, compress: 0.72 },
    { maxDim: 1024, compress: 0.55 },
  ];

  for (const attempt of attempts) {
    try {
      const context = ImageManipulator.manipulate(params.uri, {
        maxWidth: attempt.maxDim,
        maxHeight: attempt.maxDim,
      });
      const rendered = await context.renderAsync();
      const saved = await rendered.saveAsync({
        compress: attempt.compress,
        format: SaveFormat.JPEG,
        base64: true,
      });

      if (saved.base64) {
        const cleaned = saved.base64.replace(/\s+/g, '');
        if (estimateBase64Bytes(cleaned) <= MAX_PROXY_IMAGE_BYTES) {
          return { base64: cleaned, mimeType: 'image/jpeg' };
        }
      }
    } catch {
      // Fall through to next attempt or original bytes if ImageManipulator fails.
      break;
    }
  }

  // Fallback to existing base64/URI only if it fits within proxy limits.
  let rawBase64 =
    params.fallbackBase64 && params.fallbackBase64.trim()
      ? params.fallbackBase64.replace(/\s+/g, '')
      : undefined;
  let mimeType = normalizeMimeType(params.fallbackMime);

  if (!rawBase64) {
    const read = await readRawBase64FromUri(params.uri, mimeType);
    rawBase64 = read.base64?.replace(/\s+/g, '');
    mimeType = read.mimeType;
  }

  if (rawBase64 && estimateBase64Bytes(rawBase64) <= MAX_PROXY_IMAGE_BYTES) {
    return { base64: rawBase64, mimeType };
  }

  return { base64: undefined, mimeType };
}

async function tryNativeOcr(uri: string): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  try {
    const nativeMod = requireOptionalNativeModule<{
      isSupported?: boolean;
      extractTextFromImage?: (u: string) => Promise<string[]>;
    }>('ExpoTextExtractor');

    if (!nativeMod || !nativeMod.isSupported) return null;

    const blocks = await require('expo-text-extractor').extractTextFromImage(uri);
    if (Array.isArray(blocks) && blocks.length > 0) {
      const text = blocks.filter(Boolean).join('\n').trim();
      return text || null;
    }
    return null;
  } catch {
    return null;
  }
}

async function tryCloudOcr(
  base64?: string,
  mimeType: SupportedProxyMimeType = 'image/jpeg',
  signal?: AbortSignal
): Promise<string | null> {
  if (!base64 || signal?.aborted) return null;
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);
  const timer = setTimeout(() => controller.abort(), 14_000);
  try {
    const body =
      `base64Image=${encodeURIComponent(`data:${mimeType};base64,${base64}`)}` +
      '&OCREngine=2&scale=true&detectOrientation=true';
    const res = await fetch('https://api.ocr.space/parse/image', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        apikey: 'helloworld',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      IsErroredOnProcessing?: boolean;
      ParsedResults?: { ParsedText?: string }[];
    };
    if (json.IsErroredOnProcessing) return null;
    return (json.ParsedResults?.[0]?.ParsedText || '').trim() || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

function mapProxyErrorToExtractCode(kind?: ProxyCallErrorKind): ExtractErrorCode {
  if (kind === 'aborted') return 'aborted';
  if (kind === 'rate_limited') return 'rate_limited';
  if (kind === 'not_configured') return 'ai_not_configured';
  if (kind === 'auth') return 'ai_auth';
  if (kind === 'network') return 'network';
  if (kind === 'unavailable' || kind === 'bad_request') return 'ai_unavailable';
  return 'no_ingredients';
}

function mapProxyErrorToPrepareCode(kind?: ProxyCallErrorKind): PrepareErrorCode {
  if (kind === 'aborted') return 'aborted';
  if (kind === 'rate_limited') return 'rate_limited';
  if (kind === 'not_configured') return 'ai_not_configured';
  if (kind === 'auth') return 'ai_auth';
  if (kind === 'network') return 'network';
  return 'ai_unavailable';
}

/**
 * Compresses the photo and sends it to the PoreCheck AI proxy for Vision OCR.
 * Falls back safely to on-device OCR (and backup OCR when online) if the proxy
 * is unconfigured, rate-limited (429), offline, or returns 5xx.
 */
export async function extractIngredientsFromPhoto(params: {
  uri: string;
  base64?: string;
  mimeType?: string;
  signal?: AbortSignal;
  onProgress?: (stage: string) => void;
  onStage?: (stage: ExtractStageCode) => void;
}): Promise<ExtractIngredientsOutcome> {
  const { uri, base64, mimeType, signal, onProgress, onStage } = params;
  const proxyConfigured = isAiProxyConfigured();

  const compressed = await compressImageForProxy({
    uri,
    fallbackBase64: base64,
    fallbackMime: mimeType,
  });

  if (signal?.aborted) {
    return {
      ok: false,
      ingredientsText: '',
      engine: 'none',
      errorCode: 'aborted',
    };
  }

  let proxyFailureKind: ProxyCallErrorKind | undefined;

  if (proxyConfigured && compressed.base64) {
    onStage?.('ai_vision');
    onProgress?.('Reading ingredients with AI Vision...');
    const ai = await extractIngredientsFromImageWithProxy({
      base64: compressed.base64,
      mimeType: compressed.mimeType,
      signal,
    });

    if (ai.errorKind === 'aborted') {
      return {
        ok: false,
        ingredientsText: '',
        engine: 'none',
        errorCode: 'aborted',
      };
    }

    if (ai.ok && ai.ingredients.length > 0) {
      return {
        ok: true,
        ingredientsText: ai.ingredients.join(', '),
        engine: 'proxy_ai',
      };
    }

    if (ai.unclear) {
      return {
        ok: false,
        ingredientsText: '',
        engine: 'proxy_ai',
        error: ai.error,
        errorCode: 'unclear_image',
      };
    }

    proxyFailureKind = ai.errorKind;
    onStage?.('backup_ocr');
    onProgress?.('Switching to backup OCR...');
  }

  if (signal?.aborted) {
    return {
      ok: false,
      ingredientsText: '',
      engine: 'none',
      errorCode: 'aborted',
    };
  }

  onStage?.('local_ocr');
  onProgress?.('Reading text from photo...');
  let rawOcr = await tryNativeOcr(uri);
  let engine: ExtractIngredientsOutcome['engine'] = rawOcr
    ? 'mlkit_vision'
    : 'none';

  // Skip secondary network OCR when the proxy already failed due to no connection/timeout.
  if (!rawOcr && proxyFailureKind !== 'network') {
    rawOcr = await tryCloudOcr(compressed.base64, compressed.mimeType, signal);
    if (rawOcr) engine = 'cloud_ocr';
  }

  if (signal?.aborted) {
    return {
      ok: false,
      ingredientsText: '',
      engine: 'none',
      errorCode: 'aborted',
    };
  }

  if (!rawOcr) {
    const errorCode: ExtractErrorCode = !proxyConfigured
      ? 'ai_not_configured'
      : mapProxyErrorToExtractCode(proxyFailureKind);
    return {
      ok: false,
      ingredientsText: '',
      engine: 'none',
      error:
        'No ingredients list found in this image. Please capture or select a clear photo of the INGREDIENTS / İÇİNDEKİLER section.',
      errorCode,
    };
  }

  const parsed = extractStrictIngredientsFromRawOcr(rawOcr);
  if (parsed.length < 2) {
    return {
      ok: false,
      ingredientsText: '',
      engine,
      error:
        'No ingredients list found in this image. Make sure the INGREDIENTS / İÇİNDEKİLER label is sharp and well-lit.',
      errorCode: 'no_ingredients',
    };
  }

  return {
    ok: true,
    ingredientsText: parsed.join(', '),
    engine,
  };
}

function isObviouslyInvalidToken(name: string): boolean {
  const trimmed = name.trim();
  if (trimmed.length < 2) return true;
  if (/www\.|https?:|\.com\b/i.test(trimmed)) return true;
  if (!/[\p{L}A-Za-zÀ-ÖØ-öø-ÿÇçĞğİıÖöŞşÜü]/u.test(trimmed)) return true;
  return false;
}

/**
 * Validates every ingredient before navigating to ResultScreen.
 * Known offline database ingredients work with zero network calls; unknown items
 * are sent to the PoreCheck AI proxy for clinical scoring.
 */
export async function prepareIngredientsForAnalysis(params: {
  rawText: string;
  existingDynamicRecords: Record<string, IngredientRecord>;
  languageName?: string;
  signal?: AbortSignal;
  onProgress?: (stage: string) => void;
  onStage?: (stage: 'ai_enrich', count: number) => void;
}): Promise<PrepareIngredientsOutcome> {
  const {
    rawText,
    existingDynamicRecords,
    languageName,
    signal,
    onProgress,
    onStage,
  } = params;
  const parsedNames = parseIngredientList(rawText);

  if (parsedNames.length === 0) {
    return {
      ok: false,
      newRecords: [],
      error: 'Please scan or enter at least one ingredient before analyzing.',
      errorCode: 'empty',
    };
  }

  const candidateNames = parsedNames.filter((name) => !isObviouslyInvalidToken(name));

  if (candidateNames.length === 0) {
    return {
      ok: false,
      newRecords: [],
      error: 'Please enter real skincare or cosmetic ingredients.',
      errorCode: 'invalid_tokens',
    };
  }

  const unknowns = candidateNames.filter(
    (name) => !lookupIngredient(name, existingDynamicRecords)
  );

  if (unknowns.length === 0) {
    return {
      ok: true,
      newRecords: [],
      cleanedRawText: candidateNames.join(', '),
    };
  }

  if (!isAiProxyConfigured()) {
    return {
      ok: false,
      newRecords: [],
      error: 'Online AI analysis is currently unavailable.',
      errorCode: 'ai_not_configured',
    };
  }

  onStage?.('ai_enrich', unknowns.length);
  onProgress?.(`Analyzing ${unknowns.length} ingredient(s) with AI...`);
  const validation = await validateAndEnrichIngredientsWithProxy({
    ingredientNames: unknowns,
    languageName,
    signal,
  });

  if (!validation.ok) {
    return {
      ok: false,
      newRecords: [],
      error:
        validation.error ||
        'Could not analyze ingredients online. Please check your internet connection and try again.',
      errorCode: mapProxyErrorToPrepareCode(validation.errorKind),
    };
  }

  if (validation.invalidNames.length > 0) {
    return {
      ok: false,
      newRecords: [],
      invalidNames: validation.invalidNames,
      error: `Unrecognized or non-cosmetic ingredient(s): ${validation.invalidNames.join(', ')}. Please enter real skincare or cosmetic ingredients.`,
      errorCode: 'invalid_names',
    };
  }

  const noiseSet = new Set(
    validation.ignoredNoise.map((item) => item.trim().toLowerCase())
  );
  const finalValidNames = candidateNames.filter(
    (name) => !noiseSet.has(name.trim().toLowerCase())
  );

  if (finalValidNames.length === 0) {
    return {
      ok: false,
      newRecords: [],
      error:
        'No real skincare or cosmetic ingredients were found. Please enter or scan a valid ingredient list.',
      errorCode: 'no_valid_after_noise',
    };
  }

  return {
    ok: true,
    newRecords: validation.validRecords,
    cleanedRawText: finalValidNames.join(', '),
    ignoredNoise: validation.ignoredNoise,
  };
}
