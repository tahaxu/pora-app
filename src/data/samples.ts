import type { SampleProduct, ShelfProduct } from '../types/inci';

export const SAMPLE_PRODUCTS: SampleProduct[] = [
  {
    id: 'daily-moisturizer',
    name: 'Daily Moisturizer',
    meta: '50 ml • For face',
    rawIngredients:
      'Aqua, Glycerin, Isopropyl Myristate, Cetearyl Alcohol, Niacinamide, Cocos Nucifera Oil, Panthenol, Tocopherol, Polysorbate 20, Allantoin, Phenoxyethanol, Sodium Hyaluronate.',
  },
  {
    id: 'niacinamide-serum',
    name: 'Niacinamide Serum',
    meta: '30 ml • Blemish care',
    rawIngredients:
      'Aqua, Niacinamide, Glycerin, Pentylene Glycol, Zinc PCA, Panthenol, Sodium Hyaluronate, Allantoin, Phenoxyethanol.',
  },
  {
    id: 'cleansing-oil',
    name: 'Cleansing Oil',
    meta: '150 ml • Makeup remover',
    rawIngredients:
      'Helianthus Annuus Seed Oil, Isopropyl Palmitate, Cocos Nucifera Oil, Ethylhexyl Palmitate, Polysorbate 80, Parfum, Tocopherol.',
  },
  {
    id: 'barrier-gel-cream',
    name: 'Barrier Gel Cream',
    meta: '50 ml • Dimethicone + Ceramides',
    rawIngredients:
      'Aqua, Glycerin, Dimethicone, Butylene Glycol, Squalane, Ceramide NP, Centella Asiatica Extract, Glyceryl Stearate, Panthenol, Phenoxyethanol.',
  },
];

export const DEFAULT_SAMPLE_PRODUCT = SAMPLE_PRODUCTS[0];

export const INITIAL_SHELF_PRODUCTS: ShelfProduct[] = [];
