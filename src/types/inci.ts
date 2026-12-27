export type SkinType = 'oily' | 'combination' | 'normal' | 'dry';

export type SkinConcern =
  | 'comedones'
  | 'inflammatory'
  | 'fungal'
  | 'sensitivity';

export interface SkinProfile {
  skinType: SkinType;
  concerns: SkinConcern[];
}

export type IrritationRisk = 'Very Low' | 'Low' | 'Moderate' | 'High';

export interface IngredientRecord {
  id: string;
  inciName: string;
  aliases: string[];
  category: string;
  safetyScore: number; // 0 - 100
  comedogenicRating: 0 | 1 | 2 | 3 | 4 | 5;
  fungalAcneTrigger: boolean;
  irritationRisk: IrritationRisk;
  whyItAffectsYou: string;
  quickVerdict: string;
  bestFor: string[];
  watchOutIf: string[];
  keyBenefits: string[];
  highlightAsBeneficial?: boolean;
}

export type FlaggedStatus =
  | 'pore_clogger'
  | 'fungal_trigger'
  | 'irritant'
  | 'safe'
  | 'neutral';

export interface AnalyzedIngredient {
  rawName: string;
  displayName: string;
  record: IngredientRecord | null;
  status: FlaggedStatus;
  badgeLabel: string;
  reason: string;
  isBeneficialHighlight: boolean;
}

export type VerdictTone = 'danger' | 'warning' | 'safe';

export interface AnalysisResult {
  productName: string;
  productMeta: string;
  totalCount: number;
  score: number;
  verdictLabel: string;
  verdictTone: VerdictTone;
  poreCloggerCount: number;
  fungalTriggerCount: number;
  irritantCount: number;
  safeCount: number;
  neutralCount: number;
  ingredients: AnalyzedIngredient[];
  watchOut: AnalyzedIngredient[];
  safe: AnalyzedIngredient[];
  neutral: AnalyzedIngredient[];
}

export interface SampleProduct {
  id: string;
  name: string;
  meta: string;
  rawIngredients: string;
}

export type ProPlan = 'yearly' | 'monthly' | 'weekly';

export type ScanMatchSource = 'user_photo_lookup' | 'manual';

export const PRODUCT_CATEGORIES = [
  'Cleanser',
  'Toner',
  'Serum',
  'Moisturizer',
  'Eye Care',
  'Sunscreen',
  'Exfoliant',
  'Mask',
  'Oil',
  'Skincare',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export interface ShelfProduct {
  id: string;
  name: string;
  brand?: string;
  category: string;
  meta: string;
  scannedAtLabel: string;
  scannedAt?: number;
  rawIngredients: string;
  notes?: string;
  photoUri?: string;
  officialImageUrl?: string;
  matchSource?: ScanMatchSource;
}

export interface WishlistItem {
  id: string;
  brand: string;
  name: string;
  category: string;
  notes?: string;
  createdAt: number;
}

export type RoutineSlot = 'morning' | 'noon' | 'evening';

export interface RoutineState {
  morning: string[];
  noon: string[];
  evening: string[];
}

export const SKIN_TYPE_OPTIONS: {
  key: SkinType;
  label: string;
  subtitle: string;
  tag: string;
}[] = [
  {
    key: 'oily',
    label: 'Oily',
    subtitle: 'Shiny by midday, visible pores',
    tag: 'All-over shine',
  },
  {
    key: 'combination',
    label: 'Combination',
    subtitle: 'Oily T-zone, drier cheeks',
    tag: 'T-zone shine + dry cheeks',
  },
  {
    key: 'normal',
    label: 'Normal',
    subtitle: 'Balanced, rarely breaks out',
    tag: 'Calm & even',
  },
  {
    key: 'dry',
    label: 'Dry',
    subtitle: 'Tight, flaky, or rough',
    tag: 'Tight after washing',
  },
];

export const SKIN_CONCERN_OPTIONS: {
  key: SkinConcern;
  label: string;
  tag: string;
  description: string;
}[] = [
  {
    key: 'comedones',
    label: 'Comedones',
    tag: 'Non-inflamed bumps',
    description: 'Blackheads, whiteheads & clogged pores',
  },
  {
    key: 'inflammatory',
    label: 'Inflammatory acne',
    tag: 'Deep & painful',
    description: 'Red, swollen or tender pimples',
  },
  {
    key: 'fungal',
    label: 'Fungal acne',
    tag: 'Itchy clusters',
    description: 'Tiny uniform itchy bumps on forehead/jaw',
  },
  {
    key: 'sensitivity',
    label: 'Sensitivity',
    tag: 'Reacts easily',
    description: 'Redness, stinging or burning barrier',
  },
];

export const SKIN_TYPE_LABELS: Record<SkinType, string> = {
  oily: 'Oily',
  combination: 'Combination',
  normal: 'Normal',
  dry: 'Dry',
};

export const SKIN_CONCERN_LABELS: Record<SkinConcern, string> = {
  comedones: 'Comedones',
  inflammatory: 'Inflammatory acne',
  fungal: 'Fungal acne',
  sensitivity: 'Sensitivity',
};
