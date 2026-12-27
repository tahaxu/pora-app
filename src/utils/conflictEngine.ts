import type { TranslationKey } from '../i18n/en';
import type {
  IngredientRecord,
  RoutineSlot,
  RoutineState,
  ShelfProduct,
} from '../types/inci';
import {
  lookupIngredient,
  normalizeIngredientKey,
  parseIngredientList,
} from './analyzer';

export type ActiveFamily =
  | 'retinoid'
  | 'aha'
  | 'bha'
  | 'benzoyl_peroxide'
  | 'vitamin_c'
  | 'copper_peptide';

export interface DetectedActive {
  family: ActiveFamily;
  displayName: string;
}

export type ConflictRuleId =
  | 'retinoid_acid'
  | 'retinoid_bpo'
  | 'retinoid_vitc'
  | 'acid_acid'
  | 'vitc_acid'
  | 'bpo_vitc'
  | 'bpo_acid'
  | 'retinoid_retinoid'
  | 'copper_acid_vitc';

export interface IngredientConflict {
  id: string;
  ruleId: ConflictRuleId;
  severity: 'high' | 'medium';
  slot?: RoutineSlot;
  productAId: string;
  productAName: string;
  ingredientA: string;
  productBId: string;
  productBName: string;
  ingredientB: string;
  tipKey: TranslationKey;
}

interface ActiveMatcher {
  family: ActiveFamily;
  patterns: RegExp[];
  exclude?: RegExp[];
}

// Note: Citric Acid (pH adjuster) and Ascorbyl Palmitate (mild antioxidant ester)
// are intentionally excluded to avoid false positives on ordinary moisturizers/cleansers.
const ACTIVE_MATCHERS: ActiveMatcher[] = [
  {
    family: 'retinoid',
    patterns: [
      /\bretinol\b/i,
      /\bretinal\b/i,
      /\bretinaldehyde\b/i,
      /\btretinoin\b/i,
      /\badapalene\b/i,
      /\btazarotene\b/i,
      /\btrifarotene\b/i,
      /\bhydroxypinacolone retinoate\b/i,
      /\bgranactive retinoid\b/i,
      /\bretinyl palmitate\b/i,
      /\bretinyl propionate\b/i,
      /\bretinyl acetate\b/i,
      /\bretinyl retinoate\b/i,
      /\bretinoid\b/i,
    ],
  },
  {
    family: 'aha',
    patterns: [
      /\bglycolic acid\b/i,
      /\blactic acid\b/i,
      /\bmandelic acid\b/i,
      /\bmalic acid\b/i,
      /\btartaric acid\b/i,
      /\balpha hydroxy acid\b/i,
      /\bglikolik asit\b/i,
      /\blaktik asit\b/i,
      /\bmandelik asit\b/i,
    ],
  },
  {
    family: 'bha',
    patterns: [
      /\bsalicylic acid\b/i,
      /\bbetaine salicylate\b/i,
      /\bcapryloyl salicylic acid\b/i,
      /\bbeta hydroxy acid\b/i,
      /\bsalisilik asit\b/i,
    ],
  },
  {
    family: 'benzoyl_peroxide',
    patterns: [/\bbenzoyl peroxide\b/i, /\bbenzoil peroksit\b/i],
  },
  {
    family: 'vitamin_c',
    patterns: [
      /\bl-ascorbic acid\b/i,
      /\bascorbic acid\b/i,
      /\b3-o-ethyl ascorbic acid\b/i,
      /\bethyl ascorbic acid\b/i,
      /\bvitamin c\b/i,
      /\bc vitamini\b/i,
    ],
    exclude: [/\bascorbyl palmitate\b/i, /\bascorbyl glucoside\b/i, /\bsodium ascorbyl phosphate\b/i, /\bmagnesium ascorbyl phosphate\b/i],
  },
  {
    family: 'copper_peptide',
    patterns: [
      /\bcopper tripeptide-1\b/i,
      /\bcopper tripeptide\b/i,
      /\bghk-cu\b/i,
      /\bcopper peptide\b/i,
      /\bbak[ıi]r peptit\b/i,
    ],
  },
];

