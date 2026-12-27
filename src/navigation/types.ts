import type { NavigatorScreenParams } from '@react-navigation/native';
import type { IngredientRecord, ScanMatchSource } from '../types/inci';

export interface ResultScreenParams {
  productName: string;
  brand?: string;
  productMeta: string;
  category?: string;
  rawIngredients: string;
  photoUri?: string;
  officialImageUrl?: string;
  matchSource?: ScanMatchSource;
  shelfItemId?: string;
  initialRecords?: IngredientRecord[];
}

export type MainTabParamList = {
  Scan:
    | {
        resetAt?: number;
        prefillBrand?: string;
        prefillName?: string;
        prefillCategory?: string;
        prefillShelfId?: string;
      }
    | undefined;
  Search: { initialQuery?: string } | undefined;
  Shelf: undefined;
  Routine: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Welcome: undefined;
  OnboardingSkinType: { mode?: 'onboarding' | 'edit' } | undefined;
  OnboardingConcerns: { mode?: 'onboarding' | 'edit' } | undefined;
  Paywall:
    | {
        mode?: 'onboarding' | 'manage' | 'limit';
        limitSource?: 'scan' | 'search' | 'conflicts' | 'routine_ai';
      }
    | undefined;
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  Result: ResultScreenParams;
  Wishlist: undefined;
};
