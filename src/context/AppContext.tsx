import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isAiProxyConfigured } from '../services/geminiService';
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
  RoutineSlot,
  RoutineState,
  ScanMatchSource,
  ShelfProduct,
  SkinProfile,
  WishlistItem,
} from '../types/inci';
import { normalizeIngredientKey } from '../utils/analyzer';

const STORAGE_KEY = '@porecheck/state_v1';
const LEGACY_SEEDED_SHELF_IDS = new Set([
  'shelf-daily-moisturizer',
  'shelf-cleansing-oil',
  'shelf-niacinamide-serum',
  'shelf-sunscreen-spf50',
  'shelf-gel-cleanser',
  'shelf-eye-cream',
]);
export const FREE_SCAN_LIMIT = 3;
export const FREE_SEARCH_LIMIT = 5;

export const DEFAULT_SKIN_PROFILE: SkinProfile = {
  skinType: 'oily',
  concerns: ['comedones', 'fungal'],
};

const EMPTY_ROUTINE: RoutineState = {
  morning: [],
  noon: [],
  evening: [],
};

interface PersistedState {
  hasCompletedOnboarding: boolean;
  profile: SkinProfile;
  isPro: boolean;
  proPlan: ProPlan;
  shelf: ShelfProduct[];
  wishlist: WishlistItem[];
  routine: RoutineState;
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
  notes?: string;
  scannedAtLabel?: string;
  scannedAt?: number;
  photoUri?: string;
  officialImageUrl?: string;
  matchSource?: ScanMatchSource;
}

export interface WishlistInput {
  brand: string;
  name: string;
  category: string;
  notes?: string;
}

export type MoveWishlistResult =
  | { ok: true; product: ShelfProduct }
  | { ok: false; reason: 'not_found' | 'duplicate'; existing?: ShelfProduct };

interface AppContextValue {
  hydrated: boolean;
  hasCompletedOnboarding: boolean;
  profile: SkinProfile;
  isPro: boolean;
  proPlan: ProPlan;
  shelf: ShelfProduct[];
  wishlist: WishlistItem[];
  routine: RoutineState;
  aiProxyConfigured: boolean;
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
    updates: { name: string; brand?: string; category?: string }
  ) => void;
  removeFromShelf: (id: string) => void;
  findShelfItem: (name: string) => ShelfProduct | undefined;
  addWishlistItem: (input: WishlistInput) => WishlistItem;
  updateWishlistItem: (id: string, updates: WishlistInput) => void;
  removeWishlistItem: (id: string) => void;
  moveWishlistToShelf: (wishlistId: string) => MoveWishlistResult;
  addToRoutine: (slot: RoutineSlot, shelfItemId: string) => void;
  removeFromRoutine: (slot: RoutineSlot, shelfItemId: string) => void;
  setRoutine: (next: RoutineState) => void;
  clearAllData: () => Promise<void>;
}

const AI_PROXY_CONFIGURED = isAiProxyConfigured();

const DEFAULT_PERSISTED: PersistedState = {
  hasCompletedOnboarding: false,
  profile: DEFAULT_SKIN_PROFILE,
  isPro: false,
  proPlan: 'yearly',
  shelf: [],
  wishlist: [],
  routine: EMPTY_ROUTINE,
  dynamicIngredients: {},
  freeScansUsed: 0,
  unlockedSearchIds: [],
};

const AppContext = createContext<AppContextValue>({
  hydrated: false,
  ...DEFAULT_PERSISTED,
  aiProxyConfigured: AI_PROXY_CONFIGURED,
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
    scannedAt: item.scannedAt ?? Date.now(),
    rawIngredients: item.rawIngredients,
    notes: item.notes,
    photoUri: item.photoUri,
    officialImageUrl: item.officialImageUrl,
    matchSource: item.matchSource,
  }),
  updateShelfItem: () => undefined,
  removeFromShelf: () => undefined,
  findShelfItem: () => undefined,
  addWishlistItem: (input) => ({
    id: `wish-${Date.now()}`,
    brand: input.brand,
    name: input.name,
    category: input.category,
    notes: input.notes,
    createdAt: Date.now(),
  }),
  updateWishlistItem: () => undefined,
  removeWishlistItem: () => undefined,
  moveWishlistToShelf: () => ({ ok: false, reason: 'not_found' }),
  addToRoutine: () => undefined,
  removeFromRoutine: () => undefined,
  setRoutine: () => undefined,
  clearAllData: async () => undefined,
});

