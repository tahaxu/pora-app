import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { INITIAL_SHELF_PRODUCTS } from '../data/samples';
import { clearIngredientTranslationCache } from '../i18n/ingredientTranslation';
import {
  getCustomerInfoSafe,
  hasActiveProEntitlement,
  inferPlanFromCustomerInfo,
  initRevenueCat,
  isRevenueCatSupported,
  restoreRevenueCatPurchases,
  shouldCancelTrialReminder,
  subscribeToCustomerInfoUpdates,
  type CustomerInfo,
} from '../services/purchasesService';
import { cancelTrialReminderNotifications } from '../services/trialNotifications';
import type {
  IngredientRecord,
  ProPlan,
  ScanMatchSource,
  ShelfProduct,
  SkinProfile,
} from '../types/inci';
import { normalizeIngredientKey } from '../utils/analyzer';

const STORAGE_KEY = '@porecheck/state_v1';
export const FREE_SCAN_LIMIT = 3;
export const FREE_SEARCH_LIMIT = 5;

export const DEFAULT_SKIN_PROFILE: SkinProfile = {
  skinType: 'oily',
  concerns: ['comedones', 'fungal'],
};

interface PersistedState {
  hasCompletedOnboarding: boolean;
  profile: SkinProfile;
  isPro: boolean;
  proPlan: ProPlan;
  shelf: ShelfProduct[];
  dynamicIngredients: Record<string, IngredientRecord>;
  freeScansUsed: number;
  unlockedSearchIds: string[];
}

export interface SaveShelfInput {
  id?: string;
  name: string;
  brand?: string;
  category: string;
  meta: string;
  rawIngredients: string;
  scannedAtLabel?: string;
  photoUri?: string;
  officialImageUrl?: string;
  matchSource?: ScanMatchSource;
}

interface AppContextValue {
  hydrated: boolean;
  hasCompletedOnboarding: boolean;
  profile: SkinProfile;
  isPro: boolean;
  proPlan: ProPlan;
  shelf: ShelfProduct[];
  geminiApiKey: string;
  dynamicIngredients: Record<string, IngredientRecord>;
  freeScansUsed: number;
  freeScansRemaining: number;
  canScan: boolean;
  unlockedSearchIds: string[];
  freeSearchesUsed: number;
  freeSearchesRemaining: number;
  canSearchFreely: boolean;
  isSearchUnlocked: (ingredientId: string) => boolean;
  recordIngredientSearch: (ingredientId: string) => boolean;
  setProfile: (next: SkinProfile) => void;
  mergeDynamicIngredients: (records: IngredientRecord[]) => void;
  completeOnboarding: () => void;
  resetOnboarding: () => void;
  syncProStatus: (isPro: boolean, plan?: ProPlan) => void;
  restorePurchases: () => Promise<{ ok: boolean; isPro: boolean; error?: string }>;
  incrementFreeScansUsed: () => void;
  saveToShelf: (item: SaveShelfInput) => ShelfProduct;
  updateShelfItem: (
    id: string,
    updates: { name: string; brand?: string }
  ) => void;
  removeFromShelf: (id: string) => void;
  findShelfItem: (name: string) => ShelfProduct | undefined;
  clearAllData: () => Promise<void>;
}

const ENV_GEMINI_KEY =
  typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_GEMINI_API_KEY
    ? process.env.EXPO_PUBLIC_GEMINI_API_KEY.trim()
    : '';

const DEFAULT_PERSISTED: PersistedState = {
  hasCompletedOnboarding: false,
  profile: DEFAULT_SKIN_PROFILE,
  isPro: false,
  proPlan: 'yearly',
  shelf: INITIAL_SHELF_PRODUCTS,
  dynamicIngredients: {},
  freeScansUsed: 0,
  unlockedSearchIds: [],
};

