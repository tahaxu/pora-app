import type { NavigatorScreenParams } from '@react-navigation/native';

export interface ResultScreenParams {
  productName: string;
  productMeta: string;
  category?: string;
  rawIngredients: string;
  photoUri?: string;
  shelfItemId?: string;
}

export type MainTabParamList = {
  Scan: undefined;
  Search: { initialQuery?: string } | undefined;
  Shelf: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Welcome: undefined;
  OnboardingSkinType: { mode?: 'onboarding' | 'edit' } | undefined;
  OnboardingConcerns: { mode?: 'onboarding' | 'edit' } | undefined;
  Paywall: { mode?: 'onboarding' | 'manage' } | undefined;
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  Result: ResultScreenParams;
};
