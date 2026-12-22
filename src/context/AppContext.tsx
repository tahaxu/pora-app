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
import type {
  IngredientRecord,
  ProPlan,
  ScanMatchSource,
  ShelfProduct,
  SkinProfile,
} from '../types/inci';
import { normalizeIngredientKey } from '../utils/analyzer';

const STORAGE_KEY = '@porecheck/state_v1';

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
  geminiApiKey: string;
  dynamicIngredients: Record<string, IngredientRecord>;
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
  setProfile: (next: SkinProfile) => void;
  setGeminiApiKey: (key: string) => void;
  mergeDynamicIngredients: (records: IngredientRecord[]) => void;
  completeOnboarding: () => void;
  resetOnboarding: () => void;
  activatePro: (plan: ProPlan) => void;
  restorePurchases: () => boolean;
  saveToShelf: (item: SaveShelfInput) => ShelfProduct;
  removeFromShelf: (id: string) => void;
  findShelfItem: (name: string) => ShelfProduct | undefined;
}

const ENV_GEMINI_KEY =
  typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_GEMINI_API_KEY
    ? process.env.EXPO_PUBLIC_GEMINI_API_KEY
    : '';

const DEFAULT_PERSISTED: PersistedState = {
  hasCompletedOnboarding: false,
  profile: DEFAULT_SKIN_PROFILE,
  isPro: false,
  proPlan: 'yearly',
  shelf: INITIAL_SHELF_PRODUCTS,
  geminiApiKey: ENV_GEMINI_KEY,
  dynamicIngredients: {},
};

const AppContext = createContext<AppContextValue>({
  hydrated: false,
  ...DEFAULT_PERSISTED,
  setProfile: () => undefined,
  setGeminiApiKey: () => undefined,
  mergeDynamicIngredients: () => undefined,
  completeOnboarding: () => undefined,
  resetOnboarding: () => undefined,
  activatePro: () => undefined,
  restorePurchases: () => false,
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
  removeFromShelf: () => undefined,
  findShelfItem: () => undefined,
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
            shelf:
              Array.isArray(parsed.shelf) && parsed.shelf.length > 0
                ? parsed.shelf
                : INITIAL_SHELF_PRODUCTS,
            geminiApiKey:
              typeof parsed.geminiApiKey === 'string' &&
              parsed.geminiApiKey.trim()
                ? parsed.geminiApiKey.trim()
                : ENV_GEMINI_KEY,
            dynamicIngredients:
              parsed.dynamicIngredients &&
              typeof parsed.dynamicIngredients === 'object'
                ? parsed.dynamicIngredients
                : {},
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

  const setProfile = useCallback(
    (nextProfile: SkinProfile) => {
      updateState((prev) => ({ ...prev, profile: nextProfile }));
    },
    [updateState]
  );

  const setGeminiApiKey = useCallback(
    (key: string) => {
      updateState((prev) => ({ ...prev, geminiApiKey: key.trim() }));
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

  const activatePro = useCallback(
    (plan: ProPlan) => {
      updateState((prev) => ({
        ...prev,
        isPro: true,
        proPlan: plan,
      }));
    },
    [updateState]
  );

  const restorePurchases = useCallback(() => {
    return state.isPro;
  }, [state.isPro]);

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

  const value = useMemo<AppContextValue>(
    () => ({
      hydrated,
      hasCompletedOnboarding: state.hasCompletedOnboarding,
      profile: state.profile,
      isPro: state.isPro,
      proPlan: state.proPlan,
      shelf: state.shelf,
      geminiApiKey: state.geminiApiKey,
      dynamicIngredients: state.dynamicIngredients,
      setProfile,
      setGeminiApiKey,
      mergeDynamicIngredients,
      completeOnboarding,
      resetOnboarding,
      activatePro,
      restorePurchases,
      saveToShelf,
      removeFromShelf,
      findShelfItem,
    }),
    [
      hydrated,
      state,
      setProfile,
      setGeminiApiKey,
      mergeDynamicIngredients,
      completeOnboarding,
      resetOnboarding,
      activatePro,
      restorePurchases,
      saveToShelf,
      removeFromShelf,
      findShelfItem,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  return useContext(AppContext);
}
