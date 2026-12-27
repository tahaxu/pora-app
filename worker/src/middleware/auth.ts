import type { Env } from '../types';

export interface AuthContext {
  allowed: boolean;
  status?: 401 | 403 | 502;
  error?: string;
  message?: string;
  userId?: string;
  isPro?: boolean;
}

/**
 * Clean extension point for future RevenueCat subscription verification.
 *
 * Currently disabled by default (`ENFORCE_REVENUECAT_AUTH = "false"` in wrangler.toml)
 * so free-tier scans/searches work without requiring authentication.
 *
 * To enable later:
 * 1. Set secret: `npx wrangler secret put REVENUECAT_SECRET_KEY`
 * 2. Set var:    `ENFORCE_REVENUECAT_AUTH = "true"` in wrangler.toml
 * 3. Send the RevenueCat App User ID in the `X-App-User-Id` header from the app.
 */
export async function verifyClientAccess(
  request: Request,
  env: Env
): Promise<AuthContext> {
  const enforce = env.ENFORCE_REVENUECAT_AUTH === 'true';
  if (!enforce) {
    return { allowed: true };
  }

  const secretKey = env.REVENUECAT_SECRET_KEY?.trim();
  if (!secretKey) {
    return {
      allowed: false,
      status: 502,
      error: 'auth_not_configured',
      message: 'Subscription verification secret is not configured.',
    };
  }

  const appUserId = request.headers.get('x-app-user-id')?.trim();
  if (!appUserId || appUserId.length > 128) {
    return {
      allowed: false,
      status: 401,
      error: 'missing_user_id',
      message: 'A valid X-App-User-Id header is required.',
    };
  }

  const entitlementId = env.REVENUECAT_ENTITLEMENT_ID?.trim() || 'pro';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);

  try {
    const res = await fetch(
      `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(appUserId)}`,
      {
        method: 'GET',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${secretKey}`,
          Accept: 'application/json',
        },
      }
    );

    if (!res.ok) {
      return {
        allowed: false,
        status: res.status === 404 ? 403 : 502,
        error: 'subscription_check_failed',
        message: 'Could not verify subscription status.',
      };
    }

    const data = (await res.json()) as {
      subscriber?: {
        entitlements?: Record<string, { expires_date?: string | null }>;
      };
    };

    const entitlement = data.subscriber?.entitlements?.[entitlementId];
    const expiresAt = entitlement?.expires_date;
    const isPro = Boolean(
      entitlement && (!expiresAt || Date.parse(expiresAt) > Date.now())
    );

    if (!isPro) {
      return {
        allowed: false,
        status: 403,
        error: 'subscription_required',
        message: 'Active Pro subscription is required.',
        userId: appUserId,
        isPro: false,
      };
    }

    return {
      allowed: true,
      userId: appUserId,
      isPro: true,
    };
  } catch {
    return {
      allowed: false,
      status: 502,
      error: 'subscription_check_unavailable',
      message: 'Subscription verification is temporarily unavailable.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export function getRateLimitClientKey(
  request: Request,
  auth: AuthContext
): string {
  if (auth.userId) return `user:${auth.userId}`;
  // Note: Mobile carriers can share IPs across users; switch to verified userId
  // once RevenueCat verification or app auth is enabled.
  const ip = request.headers.get('cf-connecting-ip')?.trim();
  if (ip) return `ip:${ip}`;
  return 'ip:anonymous';
}