interface ConflictRuleDef {
  ruleId: ConflictRuleId;
  severity: 'high' | 'medium';
  left: ActiveFamily[];
  right: ActiveFamily[];
  tipKey: TranslationKey;
}

const CONFLICT_RULES: ConflictRuleDef[] = [
  {
    ruleId: 'retinoid_acid',
    severity: 'high',
    left: ['retinoid'],
    right: ['aha', 'bha'],
    tipKey: 'conflicts.tipSeparateOrAlternate',
  },
  {
    ruleId: 'retinoid_bpo',
    severity: 'high',
    left: ['retinoid'],
    right: ['benzoyl_peroxide'],
    tipKey: 'conflicts.tipBpoRetinoid',
  },
  {
    ruleId: 'retinoid_vitc',
    severity: 'medium',
    left: ['retinoid'],
    right: ['vitamin_c'],
    tipKey: 'conflicts.tipVitcRetinoid',
  },
  {
    ruleId: 'acid_acid',
    severity: 'high',
    left: ['aha', 'bha'],
    right: ['aha', 'bha'],
    tipKey: 'conflicts.tipMultipleAcids',
  },
  {
    ruleId: 'vitc_acid',
    severity: 'medium',
    left: ['vitamin_c'],
    right: ['aha', 'bha'],
    tipKey: 'conflicts.tipVitcAcid',
  },
  {
    ruleId: 'bpo_vitc',
    severity: 'high',
    left: ['benzoyl_peroxide'],
    right: ['vitamin_c'],
    tipKey: 'conflicts.tipBpoVitc',
  },
  {
    ruleId: 'bpo_acid',
    severity: 'high',
    left: ['benzoyl_peroxide'],
    right: ['aha', 'bha'],
    tipKey: 'conflicts.tipBpoAcid',
  },
  {
    ruleId: 'retinoid_retinoid',
    severity: 'high',
    left: ['retinoid'],
    right: ['retinoid'],
    tipKey: 'conflicts.tipDoubleRetinoid',
  },
  {
    ruleId: 'copper_acid_vitc',
    severity: 'medium',
    left: ['copper_peptide'],
    right: ['aha', 'bha', 'vitamin_c'],
    tipKey: 'conflicts.tipCopperPeptide',
  },
];

export function formatProductLabel(
  product: Pick<ShelfProduct, 'brand' | 'name'>
): string {
  const name = product.name.trim();
  const brand = product.brand?.trim() || '';
  if (!brand) return name;
  if (name.toLowerCase().startsWith(brand.toLowerCase())) return name;
  return `${brand} ${name}`;
}

function matchActiveFamily(candidate: string): ActiveFamily | null {
  if (!candidate) return null;
  for (const matcher of ACTIVE_MATCHERS) {
    if (matcher.exclude?.some((rx) => rx.test(candidate))) {
      continue;
    }
    if (matcher.patterns.some((rx) => rx.test(candidate))) {
      return matcher.family;
    }
  }
  return null;
}

export function classifyProductActives(
  product: ShelfProduct,
  extraRecords?: Record<string, IngredientRecord>
): DetectedActive[] {
  if (!product?.rawIngredients || !product.rawIngredients.trim()) {
    return [];
  }

  const parsed = parseIngredientList(product.rawIngredients);
  if (parsed.length === 0) return [];

  const foundByFamily = new Map<ActiveFamily, string>();

  for (const token of parsed) {
    const record = lookupIngredient(token, extraRecords);
    const normalizedRaw = normalizeIngredientKey(token);
    const normalizedInci = record ? normalizeIngredientKey(record.inciName) : '';

    // Prefer checking the canonical INCI name first, then raw token (for aliases/Turkish names).
    const family =
      matchActiveFamily(normalizedInci) ??
      matchActiveFamily(record?.inciName ?? '') ??
      matchActiveFamily(normalizedRaw) ??
      matchActiveFamily(token);

    if (family && !foundByFamily.has(family)) {
      foundByFamily.set(family, record?.inciName || token);
    }
  }

  return Array.from(foundByFamily.entries()).map(([family, displayName]) => ({
    family,
    displayName,
  }));
}

