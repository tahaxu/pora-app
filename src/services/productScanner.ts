import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import type { IngredientRecord } from '../types/inci';
import { lookupIngredient, parseIngredientList } from '../utils/analyzer';
import {
  extractIngredientsFromImageWithGemini,
  validateAndEnrichIngredientsWithGemini,
  type GeminiCallError,
} from './geminiService';

export type ExtractErrorCode =
  | 'no_ingredients'
  | 'ai_not_configured'
  | 'ai_auth'
  | 'network'
  | 'ai_unavailable';

export type ExtractStageCode = 'ai_vision' | 'backup_ocr' | 'local_ocr';

export type PrepareErrorCode =
  | 'empty'
  | 'invalid_tokens'
  | 'invalid_names'
  | 'no_valid_after_noise'
  | 'ai_not_configured'
  | 'ai_auth'
  | 'network'
  | 'ai_unavailable';

export interface ExtractIngredientsOutcome {
  ok: boolean;
  ingredientsText: string;
  engine: 'gemini' | 'mlkit_vision' | 'cloud_ocr' | 'none';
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

/**
 * Reads raw base64 bytes from a URI without resizing, cropping, re-encoding,
 * or altering the captured photo in any way.
 */
async function readRawBase64FromUri(
  uri: string,
  fallbackMime = 'image/jpeg'
): Promise<{ base64?: string; mimeType: string }> {
  const dataMatch = uri.match(/^data:([^;]+);base64,(.*)$/s);
  if (dataMatch) {
    return { mimeType: dataMatch[1] || fallbackMime, base64: dataMatch[2] };
  }

  try {
    if (typeof FileReader === 'undefined') {
      return { mimeType: fallbackMime };
    }
    const response = await fetch(uri);
    const blob = await response.blob();
    const mimeType = blob.type || fallbackMime;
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
    return { mimeType: fallbackMime };
  }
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
  mimeType = 'image/jpeg'
): Promise<string | null> {
  if (!base64) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 16000);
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
  }
}

/**
 * Extracts ONLY the real INCI ingredients visible in the raw photo.
 * Never resizes, alters, or regenerates the photo, never detects brands
 * automatically, and returns an error if no ingredients list is present.
 */
export async function extractIngredientsFromPhoto(params: {
  uri: string;
  base64?: string;
  mimeType?: string;
  geminiApiKey?: string;
  onProgress?: (stage: string) => void;
  onStage?: (stage: ExtractStageCode) => void;
}): Promise<ExtractIngredientsOutcome> {
  const { uri, base64, mimeType, geminiApiKey, onProgress, onStage } = params;

  let rawBase64 = base64 && base64.trim() ? base64.trim() : undefined;
  let resolvedMime = mimeType || 'image/jpeg';

  if (!rawBase64) {
    const read = await readRawBase64FromUri(uri, resolvedMime);
    rawBase64 = read.base64;
    resolvedMime = read.mimeType;
  }

  let aiFailureKind: GeminiCallError['kind'] | undefined;

  if (geminiApiKey?.trim() && rawBase64) {
    onStage?.('ai_vision');
    onProgress?.('Reading ingredients with AI Vision...');
    const ai = await extractIngredientsFromImageWithGemini(
      rawBase64,
      geminiApiKey,
      resolvedMime
    );

    if (ai.ok && ai.ingredients.length > 0) {
      return {
        ok: true,
        ingredientsText: ai.ingredients.join(', '),
        engine: 'gemini',
      };
    }

    // If Gemini explicitly determined there is no ingredients list in the photo, return error directly.
    if (!ai.hasIngredients && ai.error?.includes('No ingredients list found')) {
      return {
        ok: false,
        ingredientsText: '',
        engine: 'gemini',
        error: ai.error,
        errorCode: 'no_ingredients',
      };
    }

    aiFailureKind = ai.errorKind;
    // Fall through to local/cloud OCR only if Gemini itself had a network/key error.
    onStage?.('backup_ocr');
    onProgress?.('Switching to backup OCR...');
  }

  onStage?.('local_ocr');
  onProgress?.('Reading text from photo...');
  let rawOcr = await tryNativeOcr(uri);
  let engine: ExtractIngredientsOutcome['engine'] = rawOcr
    ? 'mlkit_vision'
    : 'none';

  if (!rawOcr) {
    rawOcr = await tryCloudOcr(rawBase64, resolvedMime);
    if (rawOcr) engine = 'cloud_ocr';
  }

  if (!rawOcr) {
    const errorCode: ExtractErrorCode = !geminiApiKey?.trim()
      ? 'ai_not_configured'
      : aiFailureKind === 'auth'
        ? 'ai_auth'
        : aiFailureKind === 'network'
          ? 'network'
          : aiFailureKind === 'unavailable'
            ? 'ai_unavailable'
            : 'no_ingredients';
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
 * Accepts real skincare/cosmetic ingredients in any language (INCI or non-INCI),
 * drops packaging/OCR noise, ensures ZERO "Unlisted" items, and rejects obvious gibberish.
 */
export async function prepareIngredientsForAnalysis(params: {
  rawText: string;
  existingDynamicRecords: Record<string, IngredientRecord>;
  geminiApiKey?: string;
  languageName?: string;
  onProgress?: (stage: string) => void;
  onStage?: (stage: 'ai_enrich', count: number) => void;
}): Promise<PrepareIngredientsOutcome> {
  const {
    rawText,
    existingDynamicRecords,
    geminiApiKey,
    languageName,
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

  if (!geminiApiKey?.trim()) {
    return {
      ok: false,
      newRecords: [],
      error:
        'AI ingredient analysis requires EXPO_PUBLIC_GEMINI_API_KEY to be configured for this build.',
      errorCode: 'ai_not_configured',
    };
  }

  onStage?.('ai_enrich', unknowns.length);
  onProgress?.(`Analyzing ${unknowns.length} ingredient(s) with AI...`);
  const validation = await validateAndEnrichIngredientsWithGemini(
    unknowns,
    geminiApiKey,
    languageName
  );

  if (!validation.ok) {
    const errorCode: PrepareErrorCode =
      validation.errorKind === 'auth'
        ? 'ai_auth'
        : validation.errorKind === 'network'
          ? 'network'
          : 'ai_unavailable';
    return {
      ok: false,
      newRecords: [],
      error:
        validation.error ||
        'Could not analyze ingredients online. Please check your internet connection and try again.',
      errorCode,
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
