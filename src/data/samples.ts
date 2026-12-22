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

// Calibrated so with default Oily + Comedones + Fungal acne profile:
// 4 of 6 products are Skin Safe (>= 50) and 2 are Swap Recommended (< 50).
export const INITIAL_SHELF_PRODUCTS: ShelfProduct[] = [
  {
    id: 'shelf-daily-moisturizer',
    name: 'Daily Moisturizer',
    category: 'Moisturizer',
    meta: '50 ml • For face',
    scannedAtLabel: 'Just now',
    rawIngredients:
      'Aqua, Glycerin, Isopropyl Myristate, Cetearyl Alcohol, Niacinamide, Cocos Nucifera Oil, Panthenol, Tocopherol, Polysorbate 20, Allantoin, Phenoxyethanol, Sodium Hyaluronate.',
  },
  {
    id: 'shelf-cleansing-oil',
    name: 'Cleansing Oil',
    category: 'Cleanser',
    meta: '150 ml • Makeup remover',
    scannedAtLabel: 'Yesterday',
    rawIngredients:
      'Helianthus Annuus Seed Oil, Isopropyl Palmitate, Cocos Nucifera Oil, Ethylhexyl Palmitate, Polysorbate 80, Parfum, Tocopherol.',
  },
  {
    id: 'shelf-niacinamide-serum',
    name: 'Niacinamide Serum',
    category: 'Serum',
    meta: '30 ml • Blemish care',
    scannedAtLabel: '3 days ago',
    rawIngredients:
      'Aqua, Niacinamide, Glycerin, Pentylene Glycol, Zinc PCA, Panthenol, Sodium Hyaluronate, Allantoin, Phenoxyethanol.',
  },
  {
    id: 'shelf-sunscreen-spf50',
    name: 'Sunscreen SPF 50',
    category: 'Sunscreen',
    meta: '50 ml • Daily UV',
    scannedAtLabel: '5 days ago',
    rawIngredients:
      'Aqua, Dibutyl Adipate, Butylene Glycol, Dimethicone, Niacinamide, Ethylhexyl Triazone, Glyceryl Stearate, Tocopherol, Phenoxyethanol.',
  },
  {
    id: 'shelf-gel-cleanser',
    name: 'Gel Cleanser',
    category: 'Cleanser',
    meta: '200 ml • Gentle wash',
    scannedAtLabel: '1 week ago',
    rawIngredients:
      'Aqua, Glycerin, Propanediol, Panthenol, Centella Asiatica Extract, Allantoin, Xanthan Gum, Citric Acid, Phenoxyethanol.',
  },
  {
    id: 'shelf-eye-cream',
    name: 'Eye Cream',
    category: 'Eye Care',
    meta: '15 ml • Barrier repair',
    scannedAtLabel: '2 weeks ago',
    rawIngredients:
      'Aqua, Glycerin, Squalane, Caprylic/Capric Triglyceride, Ceramide NP, Niacinamide, Sodium Hyaluronate, Carbomer, Phenoxyethanol.',
  },
];
