import type { Env } from './types';

const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
] as const;

type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

export type GeminiUpstreamResult =
  | { ok: true; data: unknown }
  | { ok: false; status: 429 | 502; error: string; message: string };

function safeParseJson(raw: string): unknown | null {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

export async function callGeminiUpstream(params: {
  env: Env;
  systemInstruction: string;
  parts: GeminiPart[];
  timeoutMs?: number;
}): Promise<GeminiUpstreamResult> {
  const apiKey = params.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 502,
      error: 'upstream_not_configured',
      message: 'AI proxy secret is not configured on the Worker.',
    };
  }

  let sawRateLimit = false;
  let lastError = 'Upstream AI service is temporarily unavailable.';

  for (const model of GEMINI_MODELS) {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      params.timeoutMs ?? 18_000
    );

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const response = await fetch(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: params.systemInstruction }],
          },
          contents: [
            {
              role: 'user',
              parts: params.parts,
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
          },
        }),
      });

      if (response.status === 401 || response.status === 403) {
        return {
          ok: false,
          status: 502,
          error: 'upstream_auth_failed',
          message: 'Upstream AI authentication failed.',
        };
      }

      if (response.status === 429) {
        sawRateLimit = true;
        lastError = 'Upstream AI rate limit reached.';
        continue;
      }

      if (
        response.status === 404 ||
        response.status === 500 ||
        response.status === 503 ||
        response.status === 504
      ) {
        lastError = `Upstream AI returned HTTP ${response.status}.`;
        continue;
      }

      if (!response.ok) {
        lastError = `Upstream AI request failed (HTTP ${response.status}).`;
        continue;
      }

      const json = (await response.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };

      const rawText =
        json.candidates?.[0]?.content?.parts
          ?.map((part) => part.text ?? '')
          .join('')
          .trim() ?? '';

      const parsed = safeParseJson(rawText);
      if (parsed !== null) {
        return { ok: true, data: parsed };
      }

      lastError = 'Upstream AI returned non-JSON content.';
    } catch {
      lastError = 'Failed to reach upstream AI service or request timed out.';
    } finally {
      clearTimeout(timer);
    }
  }

  if (sawRateLimit) {
    return {
      ok: false,
      status: 429,
      error: 'upstream_rate_limited',
      message: 'AI service is busy right now. Please try again shortly.',
    };
  }

  return {
    ok: false,
    status: 502,
    error: 'upstream_unavailable',
    message: lastError,
  };
}