const AppContext = createContext<AppContextValue>({
  hydrated: false,
  ...DEFAULT_PERSISTED,
  geminiApiKey: ENV_GEMINI_KEY,
  freeScansRemaining: FREE_SCAN_LIMIT,
  canScan: true,
  freeSearchesUsed: 0,
  freeSearchesRemaining: FREE_SEARCH_LIMIT,
  canSearchFreely: true,
  isSearchUnlocked: () => true,
  recordIngredientSearch: () => true,
  setProfile: () => undefined,
  mergeDynamicIngredients: () => undefined,
  completeOnboarding: () => undefined,
  resetOnboarding: () => undefined,
  syncProStatus: () => undefined,
  restorePurchases: async () => ({ ok: true, isPro: false }),
  incrementFreeScansUsed: () => undefined,
  saveToShelf: (item) => ({
    id: item.id ?? `shelf-${Date.now()}`,
    name: item.name,
    brand: item.brand,
    category: item.category,
    meta: item.meta,
    scannedAtLabel: item.scannedAtLabel ?? 'Just now',
    rawIngredients: item.rawIngredients,
    photoUri: item.photoUri,
    officialImageUrl: item.officialImageUrl,
    matchSource: item.matchSource,
  }),
  updateShelfItem: () => undefined,
  removeFromShelf: () => undefined,
  findShelfItem: () => undefined,
  clearAllData: async () => undefined,
});

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<PersistedState>(DEFAULT_PERSISTED);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw && active) {
          const parsed = JSON.parse(raw) as Partial<PersistedState>;
          setState({
            hasCompletedOnboarding: Boolean(parsed.hasCompletedOnboarding),
            profile:
              parsed.profile &&
              parsed.profile.skinType &&
              Array.isArray(parsed.profile.concerns)
                ? parsed.profile
                : DEFAULT_SKIN_PROFILE,
            isPro: Boolean(parsed.isPro),
            proPlan:
              parsed.proPlan === 'monthly' ||
              parsed.proPlan === 'weekly' ||
              parsed.proPlan === 'yearly'
                ? parsed.proPlan
                : 'yearly',
            shelf: Array.isArray(parsed.shelf)
              ? parsed.shelf
              : INITIAL_SHELF_PRODUCTS,
            dynamicIngredients:
              parsed.dynamicIngredients &&
              typeof parsed.dynamicIngredients === 'object'
                ? parsed.dynamicIngredients
                : {},
            freeScansUsed:
              typeof parsed.freeScansUsed === 'number' &&
              Number.isFinite(parsed.freeScansUsed) &&
              parsed.freeScansUsed >= 0
                ? Math.floor(parsed.freeScansUsed)
                : 0,
            unlockedSearchIds: Array.isArray(parsed.unlockedSearchIds)
              ? parsed.unlockedSearchIds.filter(
                  (item): item is string =>
                    typeof item === 'string' && item.length > 0
                )
              : [],
          });
        }
      } catch {
        // Storage unavailable or corrupted — fall back cleanly to defaults.
      } finally {
        if (active) {
          setHydrated(true);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const persist = useCallback((next: PersistedState) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {
      // Ignore storage write failures (e.g., private web browsing quotas).
    });
  }, []);

  const updateState = useCallback(
    (updater: (prev: PersistedState) => PersistedState) => {
      setState((prev) => {
        const next = updater(prev);
        persist(next);
        return next;
      });
    },
    [persist]
  );

  useEffect(() => {
    let mounted = true;
    const ready = initRevenueCat();
    if (!ready) return;

    const applyCustomerInfo = (info: CustomerInfo) => {
      if (!mounted) return;
      const active = hasActiveProEntitlement(info);
      const plan = inferPlanFromCustomerInfo(info);
      updateState((prev) => ({
        ...prev,
        isPro: active,
        proPlan: active ? plan : prev.proPlan,
      }));
      if (shouldCancelTrialReminder(info)) {
        void cancelTrialReminderNotifications();
      }
    };

    getCustomerInfoSafe().then((info) => {
      if (info) applyCustomerInfo(info);
    });

    const unsubscribe = subscribeToCustomerInfoUpdates(applyCustomerInfo);
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [updateState]);

  const setProfile = useCallback(
    (nextProfile: SkinProfile) => {
      updateState((prev) => ({ ...prev, profile: nextProfile }));
    },
    [updateState]
  );

  const mergeDynamicIngredients = useCallback(
    (records: IngredientRecord[]) => {
      if (!records || records.length === 0) return;
      updateState((prev) => {
        const merged: Record<string, IngredientRecord> = {
          ...prev.dynamicIngredients,
        };
        for (const rec of records) {
          const canonicalKey = normalizeIngredientKey(rec.inciName);
          if (canonicalKey) merged[canonicalKey] = rec;
          for (const alias of rec.aliases) {
            const aliasKey = normalizeIngredientKey(alias);
            if (aliasKey) merged[aliasKey] = rec;
          }
        }
        return {
          ...prev,
          dynamicIngredients: merged,
        };
      });
    },
    [updateState]
  );

  const completeOnboarding = useCallback(() => {
    updateState((prev) => ({ ...prev, hasCompletedOnboarding: true }));
  }, [updateState]);

  const resetOnboarding = useCallback(() => {
    updateState((prev) => ({ ...prev, hasCompletedOnboarding: false }));
  }, [updateState]);

  const syncProStatus = useCallback(
    (isPro: boolean, plan?: ProPlan) => {
      updateState((prev) => ({
        ...prev,
        isPro,
        proPlan: isPro && plan ? plan : prev.proPlan,
      }));
    },
    [updateState]
  );

  const restorePurchases = useCallback(async () => {
    if (isRevenueCatSupported()) {
      const res = await restoreRevenueCatPurchases();
      if (!res.ok) {
        return { ok: false, isPro: false, error: res.error };
      }
      updateState((prev) => ({
        ...prev,
        isPro: res.isPro,
        proPlan: res.isPro ? res.plan : prev.proPlan,
      }));
      if (shouldCancelTrialReminder(res.customerInfo)) {
        void cancelTrialReminderNotifications();
      }
      return { ok: true, isPro: res.isPro };
    }
    return { ok: true, isPro: state.isPro };
  }, [state.isPro, updateState]);

  const incrementFreeScansUsed = useCallback(() => {
    updateState((prev) => {
      if (prev.isPro) return prev;
      return {
        ...prev,
        freeScansUsed: prev.freeScansUsed + 1,
      };
    });
  }, [updateState]);

  const isSearchUnlocked = useCallback(
    (ingredientId: string) => {
      if (state.isPro) return true;
      return state.unlockedSearchIds.includes(ingredientId);
    },
    [state.isPro, state.unlockedSearchIds]
  );

  const recordIngredientSearch = useCallback(
    (ingredientId: string) => {
      if (!ingredientId) return false;
      if (state.isPro || state.unlockedSearchIds.includes(ingredientId)) {
        return true;
      }
      if (state.unlockedSearchIds.length >= FREE_SEARCH_LIMIT) {
        return false;
      }
      updateState((prev) => {
        if (prev.isPro || prev.unlockedSearchIds.includes(ingredientId)) {
          return prev;
        }
        if (prev.unlockedSearchIds.length >= FREE_SEARCH_LIMIT) {
          return prev;
        }
        return {
          ...prev,
          unlockedSearchIds: [...prev.unlockedSearchIds, ingredientId],
        };
      });
      return true;
    },
    [state.isPro, state.unlockedSearchIds, updateState]
  );

  const saveToShelf = useCallback(
    (input: SaveShelfInput): ShelfProduct => {
      const normalizedName = input.name.trim().toLowerCase();
      let savedRecord: ShelfProduct = {
        id: input.id ?? `shelf-${Date.now()}`,
        name: input.name.trim() || 'Scanned Product',
        brand: input.brand?.trim() || undefined,
        category: input.category.trim() || 'Skincare',
        meta: input.meta.trim() || 'Scanned label',
        scannedAtLabel: input.scannedAtLabel ?? 'Just now',
        rawIngredients: input.rawIngredients,
        photoUri: input.photoUri,
        officialImageUrl: input.officialImageUrl,
        matchSource: input.matchSource,
      };

      updateState((prev) => {
        const existingIndex = prev.shelf.findIndex(
          (entry) =>
            (input.id && entry.id === input.id) ||
            entry.name.trim().toLowerCase() === normalizedName
        );

        if (existingIndex >= 0) {
          const existing = prev.shelf[existingIndex];
          savedRecord = {
            ...existing,
            name: savedRecord.name,
            brand: savedRecord.brand ?? existing.brand,
            category: input.category.trim() || existing.category,
            meta: input.meta.trim() || existing.meta,
            rawIngredients: input.rawIngredients,
            scannedAtLabel: input.scannedAtLabel ?? 'Just now',
            photoUri: input.photoUri ?? existing.photoUri,
            officialImageUrl: input.officialImageUrl ?? existing.officialImageUrl,
            matchSource: input.matchSource ?? existing.matchSource,
          };
          const remaining = prev.shelf.filter((_, idx) => idx !== existingIndex);
          return {
            ...prev,
            shelf: [savedRecord, ...remaining],
          };
        }

        return {
          ...prev,
          shelf: [savedRecord, ...prev.shelf],
        };
      });

      return savedRecord;
    },
    [updateState]
  );

  const updateShelfItem = useCallback(
    (id: string, updates: { name: string; brand?: string }) => {
      const cleanName = updates.name.trim();
      if (!cleanName) return;
      const cleanBrand = updates.brand?.trim() || undefined;
      updateState((prev) => ({
        ...prev,
        shelf: prev.shelf.map((item) =>
          item.id === id
            ? {
                ...item,
                name: cleanName,
                brand: cleanBrand,
              }
            : item
        ),
      }));
    },
    [updateState]
  );

  const removeFromShelf = useCallback(
    (id: string) => {
      updateState((prev) => ({
        ...prev,
        shelf: prev.shelf.filter((item) => item.id !== id),
      }));
    },
    [updateState]
  );

  const findShelfItem = useCallback(
    (name: string) => {
      const key = name.trim().toLowerCase();
      if (!key) return undefined;
      return state.shelf.find(
        (item) => item.name.trim().toLowerCase() === key
      );
    },
    [state.shelf]
  );

  const clearAllData = useCallback(async () => {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors.
    }
    await clearIngredientTranslationCache();
    await cancelTrialReminderNotifications();
    const clearedState: PersistedState = {
      hasCompletedOnboarding: true,
      profile: DEFAULT_SKIN_PROFILE,
      isPro: false,
      proPlan: 'yearly',
      shelf: [],
      dynamicIngredients: {},
      freeScansUsed: 0,
      unlockedSearchIds: [],
    };
    setState(clearedState);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(clearedState));
    } catch {
      // Ignore storage write failures.
    }
  }, []);

  const freeScansRemaining = Math.max(0, FREE_SCAN_LIMIT - state.freeScansUsed);
  const canScan = state.isPro || state.freeScansUsed < FREE_SCAN_LIMIT;
  const freeSearchesUsed = state.unlockedSearchIds.length;
  const freeSearchesRemaining = Math.max(
    0,
    FREE_SEARCH_LIMIT - freeSearchesUsed
  );
  const canSearchFreely =
    state.isPro || freeSearchesUsed < FREE_SEARCH_LIMIT;

  const value = useMemo<AppContextValue>(
    () => ({
      hydrated,
      hasCompletedOnboarding: state.hasCompletedOnboarding,
      profile: state.profile,
      isPro: state.isPro,
      proPlan: state.proPlan,
      shelf: state.shelf,
      geminiApiKey: ENV_GEMINI_KEY,
      dynamicIngredients: state.dynamicIngredients,
      freeScansUsed: state.freeScansUsed,
      freeScansRemaining,
      canScan,
      unlockedSearchIds: state.unlockedSearchIds,
      freeSearchesUsed,
      freeSearchesRemaining,
      canSearchFreely,
      isSearchUnlocked,
      recordIngredientSearch,
      setProfile,
      mergeDynamicIngredients,
      completeOnboarding,
      resetOnboarding,
      syncProStatus,
      restorePurchases,
      incrementFreeScansUsed,
      saveToShelf,
      updateShelfItem,
      removeFromShelf,
      findShelfItem,
      clearAllData,
    }),
    [
      hydrated,
      state,
      freeScansRemaining,
      canScan,
      freeSearchesUsed,
      freeSearchesRemaining,
      canSearchFreely,
      isSearchUnlocked,
      recordIngredientSearch,
      setProfile,
      mergeDynamicIngredients,
      completeOnboarding,
      resetOnboarding,
      syncProStatus,
      restorePurchases,
      incrementFreeScansUsed,
      saveToShelf,
      updateShelfItem,
      removeFromShelf,
      findShelfItem,
      clearAllData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  return useContext(AppContext);
}
