import { Platform } from 'react-native';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { requireOptionalNativeModule } from 'expo-modules-core';
import type { ScanMatchSource } from '../types/inci';
import { parseIngredientList } from '../utils/analyzer';
import { parseLabelOcrText } from './labelParser';
import {
  identifyProductOnline,
  inferCategory,
  lookupByBrandAndName,
  lookupCleanImageViaWikipedia,
  type ProductMatch,
} from './productLookup';

export interface ImageScanOutcome {
  ingredientsText: string;
  brand?: string;
  productName: string;
  category: string;
  meta: string;
  officialImageUrl?: string;
  matchSource?: ScanMatchSource;
  ocrEngine: 'gemini' | 'mlkit_vision' | 'cloud_ocr' | 'none';
  statusMessage?: string;
}

interface PreparedImage {
  uri: string;
  base64?: string;
}

interface GeminiResult {
  brand?: string | null;
  productName?: string | null;
  category?: string | null;
  ingredients?: string | null;
  volume?: string | null;
}

async function prepareImageForOcr(uri: string): Promise<PreparedImage> {
  try {
    const context = ImageManipulator.manipulate(uri);
    context.resize({ width: 1200 });
    const rendered = await context.renderAsync();
    let result = await rendered.saveAsync({
      compress: 0.78,
      format: SaveFormat.JPEG,
      base64: true,
    });

    if (result.base64 && result.base64.length > 1_100_000) {
      const retryCtx = ImageManipulator.manipulate(uri);
      retryCtx.resize({ width: 900 });
      const retryRendered = await retryCtx.renderAsync();
      result = await retryRendered.saveAsync({
        compress: 0.62,
        format: SaveFormat.JPEG,
        base64: true,
      });
    }

    return {
      uri: result.uri || uri,
      base64: result.base64,
    };
  } catch {
    return { uri };
  }
}

async function tryNativeOcr(uri: string): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  try {
    // Check optional native module first so Expo Go (without ML Kit) never throws.
    const nativeMod = requireOptionalNativeModule<{
      isSupported?: boolean;
      extractTextFromImage?: (u: string) => Promise<string[]>;
    }>('ExpoTextExtractor');

    if (!nativeMod || !nativeMod.isSupported) {
      return null;
    }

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
  base64?: string
): Promise<{ text: string | null; rateLimited: boolean; failed: boolean }> {
  if (!base64) {
    return { text: null, rateLimited: false, failed: true };
  }

  const runEngine = async (engine: '2' | '1') => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 16000);
    try {
      const body =
        `base64Image=${encodeURIComponent(`data:image/jpeg;base64,${base64}`)}` +
        `&OCREngine=${engine}&scale=true&detectOrientation=true`;

      const res = await fetch('https://api.ocr.space/parse/image', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          apikey: 'helloworld',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
      });

      if (res.status === 429) {
        return { text: null, rateLimited: true, failed: true };
      }
      if (!res.ok) {
        return { text: null, rateLimited: false, failed: true };
      }

      const json = (await res.json()) as {
        IsErroredOnProcessing?: boolean;
        ParsedResults?: { ParsedText?: string }[];
      };

      if (json.IsErroredOnProcessing) {
        return { text: null, rateLimited: false, failed: true };
      }

      const text = (json.ParsedResults?.[0]?.ParsedText || '').trim();
      return { text: text || null, rateLimited: false, failed: !text };
    } catch {
      return { text: null, rateLimited: false, failed: true };
    } finally {
      clearTimeout(timer);
    }
  };

  const first = await runEngine('2');
  if (first.text || first.rateLimited) return first;
  return runEngine('1');
}