function sanitizeSlotIds(raw: unknown, validShelfIds: Set<string>): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of raw) {
    if (typeof id !== 'string' || !id || seen.has(id)) continue;
    if (!validShelfIds.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function sanitizeRoutine(raw: unknown, shelf: ShelfProduct[]): RoutineState {
  const validIds = new Set(shelf.map((item) => item.id));
  if (!raw || typeof raw !== 'object') {
    return { morning: [], noon: [], evening: [] };
  }
  const obj = raw as Partial<RoutineState>;
  return {
    morning: sanitizeSlotIds(obj.morning, validIds),
    noon: sanitizeSlotIds(obj.noon, validIds),
    evening: sanitizeSlotIds(obj.evening, validIds),
  };
}

function sanitizeWishlist(raw: unknown): WishlistItem[] {
  if (!Array.isArray(raw)) return [];
  const out: WishlistItem[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Partial<WishlistItem>;
    const id = typeof entry.id === 'string' ? entry.id.trim() : '';
    const brand = typeof entry.brand === 'string' ? entry.brand.trim() : '';
    const name = typeof entry.name === 'string' ? entry.name.trim() : '';
    const category =
      typeof entry.category === 'string' && entry.category.trim()
        ? entry.category.trim()
        : 'Skincare';
    if (!id || !brand || !name || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      brand,
      name,
      category,
      notes:
        typeof entry.notes === 'string' && entry.notes.trim()
          ? entry.notes.trim()
          : undefined,
      createdAt:
        typeof entry.createdAt === 'number' && Number.isFinite(entry.createdAt)
          ? entry.createdAt
          : Date.now(),
    });
  }
  return out;
}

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
          const rawShelf = Array.isArray(parsed.shelf) ? parsed.shelf : [];
          const cleanedShelf = rawShelf.filter(
            (item) =>
              item &&
              typeof item.id === 'string' &&
              !LEGACY_SEEDED_SHELF_IDS.has(item.id)
          );
          const cleanedWishlist = sanitizeWishlist(parsed.wishlist);
          const cleanedRoutine = sanitizeRoutine(parsed.routine, cleanedShelf);

          const hydratedState: PersistedState = {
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
            shelf: cleanedShelf,
            wishlist: cleanedWishlist,
            routine: cleanedRoutine,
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
          };
          setState(hydratedState);

          const rawRoutineObj =
            parsed.routine && typeof parsed.routine === 'object'
              ? (parsed.routine as Partial<RoutineState>)
              : undefined;
          const routineCountBefore =
            (Array.isArray(rawRoutineObj?.morning)
              ? rawRoutineObj.morning.length
              : 0) +
            (Array.isArray(rawRoutineObj?.noon)
              ? rawRoutineObj.noon.length
              : 0) +
            (Array.isArray(rawRoutineObj?.evening)
              ? rawRoutineObj.evening.length
              : 0);
          const routineCountAfter =
            cleanedRoutine.morning.length +
            cleanedRoutine.noon.length +
            cleanedRoutine.evening.length;

          if (
            cleanedShelf.length !== rawShelf.length ||
            routineCountAfter !== routineCountBefore
          ) {
            AsyncStorage.setItem(
              STORAGE_KEY,
              JSON.stringify(hydratedState)
            ).catch(() => undefined);
          }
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

  // Wait until AsyncStorage hydration finishes so persisted isPro never races with live RevenueCat state.
  useEffect(() => {
    if (!hydrated) return;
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
  }, [hydrated, updateState]);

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
      const now = Date.now();
      const normalizedName = input.name.trim().toLowerCase();
      const normalizedBrand = (input.brand?.trim() || '').toLowerCase();
      const normalizedIngredients = input.rawIngredients
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ');
      let savedRecord: ShelfProduct = {
        id: input.id ?? `shelf-${now}`,
        name: input.name.trim() || 'Scanned Product',
        brand: input.brand?.trim() || undefined,
        category: input.category.trim() || 'Skincare',
        meta: input.meta.trim() || 'Scanned label',
        scannedAtLabel: input.scannedAtLabel ?? 'Just now',
        scannedAt: input.scannedAt ?? now,
        rawIngredients: input.rawIngredients,
        notes: input.notes?.trim() || undefined,
        photoUri: input.photoUri,
        officialImageUrl: input.officialImageUrl,
        matchSource: input.matchSource,
      };

      updateState((prev) => {
        const existingIndex = prev.shelf.findIndex(
          (entry) =>
            (input.id && entry.id === input.id) ||
            (entry.name.trim().toLowerCase() === normalizedName &&
              (entry.brand?.trim() || '').toLowerCase() === normalizedBrand &&
              entry.rawIngredients.trim().toLowerCase().replace(/\s+/g, ' ') ===
                normalizedIngredients)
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
            notes: input.notes !== undefined ? input.notes.trim() || undefined : existing.notes,
            scannedAtLabel: input.scannedAtLabel ?? 'Just now',
            scannedAt: input.scannedAt ?? now,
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
    (
      id: string,
      updates: { name: string; brand?: string; category?: string }
    ) => {
      const cleanName = updates.name.trim();
      if (!cleanName) return;
      const cleanBrand = updates.brand?.trim() || undefined;
      const cleanCategory = updates.category?.trim();
      updateState((prev) => ({
        ...prev,
        shelf: prev.shelf.map((item) =>
          item.id === id
            ? {
                ...item,
                name: cleanName,
                brand: cleanBrand,
                category: cleanCategory || item.category,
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
        routine: {
          morning: prev.routine.morning.filter((itemId) => itemId !== id),
          noon: prev.routine.noon.filter((itemId) => itemId !== id),
          evening: prev.routine.evening.filter((itemId) => itemId !== id),
        },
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

  const addWishlistItem = useCallback(
    (input: WishlistInput): WishlistItem => {
      const item: WishlistItem = {
        id: `wish-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        brand: input.brand.trim(),
        name: input.name.trim(),
        category: input.category.trim() || 'Skincare',
        notes: input.notes?.trim() || undefined,
        createdAt: Date.now(),
      };
      updateState((prev) => ({
        ...prev,
        wishlist: [item, ...prev.wishlist],
      }));
      return item;
    },
    [updateState]
  );

  const updateWishlistItem = useCallback(
    (id: string, updates: WishlistInput) => {
      const cleanBrand = updates.brand.trim();
      const cleanName = updates.name.trim();
      if (!cleanBrand || !cleanName) return;
      updateState((prev) => ({
        ...prev,
        wishlist: prev.wishlist.map((item) =>
          item.id === id
            ? {
                ...item,
                brand: cleanBrand,
                name: cleanName,
                category: updates.category.trim() || item.category,
                notes: updates.notes?.trim() || undefined,
              }
            : item
        ),
      }));
    },
    [updateState]
  );

  const removeWishlistItem = useCallback(
    (id: string) => {
      updateState((prev) => ({
        ...prev,
        wishlist: prev.wishlist.filter((item) => item.id !== id),
      }));
    },
    [updateState]
  );

  const moveWishlistToShelf = useCallback(
    (wishlistId: string): MoveWishlistResult => {
      const target = state.wishlist.find((item) => item.id === wishlistId);
      if (!target) {
        return { ok: false, reason: 'not_found' };
      }

      const normBrand = target.brand.trim().toLowerCase();
      const normName = target.name.trim().toLowerCase();
      const duplicate = state.shelf.find(
        (entry) =>
          (entry.brand?.trim() || '').toLowerCase() === normBrand &&
          entry.name.trim().toLowerCase() === normName
      );
      if (duplicate) {
        return { ok: false, reason: 'duplicate', existing: duplicate };
      }

      const now = Date.now();
      const product: ShelfProduct = {
        id: `shelf-${now}-${Math.random().toString(36).slice(2, 6)}`,
        name: target.name.trim(),
        brand: target.brand.trim(),
        category: target.category.trim() || 'Skincare',
        meta: '',
        scannedAtLabel: 'Just now',
        scannedAt: now,
        rawIngredients: '',
        notes: target.notes?.trim() || undefined,
        matchSource: 'manual',
      };

      updateState((prev) => {
        const dupInside = prev.shelf.some(
          (entry) =>
            (entry.brand?.trim() || '').toLowerCase() === normBrand &&
            entry.name.trim().toLowerCase() === normName
        );
        if (dupInside) return prev;
        return {
          ...prev,
          shelf: [product, ...prev.shelf],
          wishlist: prev.wishlist.filter((item) => item.id !== wishlistId),
        };
      });

      return { ok: true, product };
    },
    [state.wishlist, state.shelf, updateState]
  );

  const addToRoutine = useCallback(
    (slot: RoutineSlot, shelfItemId: string) => {
      if (!shelfItemId) return;
      updateState((prev) => {
        if (!prev.shelf.some((item) => item.id === shelfItemId)) return prev;
        if (prev.routine[slot].includes(shelfItemId)) return prev;
        return {
          ...prev,
          routine: {
            ...prev.routine,
            [slot]: [...prev.routine[slot], shelfItemId],
          },
        };
      });
    },
    [updateState]
  );

  const removeFromRoutine = useCallback(
    (slot: RoutineSlot, shelfItemId: string) => {
      updateState((prev) => ({
        ...prev,
        routine: {
          ...prev.routine,
          [slot]: prev.routine[slot].filter((id) => id !== shelfItemId),
        },
      }));
    },
    [updateState]
  );

  const setRoutine = useCallback(
    (next: RoutineState) => {
      updateState((prev) => ({
        ...prev,
        routine: sanitizeRoutine(next, prev.shelf),
      }));
    },
    [updateState]
  );

  const clearAllData = useCallback(async () => {
    const nextState = await new Promise<PersistedState>((resolve) => {
      setState((prev) => {
        const updated: PersistedState = {
          ...prev,
          profile: {
            skinType: DEFAULT_SKIN_PROFILE.skinType,
            concerns: [...DEFAULT_SKIN_PROFILE.concerns],
          },
          shelf: [],
          wishlist: [],
          routine: { morning: [], noon: [], evening: [] },
        };
        resolve(updated);
        return updated;
      });
    });
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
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
      wishlist: state.wishlist,
      routine: state.routine,
      aiProxyConfigured: AI_PROXY_CONFIGURED,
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
      addWishlistItem,
      updateWishlistItem,
      removeWishlistItem,
      moveWishlistToShelf,
      addToRoutine,
      removeFromRoutine,
      setRoutine,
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
      addWishlistItem,
      updateWishlistItem,
      removeWishlistItem,
      moveWishlistToShelf,
      addToRoutine,
      removeFromRoutine,
      setRoutine,
      clearAllData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  return useContext(AppContext);
}
