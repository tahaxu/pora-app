import { Platform } from 'react-native';

/**
 * Supported UI languages: Tier-1 market languages + Turkish.
 * `englishName` is passed to Gemini prompts when translating/generating text.
 */
export const SUPPORTED_LANGUAGES = [
  { code: 'en', nativeName: 'English', englishName: 'English', flag: '🇺🇸', locale: 'en-US' },
  { code: 'tr', nativeName: 'Türkçe', englishName: 'Turkish', flag: '🇹🇷', locale: 'tr-TR' },
  { code: 'de', nativeName: 'Deutsch', englishName: 'German', flag: '🇩🇪', locale: 'de-DE' },
  { code: 'fr', nativeName: 'Français', englishName: 'French', flag: '🇫🇷', locale: 'fr-FR' },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish', flag: '🇪🇸', locale: 'es-ES' },
  { code: 'it', nativeName: 'Italiano', englishName: 'Italian', flag: '🇮🇹', locale: 'it-IT' },
  { code: 'nl', nativeName: 'Nederlands', englishName: 'Dutch', flag: '🇳🇱', locale: 'nl-NL' },
  { code: 'sv', nativeName: 'Svenska', englishName: 'Swedish', flag: '🇸🇪', locale: 'sv-SE' },
  { code: 'da', nativeName: 'Dansk', englishName: 'Danish', flag: '🇩🇰', locale: 'da-DK' },
  { code: 'no', nativeName: 'Norsk', englishName: 'Norwegian (Bokmål)', flag: '🇳🇴', locale: 'nb-NO' },
  { code: 'fi', nativeName: 'Suomi', englishName: 'Finnish', flag: '🇫🇮', locale: 'fi-FI' },
  { code: 'ja', nativeName: '日本語', englishName: 'Japanese', flag: '🇯🇵', locale: 'ja-JP' },
  { code: 'ko', nativeName: '한국어', englishName: 'Korean', flag: '🇰🇷', locale: 'ko-KR' },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

export const DEFAULT_LANGUAGE: LanguageCode = 'en';

export function isSupportedLanguage(code: unknown): code is LanguageCode {
  return (
    typeof code === 'string' &&
    SUPPORTED_LANGUAGES.some((lang) => lang.code === code)
  );
}

export function getLanguageMeta(code: LanguageCode) {
  return (
    SUPPORTED_LANGUAGES.find((lang) => lang.code === code) ??
    SUPPORTED_LANGUAGES[0]
  );
}

/** Maps a BCP-47 locale tag (e.g. "de-AT", "nb-NO", "tr_TR") to a supported language. */
export function matchLanguageTag(tag: string | undefined | null): LanguageCode | null {
  if (!tag) return null;
  const base = tag.toLowerCase().replace('_', '-').split('-')[0];
  if (base === 'nb' || base === 'nn' || base === 'no') return 'no';
  return isSupportedLanguage(base) ? base : null;
}

/** Best-effort device language detection without extra native modules. */
export function detectDeviceLanguage(): LanguageCode {
  const candidates: (string | undefined)[] = [];

  if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
    const nav = navigator as Navigator & { languages?: readonly string[] };
    if (Array.isArray(nav.languages)) candidates.push(...nav.languages);
    candidates.push(nav.language);
  }

  try {
    candidates.push(Intl.DateTimeFormat().resolvedOptions().locale);
  } catch {
    // Intl not available — fall through.
  }

  for (const tag of candidates) {
    const match = matchLanguageTag(tag);
    if (match) return match;
  }
  return DEFAULT_LANGUAGE;
}
