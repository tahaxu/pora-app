import { INGREDIENT_DATABASE } from '../data/ingredients';
import type {
  AnalysisResult,
  AnalyzedIngredient,
  IngredientRecord,
  SkinProfile,
  VerdictTone,
} from '../types/inci';

export function isCosmeticLabelNoise(token: string): boolean {
  const trimmed = token.trim();
  if (!trimmed) return true;
  if (/^(?:code\s*)?f\.?i\.?l\.?\b/i.test(trimmed)) return true;
  if (/^[a-z]?\d{5,}(?:\/\d+)?$/i.test(trimmed)) return true;
  if (/^(?:batch|lot|ref|code)\s*[:#-]?\s*[a-z0-9\/-]+$/i.test(trimmed)) {
    return true;
  }
  if (/^\d+\s*m$/i.test(trimmed)) return true;
  if (/^e?\s*\d+(?:[.,]\d+)?\s*(?:ml|g|gr|oz|fl\.?\s*oz)\.?$/i.test(trimmed)) {
    return true;
  }
  if (
    /^(?:\*+\s*)?(?:from\s+)?(?:organic|natural|certified\s+organic|essential\s+oil)/i.test(
      trimmed
    )
  ) {
    return true;
  }
  if (/^(?:may\s+contain|peut\s+contenir|[iİIı][çcÇC]ereb[iİIı]l[iİIı]r)\s*:?$/i.test(trimmed)) {
    return true;
  }
  if (/^\+\/-$/.test(trimmed)) return true;
  return false;
}

export const normalizeIngredientKey = (value: string): string =>
  value
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b\d+(?:[.,]\d+)?\s*%/g, ' ')
    .replace(/[*†‡•·▪●.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// Build fast lookup map from canonical INCI names and aliases.
const LOOKUP_MAP = new Map<string, IngredientRecord>();

for (const record of INGREDIENT_DATABASE) {
  LOOKUP_MAP.set(normalizeIngredientKey(record.inciName), record);
  for (const alias of record.aliases) {
    LOOKUP_MAP.set(normalizeIngredientKey(alias), record);
  }
}

export function parseIngredientList(rawText: string): string[] {
  if (!rawText || !rawText.trim()) {
    return [];
  }

  let stripped = rawText
    .trim()
    .replace(
      /^(?:active\s+|inactive\s+)?(?:ingredients|[iİIı][çcÇC][iİIı]ndek[iİIı]ler|ingr[eéEÉ]dients|ingredientes|ingredienti|zutaten|inci(?:\s+list)?)\s*[:：\-]?\s*/i,
      ''
    );

  // Protect chemical locant commas (e.g. 1,2-Hexanediol, 1,2,6-Hexanetriol) before splitting.
  const CHEM_COMMA = '__CHEM_COMMA__';
  while (/(\d),(\d)/.test(stripped)) {
    stripped = stripped.replace(/(\d),(\d)/g, `$1${CHEM_COMMA}$2`);
  }

  const parts = stripped.split(/[,;\n\r•·▪●]+/);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of parts) {
    const restored = part.replace(new RegExp(CHEM_COMMA, 'g'), ',');
    const cleaned = restored
      .trim()
      .replace(/[*†‡]+/g, '')
      .replace(/^\[\s*\+\/-\s*/i, '')
      .replace(/^\+\/-\s*/i, '')
      .replace(/^(?:may\s+contain|peut\s+contenir|[iİIı][çcÇC]ereb[iİIı]l[iİIı]r)\s*:\s*/i, '')
      .replace(/^[\[\s]+|[\]\s]+$/g, '')
      .replace(/[.:;]+$/, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleaned) continue;
    if (isCosmeticLabelNoise(cleaned)) continue;

    const dedupeKey = cleaned.toLowerCase();
    if (seen.has(dedupeKey)) continue;

    seen.add(dedupeKey);
    result.push(cleaned);
  }

  return result;
}

export function lookupIngredient(
  rawName: string,
  extraRecords?: Record<string, IngredientRecord>
): IngredientRecord | null {
  const direct = normalizeIngredientKey(rawName);
  if (!direct) return null;

  const exactMatch = LOOKUP_MAP.get(direct);
  if (exactMatch) return exactMatch;

  if (extraRecords && extraRecords[direct]) {
    return extraRecords[direct];
  }

  // Try matching slash-separated INCI labels such as "Aqua / Water".
  if (rawName.includes('/')) {
    const segments = rawName.split('/');
    for (const seg of segments) {
      const candidate = normalizeIngredientKey(seg);
      const match = LOOKUP_MAP.get(candidate);
      if (match) return match;
      if (extraRecords && extraRecords[candidate]) {
        return extraRecords[candidate];
      }
    }
  }

  // Try raw lowercased trimmed match (for names containing punctuation like "Alcohol Denat.").
  const rawLower = rawName.toLowerCase().trim();
  for (const record of INGREDIENT_DATABASE) {
    if (record.inciName.toLowerCase() === rawLower) return record;
    if (record.aliases.some((alias) => alias.toLowerCase() === rawLower)) {
      return record;
    }
  }

  if (extraRecords) {
    for (const record of Object.values(extraRecords)) {
      if (record.inciName.toLowerCase() === rawLower) return record;
      if (record.aliases.some((alias) => alias.toLowerCase() === rawLower)) {
        return record;
      }
    }
  }

  return null;
}

export function analyzeIngredients(params: {
  productName: string;
  productMeta: string;
  rawText: string;
  profile: SkinProfile;
  extraRecords?: Record<string, IngredientRecord>;
}): AnalysisResult {
  const { productName, productMeta, rawText, profile, extraRecords } = params;
  const parsedNames = parseIngredientList(rawText);

  const hasComedoneRiskFocus =
    profile.concerns.includes('comedones') ||
    profile.concerns.includes('inflammatory') ||
    profile.skinType === 'oily' ||
    profile.skinType === 'combination';
  const hasFungalFocus = profile.concerns.includes('fungal');
  const hasSensitivityFocus = profile.concerns.includes('sensitivity');

  const analyzed: AnalyzedIngredient[] = [];
  let deduction = 0;
  let beneficialCount = 0;

  let poreCloggerCount = 0;
  let fungalTriggerCount = 0;
  let irritantCount = 0;
  let safeCount = 0;
  let neutralCount = 0;

  for (const rawName of parsedNames) {
    const record = lookupIngredient(rawName, extraRecords);

    if (!record) {
      neutralCount += 1;
      analyzed.push({
        rawName,
        displayName: rawName,
        record: null,
        status: 'neutral',
        badgeLabel: 'Pending',
        reason: 'Ingredient could not be verified yet.',
        isBeneficialHighlight: false,
      });
      continue;
    }

    if (record.comedogenicRating >= 3 && hasComedoneRiskFocus) {
      poreCloggerCount += 1;
      const oilyBonus =
        profile.skinType === 'oily' || profile.concerns.includes('comedones')
          ? 2
          : 0;
      deduction += record.comedogenicRating * 5 + oilyBonus;

      analyzed.push({
        rawName,
        displayName: record.inciName,
        record,
        status: 'pore_clogger',
        badgeLabel: `${record.comedogenicRating}/5 Pore Clogger`,
        reason: record.whyItAffectsYou,
        isBeneficialHighlight: false,
      });
      continue;
    }

    if (record.fungalAcneTrigger && hasFungalFocus) {
      fungalTriggerCount += 1;
      deduction += 13;

      analyzed.push({
        rawName,
        displayName: record.inciName,
        record,
        status: 'fungal_trigger',
        badgeLabel: 'Fungal Trigger',
        reason: record.whyItAffectsYou,
        isBeneficialHighlight: false,
      });
      continue;
    }

    if (
      record.irritationRisk === 'High' ||
      (record.irritationRisk === 'Moderate' && hasSensitivityFocus)
    ) {
      irritantCount += 1;
      deduction += record.irritationRisk === 'High' ? 18 : 10;

      analyzed.push({
        rawName,
        displayName: record.inciName,
        record,
        status: 'irritant',
        badgeLabel: 'Irritant Risk',
        reason: record.whyItAffectsYou,
        isBeneficialHighlight: false,
      });
      continue;
    }

    safeCount += 1;
    if (record.highlightAsBeneficial) {
      beneficialCount += 1;
    }
    analyzed.push({
      rawName,
      displayName: record.inciName,
      record,
      status: 'safe',
      badgeLabel: 'Safe',
      reason: record.quickVerdict,
      isBeneficialHighlight: Boolean(record.highlightAsBeneficial),
    });
  }

  const watchOut = analyzed.filter(
    (item) =>
      item.status === 'pore_clogger' ||
      item.status === 'fungal_trigger' ||
      item.status === 'irritant'
  );
  const safe = analyzed.filter((item) => item.status === 'safe');
  const neutral = analyzed.filter((item) => item.status === 'neutral');

  let score: number;
  if (parsedNames.length === 0 || (watchOut.length === 0 && safeCount === 0)) {
    score = 0;
  } else if (watchOut.length === 0) {
    score = Math.min(96, 86 + Math.min(10, beneficialCount * 2));
  } else {
    score = Math.max(12, Math.min(98, 100 - deduction));
  }

  let verdictLabel: string;
  let verdictTone: VerdictTone;

  if (score < 50) {
    verdictLabel = 'Not a great match';
    verdictTone = 'danger';
  } else if (score < 75) {
    verdictLabel = 'Use with caution';
    verdictTone = 'warning';
  } else {
    verdictLabel = 'Great match';
    verdictTone = 'safe';
  }

  return {
    productName: productName.trim() || 'Scanned Product',
    productMeta: productMeta.trim() || `${parsedNames.length} ingredients`,
    totalCount: parsedNames.length,
    score,
    verdictLabel,
    verdictTone,
    poreCloggerCount,
    fungalTriggerCount,
    irritantCount,
    safeCount,
    neutralCount,
    ingredients: analyzed,
    watchOut,
    safe,
    neutral,
  };
}
