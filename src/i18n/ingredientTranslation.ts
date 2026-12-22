import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { callGeminiJson } from '../services/geminiService';
import type { IngredientRecord } from '../types/inci';
import { useI18n } from './index';
import { getLanguageMeta, type LanguageCode } from './languages';

/**
 * Translates the human-readable clinical fields of IngredientRecord objects
 * into the active UI language using Gemini and caches them in AsyncStorage
 * per language. INCI names, aliases, scores and ratings remain unchanged.
 */

type TranslatableFields = Pick<
  IngredientRecord,
  'category' | 'quickVerdict' | 'whyItAffectsYou' | 'bestFor' | 'watchOutIf' | 'keyBenefits'
>;

const CACHE_PREFIX = '@porecheck/ingredient_tr_v1_';
const BATCH_SIZE = 12;

const memoryCache: Partial<Record<LanguageCode, Record<string, TranslatableFields>>> = {};
const hydratedLanguages = new Set<LanguageCode>();
const inFlight = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

/** Wipes all cached AI ingredient translations from memory and AsyncStorage. */
export async function clearIngredientTranslationCache(): Promise<void> {
  for (const key of Object.keys(memoryCache)) {
    delete memoryCache[key as LanguageCode];
  }
  hydratedLanguages.clear();
  notify();
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const cacheKeys = allKeys.filter((k) => k.startsWith(CACHE_PREFIX));
    if (cacheKeys.length > 0) {
      await AsyncStorage.multiRemove(cacheKeys);
    }
  } catch {
    // Ignore storage removal errors.
  }
}

function fingerprint(record: IngredientRecord): string {
  const src = `${record.quickVerdict}|${record.whyItAffectsYou}`;
  let hash = 0;
  for (let i = 0; i < src.length; i += 1) {
    hash = (hash * 31 + src.charCodeAt(i)) | 0;
  }
  return `${record.id}#${hash}`;
}

async function hydrate(language: LanguageCode) {
  if (hydratedLanguages.has(language)) return;
  hydratedLanguages.add(language);
  try {
    const raw = await AsyncStorage.getItem(CACHE_PREFIX + language);
    if (raw) {
      memoryCache[language] = {
        ...(JSON.parse(raw) as Record<string, TranslatableFields>),
        ...(memoryCache[language] ?? {}),
      };
      notify();
    }
  } catch {
    // ignore corrupt cache
  }
}

function persist(language: LanguageCode) {
  const data = memoryCache[language];
  if (!data) return;
  AsyncStorage.setItem(CACHE_PREFIX + language, JSON.stringify(data)).catch(
    () => undefined
  );
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === 'string');
}

function sanitize(
  candidate: Partial<TranslatableFields> | undefined,
  source: IngredientRecord
): TranslatableFields | null {
  if (!candidate) return null;
  const str = (v: unknown, fallback: string) =>
    typeof v === 'string' && v.trim() ? v.trim() : fallback;
  const arr = (v: unknown, fallback: string[]) =>
    isStringArray(v) && v.length === fallback.length ? v : fallback;
  return {
    category: str(candidate.category, source.category),
    quickVerdict: str(candidate.quickVerdict, source.quickVerdict),
    whyItAffectsYou: str(candidate.whyItAffectsYou, source.whyItAffectsYou),
    bestFor: arr(candidate.bestFor, source.bestFor),
    watchOutIf: arr(candidate.watchOutIf, source.watchOutIf),
    keyBenefits: arr(candidate.keyBenefits, source.keyBenefits),
  };
}

/** Seeds the per-language cache with records already returned in the target language. */
export function primeIngredientTranslationCache(
  records: IngredientRecord[],
  language: LanguageCode
): void {
  if (language === 'en' || records.length === 0) return;
  const cache = (memoryCache[language] ??= {});
  let changed = false;
  for (const r of records) {
    const key = fingerprint(r);
    if (!cache[key]) {
      cache[key] = {
        category: r.category,
        quickVerdict: r.quickVerdict,
        whyItAffectsYou: r.whyItAffectsYou,
        bestFor: r.bestFor,
        watchOutIf: r.watchOutIf,
        keyBenefits: r.keyBenefits,
      };
      changed = true;
    }
  }
  if (changed) {
    persist(language);
    notify();
  }
}