async function tryGeminiVision(
  base64: string | undefined,
  apiKey: string
): Promise<GeminiResult | null> {
  if (!base64 || !apiKey.trim()) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
    const prompt =
      'Analyze this skincare product photo. ' +
      '1. Extract the exact visible INCI ingredient list verbatim separated by commas. ' +
      '2. Identify the brand and exact product name from text or packaging design (use Google Search if only ingredients or bottle design are visible). ' +
      '3. If ingredients are not visible on the bottle, look up the product official INCI list via Google Search if confident. ' +
      'Respond ONLY with a valid JSON object (no markdown fences): ' +
      '{"brand": string|null, "productName": string|null, "category": string|null, "volume": string|null, "ingredients": string|null}.';

    const res = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: 'image/jpeg',
                  data: base64,
                },
              },
            ],
          },
        ],
        tools: [{ google_search: {} }],
      }),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const raw =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '';

    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    return JSON.parse(jsonMatch[0]) as GeminiResult;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function scanProductImage(params: {
  uri: string;
  geminiApiKey?: string;
  onProgress?: (stage: string) => void;
}): Promise<ImageScanOutcome> {
  const { uri, geminiApiKey, onProgress } = params;

  onProgress?.('Preparing image...');
  const prepared = await prepareImageForOcr(uri);

  // 1. Optional Gemini AI Vision + Google Search (when user configured API key)
  if (geminiApiKey && geminiApiKey.trim()) {
    onProgress?.('Analyzing label & bottle design with AI Vision...');
    const ai = await tryGeminiVision(prepared.base64, geminiApiKey);
    if (ai && (ai.ingredients || ai.productName || ai.brand)) {
      const cleanedIngs = ai.ingredients
        ? parseIngredientList(ai.ingredients).join(', ')
        : '';
      let officialImageUrl: string | undefined;
      if (ai.brand || ai.productName) {
        onProgress?.('Finding official product photo...');
        const imgLookup = await lookupByBrandAndName(
          ai.brand || null,
          ai.productName || null,
          parseIngredientList(cleanedIngs)
        );
        officialImageUrl = imgLookup?.officialImageUrl;
        if (!officialImageUrl && (ai.brand || ai.productName)) {
          officialImageUrl = await lookupCleanImageViaWikipedia(
            `${ai.brand || ''} ${ai.productName || ''}`.trim()
          );
        }
      }

      const name = ai.productName?.trim() || 'Scanned Product';
      const brand = ai.brand?.trim() || undefined;
      const category = ai.category?.trim() || inferCategory(`${brand || ''} ${name}`);
      const count = parseIngredientList(cleanedIngs).length;
      const meta = ai.volume?.trim() || (count > 0 ? `${count} ingredients` : category);

      return {
        ingredientsText: cleanedIngs,
        brand,
        productName: name,
        category,
        meta,
        officialImageUrl,
        matchSource: 'ai_vision',
        ocrEngine: 'gemini',
        statusMessage: cleanedIngs
          ? undefined
          : 'Product identified, but no ingredients list was visible.',
      };
    }
  }

  // 2. Real OCR Pipeline (ML Kit / Vision on-device first, OCR.space fallback for Expo Go / Web)
  onProgress?.('Reading ingredients from photo...');
  let ocrText = await tryNativeOcr(prepared.uri);
  let ocrEngine: ImageScanOutcome['ocrEngine'] = ocrText ? 'mlkit_vision' : 'none';
  let rateLimited = false;
  let ocrFailed = false;

  if (!ocrText) {
    const cloud = await tryCloudOcr(prepared.base64);
    ocrText = cloud.text;
    rateLimited = cloud.rateLimited;
    ocrFailed = cloud.failed;
    if (ocrText) ocrEngine = 'cloud_ocr';
  }

  if (!ocrText) {
    return {
      ingredientsText: '',
      productName: '',
      category: 'Skincare',
      meta: '',
      ocrEngine: 'none',
      statusMessage: rateLimited
        ? 'Free cloud OCR is temporarily busy (rate limit). Please try again in a moment, or paste the ingredients below.'
        : ocrFailed
          ? 'Could not read text from this photo. Move closer to the ingredient list in good lighting, or paste it manually below.'
          : 'No text detected on this label. Retake with a clear close-up of the ingredient list.',
    };
  }

  // 3. Parse extracted OCR text
  const parsed = parseLabelOcrText(ocrText);

  // 4. Online brand/product & official image lookup
  onProgress?.(
    parsed.detectedBrand
      ? `Looking up ${parsed.detectedBrand} product photo...`
      : 'Searching online to identify brand & product...'
  );
  const match: ProductMatch | null = await identifyProductOnline(parsed);

  // 5. Never fall back to hardcoded Daily Moisturizer ingredients!
  const finalIngredientsText =
    parsed.extractedIngredientsText || match?.onlineIngredientsText || '';
  const finalIngCount = parseIngredientList(finalIngredientsText).length;

  const finalBrand = match?.brand || parsed.detectedBrand || undefined;
  const finalName =
    match?.productName || parsed.detectedProductName || 'Scanned Product';
  const finalCategory =
    match?.category || inferCategory(`${finalBrand || ''} ${finalName}`);
  const finalMeta =
    parsed.detectedVolumeMeta ||
    match?.meta ||
    (finalIngCount > 0 ? `${finalIngCount} ingredients` : finalCategory);

  let statusMessage: string | undefined;
  if (!finalIngredientsText) {
    statusMessage = finalBrand
      ? `Detected ${finalBrand}, but could not read the ingredients list from this photo. Photograph the back label or paste INCI text below.`
      : 'Text was read, but no INCI ingredient list was found. Retake a sharper close-up of the INGREDIENTS section or edit below.';
  } else if (!parsed.extractedIngredientsText && match?.onlineIngredientsText) {
    statusMessage = `Matched ${match.displayName} online and loaded its ingredient list.`;
  }

  return {
    ingredientsText: finalIngredientsText,
    brand: finalBrand,
    productName: finalName,
    category: finalCategory,
    meta: finalMeta,
    officialImageUrl: match?.officialImageUrl,
    matchSource: match?.matchSource,
    ocrEngine,
    statusMessage,
  };
}