export function detectProductConflicts(
  products: ShelfProduct[],
  extraRecords?: Record<string, IngredientRecord>,
  slot?: RoutineSlot
): IngredientConflict[] {
  if (!Array.isArray(products) || products.length < 2) {
    return [];
  }

  const analyzed = products
    .filter((product) => Boolean(product && product.id))
    .map((product) => ({
      product,
      actives: classifyProductActives(product, extraRecords),
    }))
    .filter((entry) => entry.actives.length > 0);

  if (analyzed.length < 2) return [];

  const conflicts: IngredientConflict[] = [];
  const seenKeys = new Set<string>();

  for (let i = 0; i < analyzed.length; i++) {
    for (let j = i + 1; j < analyzed.length; j++) {
      const a = analyzed[i];
      const b = analyzed[j];
      if (a.product.id === b.product.id) continue;

      const sortedPair = [a.product.id, b.product.id].sort().join('::');

      for (const rule of CONFLICT_RULES) {
        const directLeft = a.actives.find((act) => rule.left.includes(act.family));
        const directRight = b.actives.find((act) => rule.right.includes(act.family));

        const revLeft = b.actives.find((act) => rule.left.includes(act.family));
        const revRight = a.actives.find((act) => rule.right.includes(act.family));

        const useDirect = Boolean(directLeft && directRight);
        const useReverse = !useDirect && Boolean(revLeft && revRight);

        if (!useDirect && !useReverse) continue;

        const dedupeKey = `${slot ?? 'shelf'}::${sortedPair}::${rule.ruleId}`;
        if (seenKeys.has(dedupeKey)) continue;
        seenKeys.add(dedupeKey);

        const first = useDirect ? a : b;
        const second = useDirect ? b : a;
        const ingFirst = useDirect ? directLeft! : revLeft!;
        const ingSecond = useDirect ? directRight! : revRight!;

        conflicts.push({
          id: dedupeKey,
          ruleId: rule.ruleId,
          severity: rule.severity,
          slot,
          productAId: first.product.id,
          productAName: formatProductLabel(first.product),
          ingredientA: ingFirst.displayName,
          productBId: second.product.id,
          productBName: formatProductLabel(second.product),
          ingredientB: ingSecond.displayName,
          tipKey: rule.tipKey,
        });
      }
    }
  }

  return conflicts.sort((x, y) => {
    if (x.severity !== y.severity) {
      return x.severity === 'high' ? -1 : 1;
    }
    return x.id.localeCompare(y.id);
  });
}

export function detectRoutineConflicts(
  routine: RoutineState,
  shelf: ShelfProduct[],
  extraRecords?: Record<string, IngredientRecord>
): IngredientConflict[] {
  const byId = new Map<string, ShelfProduct>();
  for (const item of shelf) {
    if (item?.id) byId.set(item.id, item);
  }

  const all: IngredientConflict[] = [];
  const slots: RoutineSlot[] = ['morning', 'noon', 'evening'];
  for (const slot of slots) {
    const seen = new Set<string>();
    const slotProducts: ShelfProduct[] = [];
    for (const id of routine[slot] ?? []) {
      if (seen.has(id)) continue;
      seen.add(id);
      const product = byId.get(id);
      if (product) slotProducts.push(product);
    }
    all.push(...detectProductConflicts(slotProducts, extraRecords, slot));
  }

  return all;
}
