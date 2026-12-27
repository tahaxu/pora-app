export interface Env {
  GEMINI_API_KEY?: string;
  AI_RATE_LIMITER?: RateLimit;
  ALLOWED_ORIGINS?: string;
  ENFORCE_REVENUECAT_AUTH?: string;
  REVENUECAT_SECRET_KEY?: string;
  REVENUECAT_ENTITLEMENT_ID?: string;
}

export type SupportedMimeType = 'image/jpeg' | 'image/png' | 'image/webp';

export type IrritationRisk = 'Very Low' | 'Low' | 'Moderate' | 'High';

export interface IngredientRecord {
  id: string;
  inciName: string;
  aliases: string[];
  category: string;
  safetyScore: number;
  comedogenicRating: 0 | 1 | 2 | 3 | 4 | 5;
  fungalAcneTrigger: boolean;
  irritationRisk: IrritationRisk;
  whyItAffectsYou: string;
  quickVerdict: string;
  bestFor: string[];
  watchOutIf: string[];
  keyBenefits: string[];
}

export interface OcrRequestPayload {
  action: 'ocr_ingredients';
  imageBase64: string;
  mimeType: SupportedMimeType;
}

export interface ValidateIngredientsRequestPayload {
  action: 'validate_ingredients';
  ingredients: string[];
  language?: string;
}

export interface SearchIngredientRequestPayload {
  action: 'search_ingredient';
  query: string;
  language?: string;
}

export interface TranslationInputItem {
  id: string;
  category: string;
  quickVerdict: string;
  whyItAffectsYou: string;
  bestFor: string[];
  watchOutIf: string[];
  keyBenefits: string[];
}

export interface TranslateIngredientsRequestPayload {
  action: 'translate_ingredients';
  items: TranslationInputItem[];
  language: string;
}

export interface RoutineProductInput {
  id: string;
  name: string;
  brand?: string;
  category: string;
  actives: string[];
}

export interface GenerateRoutineRequestPayload {
  action: 'generate_routine';
  products: RoutineProductInput[];
  skinType: 'oily' | 'combination' | 'normal' | 'dry';
  concerns: ('comedones' | 'inflammatory' | 'fungal' | 'sensitivity')[];
  language?: string;
}

export type ProxyRequestPayload =
  | OcrRequestPayload
  | ValidateIngredientsRequestPayload
  | SearchIngredientRequestPayload
  | TranslateIngredientsRequestPayload
  | GenerateRoutineRequestPayload;

export interface OcrIngredientsResponse {
  status: 'OK' | 'UNCLEAR';
  ingredients: string[];
  reason?: string;
}

export interface ValidationResultItem {
  input: string;
  status: 'valid' | 'label_noise' | 'invalid';
  record?: IngredientRecord;
}

export interface ValidateIngredientsResponse {
  status: 'OK' | 'UNCLEAR';
  results: ValidationResultItem[];
  reason?: string;
}

export interface SearchIngredientResponse {
  status: 'OK' | 'UNCLEAR';
  found: boolean;
  record?: IngredientRecord;
  reason?: string;
}

export interface TranslatedIngredientItem {
  id: string;
  category: string;
  quickVerdict: string;
  whyItAffectsYou: string;
  bestFor: string[];
  watchOutIf: string[];
  keyBenefits: string[];
}

export interface TranslateIngredientsResponse {
  status: 'OK' | 'UNCLEAR';
  items: TranslatedIngredientItem[];
  reason?: string;
}

export interface GenerateRoutineResponse {
  status: 'OK' | 'UNCLEAR';
  morning: string[];
  noon: string[];
  evening: string[];
  summary?: string;
  reason?: string;
}
