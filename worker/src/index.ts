import { callGeminiUpstream } from './gemini';
import { getRateLimitClientKey, verifyClientAccess } from './middleware/auth';
import { checkRateLimit } from './middleware/rateLimit';
import {
  buildGenerateRoutinePrompt,
  buildSearchIngredientPrompt,
  buildTranslateIngredientsPrompt,
  buildValidateIngredientsPrompt,
  OCR_SYSTEM_INSTRUCTION,
} from './prompts';
import type { Env, ProxyRequestPayload } from './types';
import {
  MAX_BODY_BYTES,
  readBoundedJsonBody,
  validateBatchValidationResponse,
  validateOcrResponse,
  validateProxyRequest,
  validateRoutineResponse,
  validateSearchResponse,
  validateTranslationResponse,
} from './validation';

function buildCorsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('origin');
  const configured = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-App-User-Id, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };

  if (configured.length > 0) {
    if (origin && configured.includes(origin)) {
      headers['Access-Control-Allow-Origin'] = origin;
    }
  } else {
    headers['Access-Control-Allow-Origin'] = '*';
  }

  return headers;
}

function jsonResponse(
  body: unknown,
  status: number,
  corsHeaders: HeadersInit,
  extraHeaders?: HeadersInit
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...corsHeaders,
      ...(extraHeaders ?? {}),
    },
  });
}

async function handleAction(
  payload: ProxyRequestPayload,
  env: Env,
  corsHeaders: HeadersInit
): Promise<Response> {
  if (payload.action === 'ocr_ingredients') {
    const upstream = await callGeminiUpstream({
      env,
      systemInstruction: OCR_SYSTEM_INSTRUCTION,
      parts: [
        {
          text: 'Read any visible, legible cosmetic ingredient list from this image and respond with JSON only.',
        },
        {
          inlineData: {
            mimeType: payload.mimeType,
            data: payload.imageBase64,
          },
        },
      ],
      timeoutMs: 22_000,
    });

    if (!upstream.ok) {
      return jsonResponse(
        { error: upstream.error, message: upstream.message },
        upstream.status,
        corsHeaders
      );
    }

    return jsonResponse(validateOcrResponse(upstream.data), 200, corsHeaders);
  }

  if (payload.action === 'validate_ingredients') {
    const { systemInstruction, userText } = buildValidateIngredientsPrompt(
      payload.ingredients,
      payload.language ?? 'English'
    );
    const upstream = await callGeminiUpstream({
      env,
      systemInstruction,
      parts: [{ text: userText }],
      timeoutMs: 22_000,
    });

    if (!upstream.ok) {
      return jsonResponse(
        { error: upstream.error, message: upstream.message },
        upstream.status,
        corsHeaders
      );
    }

    return jsonResponse(
      validateBatchValidationResponse(upstream.data, payload.ingredients),
      200,
      corsHeaders
    );
  }

  if (payload.action === 'search_ingredient') {
    const { systemInstruction, userText } = buildSearchIngredientPrompt(
      payload.query,
      payload.language ?? 'English'
    );
    const upstream = await callGeminiUpstream({
      env,
      systemInstruction,
      parts: [{ text: userText }],
      timeoutMs: 18_000,
    });

    if (!upstream.ok) {
      return jsonResponse(
        { error: upstream.error, message: upstream.message },
        upstream.status,
        corsHeaders
      );
    }

    return jsonResponse(
      validateSearchResponse(upstream.data, payload.query),
      200,
      corsHeaders
    );
  }

  if (payload.action === 'translate_ingredients') {
    const { systemInstruction, userText } = buildTranslateIngredientsPrompt(
      payload.items,
      payload.language
    );
    const upstream = await callGeminiUpstream({
      env,
      systemInstruction,
      parts: [{ text: userText }],
      timeoutMs: 22_000,
    });

    if (!upstream.ok) {
      return jsonResponse(
        { error: upstream.error, message: upstream.message },
        upstream.status,
        corsHeaders
      );
    }

    return jsonResponse(
      validateTranslationResponse(upstream.data, payload.items),
      200,
      corsHeaders
    );
  }

  const { systemInstruction, userText } = buildGenerateRoutinePrompt(
    payload.products,
    payload.skinType,
    payload.concerns,
    payload.language ?? 'English'
  );
  const upstream = await callGeminiUpstream({
    env,
    systemInstruction,
    parts: [{ text: userText }],
    timeoutMs: 22_000,
  });

  if (!upstream.ok) {
    return jsonResponse(
      { error: upstream.error, message: upstream.message },
      upstream.status,
      corsHeaders
    );
  }

  return jsonResponse(
    validateRoutineResponse(upstream.data, payload.products),
    200,
    corsHeaders
  );
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const corsHeaders = buildCorsHeaders(request, env);

    // Allow CORS preflight for Expo Web builds.
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== 'POST') {
      return jsonResponse(
        {
          error: 'method_not_allowed',
          message: 'Only POST requests are allowed.',
        },
        405,
        corsHeaders,
        { Allow: 'POST' }
      );
    }

    const contentType = request.headers.get('content-type') ?? '';
    if (!contentType.toLowerCase().includes('application/json')) {
      return jsonResponse(
        {
          error: 'unsupported_content_type',
          message: 'Content-Type must be application/json.',
        },
        400,
        corsHeaders
      );
    }

    // Optional RevenueCat subscription verification hook (off by default).
    const auth = await verifyClientAccess(request, env);
    if (!auth.allowed) {
      return jsonResponse(
        {
          error: auth.error ?? 'unauthorized',
          message: auth.message ?? 'Access denied.',
        },
        auth.status ?? 403,
        corsHeaders
      );
    }

    // Rate limiting guard.
    const rateKey = getRateLimitClientKey(request, auth);
    const rate = await checkRateLimit(env, rateKey);
    if (!rate.allowed) {
      return jsonResponse(
        {
          error: 'rate_limited',
          message: 'Too many requests. Please try again in a moment.',
        },
        429,
        corsHeaders,
        { 'Retry-After': String(rate.retryAfterSec ?? 60) }
      );
    }

    // Bounded body read and strict JSON parsing.
    const bodyResult = await readBoundedJsonBody(request, MAX_BODY_BYTES);
    if (!bodyResult.ok) {
      return jsonResponse(
        { error: bodyResult.error, message: bodyResult.message },
        bodyResult.status,
        corsHeaders
      );
    }

    // Strict schema check (rejects free-form prompts & unexpected fields).
    const validation = validateProxyRequest(bodyResult.data);
    if (!validation.ok) {
      return jsonResponse(
        { error: validation.error, message: validation.message },
        400,
        corsHeaders
      );
    }

    try {
      return await handleAction(validation.payload, env, corsHeaders);
    } catch {
      return jsonResponse(
        {
          error: 'upstream_error',
          message: 'Failed to process AI request.',
        },
        502,
        corsHeaders
      );
    }
  },
} satisfies ExportedHandler<Env>;
