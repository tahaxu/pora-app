import { Platform } from 'react-native';
import Purchases, {
  LOG_LEVEL,
  PACKAGE_TYPE,
  PURCHASES_ERROR_CODE,
  type CustomerInfo,
  type PurchasesPackage,
} from 'react-native-purchases';
import type { ProPlan } from '../types/inci';

export type { CustomerInfo, PurchasesPackage };

export const PRO_ENTITLEMENT_ID = 'pro';
export const ANNUAL_PACKAGE_ID = '$rc_annual';
export const MONTHLY_PACKAGE_ID = '$rc_monthly';
export const WEEKLY_PACKAGE_ID = '$rc_weekly';

const RC_IOS_API_KEY =
  typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_RC_IOS_KEY
    ? process.env.EXPO_PUBLIC_RC_IOS_KEY.trim()
    : '';

let isConfigured = false;

export function isRevenueCatSupported(): boolean {
  return Platform.OS === 'ios' && Boolean(RC_IOS_API_KEY);
}

/**
 * Configures RevenueCat on iOS using process.env.EXPO_PUBLIC_RC_IOS_KEY.
 * Safe to call repeatedly and never throws in unsupported environments.
 */
export function initRevenueCat(): boolean {
  if (isConfigured) return true;
  if (Platform.OS !== 'ios' || !RC_IOS_API_KEY) return false;
  try {
    if (typeof Purchases.setLogLevel === 'function') {
      Purchases.setLogLevel(__DEV__ ? LOG_LEVEL.DEBUG : LOG_LEVEL.WARN).catch(
        () => undefined
      );
    }
    Purchases.configure({ apiKey: RC_IOS_API_KEY });
    isConfigured = true;
    return true;
  } catch {
    return false;
  }
}

export function hasActiveProEntitlement(
  info: CustomerInfo | null | undefined
): boolean {
  return Boolean(info?.entitlements?.active?.[PRO_ENTITLEMENT_ID]);
}

/**
 * Returns true when the pro entitlement is inactive/expired or when the user
 * disabled auto-renewal in App Store settings (trial/subscription canceled).
 */
export function shouldCancelTrialReminder(
  info: CustomerInfo | null | undefined
): boolean {
  const proEnt = info?.entitlements?.active?.[PRO_ENTITLEMENT_ID];
  if (!proEnt) return true;
  return proEnt.willRenew === false;
}

export function inferPlanFromCustomerInfo(
  info: CustomerInfo | null | undefined
): ProPlan {
  const productId = (
    info?.entitlements?.active?.[PRO_ENTITLEMENT_ID]?.productIdentifier ?? ''
  ).toLowerCase();
  if (productId.includes('week')) return 'weekly';
  if (productId.includes('month')) return 'monthly';
  return 'yearly';
}

export function isAnnualPackage(pkg: PurchasesPackage): boolean {
  return packageToProPlan(pkg) === 'yearly';
}

export function packageToProPlan(pkg: PurchasesPackage): ProPlan {
  if (
    pkg.identifier === ANNUAL_PACKAGE_ID ||
    pkg.packageType === PACKAGE_TYPE.ANNUAL
  ) {
    return 'yearly';
  }
  if (
    pkg.identifier === MONTHLY_PACKAGE_ID ||
    pkg.packageType === PACKAGE_TYPE.MONTHLY
  ) {
    return 'monthly';
  }
  if (
    pkg.identifier === WEEKLY_PACKAGE_ID ||
    pkg.packageType === PACKAGE_TYPE.WEEKLY
  ) {
    return 'weekly';
  }
  const period = (pkg.product.subscriptionPeriod ?? '').toUpperCase();
  if (period === 'P1W' || period === 'P7D') return 'weekly';
  if (period === 'P1M') return 'monthly';
  if (period === 'P1Y' || period === 'P12M') return 'yearly';

  const combined = `${pkg.identifier} ${pkg.product.identifier}`.toLowerCase();
  if (combined.includes('week')) return 'weekly';
  if (combined.includes('month')) return 'monthly';
  return 'yearly';
}

const PLAN_SORT_ORDER: Record<ProPlan, number> = {
  yearly: 0,
  monthly: 1,
  weekly: 2,
};

export async function getCustomerInfoSafe(): Promise<CustomerInfo | null> {
  if (!initRevenueCat()) return null;
  try {
    return await Purchases.getCustomerInfo();
  } catch {
    return null;
  }
}

export async function getCurrentOfferingPackages(): Promise<{
  offeringId: string | null;
  packages: PurchasesPackage[];
}> {
  if (!initRevenueCat()) {
    return { offeringId: null, packages: [] };
  }
  try {
    const offerings = await Purchases.getOfferings();
    const current =
      offerings.current ?? Object.values(offerings.all ?? {})[0] ?? null;
    const rawPackages = current?.availablePackages ?? [];
    const sorted = [...rawPackages].sort(
      (a, b) =>
        (PLAN_SORT_ORDER[packageToProPlan(a)] ?? 3) -
        (PLAN_SORT_ORDER[packageToProPlan(b)] ?? 3)
    );
    return {
      offeringId: current?.identifier ?? null,
      packages: sorted,
    };
  } catch {
    return { offeringId: null, packages: [] };
  }
}

export type PurchasePackageOutcome =
  | {
      ok: true;
      isPro: boolean;
      plan: ProPlan;
      isAnnualTrial: boolean;
      customerInfo: CustomerInfo;
    }
  | {
      ok: false;
      cancelled: boolean;
      error: string;
    };

export async function purchaseRevenueCatPackage(
  pkg: PurchasesPackage
): Promise<PurchasePackageOutcome> {
  if (!initRevenueCat()) {
    return { ok: false, cancelled: false, error: 'not_configured' };
  }
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    return {
      ok: true,
      isPro: hasActiveProEntitlement(customerInfo),
      plan: packageToProPlan(pkg),
      isAnnualTrial: isAnnualPackage(pkg),
      customerInfo,
    };
  } catch (err: unknown) {
    const e = err as {
      userCancelled?: boolean;
      code?: string;
      message?: string;
    } | null;
    const cancelled =
      Boolean(e?.userCancelled) ||
      e?.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR;
    return {
      ok: false,
      cancelled,
      error: e?.message || 'purchase_failed',
    };
  }
}

export type RestorePurchasesOutcome =
  | {
      ok: true;
      isPro: boolean;
      plan: ProPlan;
      customerInfo: CustomerInfo;
    }
  | {
      ok: false;
      error: string;
    };

export async function restoreRevenueCatPurchases(): Promise<RestorePurchasesOutcome> {
  if (!initRevenueCat()) {
    return { ok: false, error: 'not_configured' };
  }
  try {
    const customerInfo = await Purchases.restorePurchases();
    return {
      ok: true,
      isPro: hasActiveProEntitlement(customerInfo),
      plan: inferPlanFromCustomerInfo(customerInfo),
      customerInfo,
    };
  } catch (err: unknown) {
    const e = err as { message?: string } | null;
    return { ok: false, error: e?.message || 'restore_failed' };
  }
}

export function subscribeToCustomerInfoUpdates(
  listener: (info: CustomerInfo) => void
): () => void {
  if (!isConfigured) return () => undefined;
  try {
    Purchases.addCustomerInfoUpdateListener(listener);
    return () => {
      try {
        Purchases.removeCustomerInfoUpdateListener(listener);
      } catch {
        // Ignore listener removal errors.
      }
    };
  } catch {
    return () => undefined;
  }
}
