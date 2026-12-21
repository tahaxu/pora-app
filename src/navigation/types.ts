export interface ResultScreenParams {
  productName: string;
  productMeta: string;
  rawIngredients: string;
}

export type RootStackParamList = {
  Home: undefined;
  Result: ResultScreenParams;
};
