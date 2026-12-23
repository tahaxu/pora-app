import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { SkinConcern, SkinType } from '../types/inci';
import { en, type TranslationKey } from './en';
import {
  DEFAULT_LANGUAGE,
  detectDeviceLanguage,
  getLanguageMeta,
  isSupportedLanguage,
  type LanguageCode,
} from './languages';
import { TRANSLATIONS } from './translations';

export type { TranslationKey } from './en';
export type { LanguageCode } from './languages';
export { SUPPORTED_LANGUAGES, getLanguageMeta } from './languages';

const LANGUAGE_STORAGE_KEY = '@porecheck/language_v1';

export type TranslateParams = Record<string, string | number>;
export type TranslateFn = (key: TranslationKey, params?: TranslateParams) => string;

function interpolate(template: string, params?: TranslateParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name)
      ? String(params[name])
      : match
  );
}

/** Pure translator usable outside React components. */
export function translate(
  language: LanguageCode,
  key: TranslationKey,
  params?: TranslateParams
): string {
  const dict = TRANSLATIONS[language];
  const template = dict?.[key] || en[key] || key;
  return interpolate(template, params);
}

export interface I18nContextValue {
  language: LanguageCode;
  locale: string;
  languageName: string;
  setLanguage: (code: LanguageCode) => void;
  t: TranslateFn;
}

const I18nContext = createContext<I18nContextValue>({
  language: DEFAULT_LANGUAGE,
  locale: 'en-US',
  languageName: 'English',
  setLanguage: () => undefined,
  t: (key, params) => translate(DEFAULT_LANGUAGE, key, params),
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [language, setLanguageState] = useState<LanguageCode>(() =>
    detectDeviceLanguage()
  );

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(LANGUAGE_STORAGE_KEY)
      .then((stored) => {
        if (!cancelled && isSupportedLanguage(stored)) {
          setLanguageState(stored);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const setLanguage = useCallback((code: LanguageCode) => {
    setLanguageState(code);
    AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, code).catch(() => undefined);
  }, []);

  const t = useCallback<TranslateFn>(
    (key, params) => translate(language, key, params),
    [language]
  );

  const meta = getLanguageMeta(language);

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      locale: meta.locale,
      languageName: meta.englishName,
      setLanguage,
      t,
    }),
    [language, meta.locale, meta.englishName, setLanguage, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

// ---------- Typed domain label helpers ----------

export function skinTypeLabel(t: TranslateFn, key: SkinType): string {
  return t(`skinType.${key}.label` as TranslationKey);
}

export function skinTypeSubtitle(t: TranslateFn, key: SkinType): string {
  return t(`skinType.${key}.subtitle` as TranslationKey);
}

export function skinTypeTag(t: TranslateFn, key: SkinType): string {
  return t(`skinType.${key}.tag` as TranslationKey);
}

export function concernLabel(t: TranslateFn, key: SkinConcern): string {
  return t(`concern.${key}.label` as TranslationKey);
}

export function concernTag(t: TranslateFn, key: SkinConcern): string {
  return t(`concern.${key}.tag` as TranslationKey);
}

export function concernDescription(t: TranslateFn, key: SkinConcern): string {
  return t(`concern.${key}.description` as TranslationKey);
}

export function irritationLabel(t: TranslateFn, risk: string): string {
  const key = `irritation.${risk}` as TranslationKey;
  return key in en ? t(key) : risk;
}

export function categoryLabel(t: TranslateFn, category: string): string {
  const key = `category.${category}` as TranslationKey;
  return key in en ? t(key) : category;
}

/** Localizes stored English relative timestamps like "3 days ago" or computes dynamically from scannedAt. */
export function localizeScannedAt(
  t: TranslateFn,
  label: string,
  scannedAt?: number
): string {
  if (typeof scannedAt === 'number' && Number.isFinite(scannedAt) && scannedAt > 0) {
    const diffMs = Math.max(0, Date.now() - scannedAt);
    const diffDays = Math.floor(diffMs / (24 * 60 * 60 * 1000));
    if (diffDays === 0) return t('common.justNow');
    if (diffDays === 1) return t('common.yesterday');
    if (diffDays < 7) return t('common.daysAgo', { count: diffDays });
    const weeks = Math.floor(diffDays / 7);
    if (weeks === 1) return t('common.weekAgo');
    return t('common.weeksAgo', { count: weeks });
  }
  const trimmed = label.trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'just now') return t('common.justNow');
  if (lower === 'yesterday') return t('common.yesterday');
  const daysMatch = lower.match(/^(\d+)\s+days?\s+ago$/);
  if (daysMatch) return t('common.daysAgo', { count: Number(daysMatch[1]) });
  if (/^1\s+week\s+ago$/.test(lower)) return t('common.weekAgo');
  const weeksMatch = lower.match(/^(\d+)\s+weeks?\s+ago$/);
  if (weeksMatch) return t('common.weeksAgo', { count: Number(weeksMatch[1]) });
  return label;
}