export async function translateIngredientRecords(
  records: IngredientRecord[],
  language: LanguageCode,
  apiKey: string
): Promise<void> {
  if (language === 'en' || !apiKey.trim() || records.length === 0) return;
  await hydrate(language);

  const cache = (memoryCache[language] ??= {});
  const pending = records.filter((r) => !cache[fingerprint(r)]);
  const unique = Array.from(new Map(pending.map((r) => [fingerprint(r), r])).values());
  if (unique.length === 0) return;

  const targetName = getLanguageMeta(language).englishName;

  for (let i = 0; i < unique.length; i += BATCH_SIZE) {
    const batch = unique.slice(i, i + BATCH_SIZE);
    const batchKey = `${language}:${batch.map(fingerprint).join(',')}`;
    if (inFlight.has(batchKey)) {
      await inFlight.get(batchKey);
      continue;
    }

    const job = (async () => {
      const payload = batch.map((r) => ({
        id: r.id,
        category: r.category,
        quickVerdict: r.quickVerdict,
        whyItAffectsYou: r.whyItAffectsYou,
        bestFor: r.bestFor,
        watchOutIf: r.watchOutIf,
        keyBenefits: r.keyBenefits,
      }));

      const prompt =
        `You are a professional dermatology/cosmetics translator. Translate the text fields of these skincare ingredient records into ${targetName}. ` +
        'Rules: (1) Return STRICT JSON: {"items":[{"id":"...","category":"...","quickVerdict":"...","whyItAffectsYou":"...","bestFor":["..."],"watchOutIf":["..."],"keyBenefits":["..."]}]}. ' +
        '(2) Keep every "id" exactly as given and keep each array the SAME length and order. ' +
        '(3) Do NOT translate INCI ingredient names, chemical names, brand names, numbers, percentages or abbreviations (e.g. AHA, BHA, pH, SPF, UV). ' +
        '(4) Use natural, accurate, consumer-friendly skincare terminology that a native speaker would use; keep the tone concise. ' +
        '(5) Output only JSON.\n\nRECORDS:\n' +
        JSON.stringify(payload);

      const res = await callGeminiJson<{
        items?: (Partial<TranslatableFields> & { id?: string })[];
      }>({
        apiKey,
        parts: [{ text: prompt }],
        timeoutMs: 30000,
      });
      if (!res.ok || !Array.isArray(res.data.items)) return;

      let changed = false;
      for (const source of batch) {
        const item = res.data.items.find((it) => it?.id === source.id);
        const clean = sanitize(item, source);
        if (clean) {
          cache[fingerprint(source)] = clean;
          changed = true;
        }
      }
      if (changed) {
        persist(language);
        notify();
      }
    })();

    inFlight.set(batchKey, job);
    try {
      await job;
    } finally {
      inFlight.delete(batchKey);
    }
  }
}

function applyTranslation(
  record: IngredientRecord,
  language: LanguageCode
): IngredientRecord {
  if (language === 'en') return record;
  const tr = memoryCache[language]?.[fingerprint(record)];
  return tr ? { ...record, ...tr } : record;
}

function useCacheVersion(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const fn = () => setVersion((v) => v + 1);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
  return version;
}

export function useLocalizedIngredients(
  records: (IngredientRecord | null | undefined)[]
): { records: (IngredientRecord | null)[]; translating: boolean } {
  const { language } = useI18n();
  const { geminiApiKey } = useApp();
  const version = useCacheVersion();
  const [translating, setTranslating] = useState(false);

  const valid = useMemo(
    () => records.filter((r): r is IngredientRecord => Boolean(r)),
    [records]
  );
  const signature = valid.map((r) => r.id).join('|');

  useEffect(() => {
    if (language === 'en' || valid.length === 0 || !geminiApiKey) {
      setTranslating(false);
      return;
    }
    const allCached =
      hydratedLanguages.has(language) &&
      valid.every((r) => Boolean(memoryCache[language]?.[fingerprint(r)]));
    if (allCached) {
      setTranslating(false);
      return;
    }
    let cancelled = false;
    setTranslating(true);
    translateIngredientRecords(valid, language, geminiApiKey)
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setTranslating(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, signature, geminiApiKey]);

  const localized = useMemo(
    () => records.map((r) => (r ? applyTranslation(r, language) : null)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [records, language, version]
  );

  return { records: localized, translating };
}

export function useLocalizedIngredient(
  record: IngredientRecord | null | undefined
): { record: IngredientRecord | null; translating: boolean } {
  const list = useMemo(() => [record], [record]);
  const { records, translating } = useLocalizedIngredients(list);
  return { record: records[0] ?? null, translating };
}
