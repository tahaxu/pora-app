import type { TranslationDictionary } from '../en';
import type { LanguageCode } from '../languages';
import { da } from './da';
import { de } from './de';
import { es } from './es';
import { fi } from './fi';
import { fr } from './fr';
import { it } from './it';
import { ja } from './ja';
import { ko } from './ko';
import { nl } from './nl';
import { no } from './no';
import { sv } from './sv';
import { tr } from './tr';

/**
 * All 12 non-English dictionaries (Tier-1 markets + Turkish).
 * English (`en`) is imported directly as the fallback/source of truth.
 */
export const TRANSLATIONS: Partial<Record<LanguageCode, TranslationDictionary>> = {
  tr,
  de,
  fr,
  es,
  it,
  nl,
  sv,
  da,
  no,
  fi,
  ja,
  ko,
};
