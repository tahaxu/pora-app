import { parseIngredientList } from '../utils/analyzer';

export const KNOWN_SKINCARE_BRANDS: string[] = [
  'La Roche-Posay',
  'The Purest Solutions',
  'The Inkey List',
  'Beauty of Joseon',
  'First Aid Beauty',
  'Good Molecules',
  'Drunk Elephant',
  'Paula\'s Choice',
  'Estée Lauder',
  'Yves Rocher',
  'Some By Mi',
  'Hada Labo',
  'Round Lab',
  'Mia Klinika',
  'L\'Occitane',
  'L\'Oréal',
  'Tower 28',
  'Skin1004',
  'CeraVe',
  'Bioderma',
  'Garnier',
  'Neutrogena',
  'Cetaphil',
  'Eucerin',
  'Caudalie',
  'Clinique',
  'Clarins',
  'Lancôme',
  'Shiseido',
  'Vanicream',
  'Dermalogica',
  'Bepanthol',
  'Dermoskin',
  'Heliocare',
  'Diadermine',
  'Innisfree',
  'Medicube',
  'The Ordinary',
  'Cosrx',
  'Nivea',
  'Avène',
  'Vichy',
  'Simple',
  'Anua',
  'Kiehl\'s',
  'Sinoz',
  'Maruderm',
  'Uriage',
  'A-Derma',
  'Isdin',
  'Solante',
  'Sebamed',
  'Cyrene',
  'Siveno',
  'Cream Co',
  'Nuxe',
  'Pixi',
  'Glossier',
  'Rhode',
  'Laneige',
  'Torriden',
  'Haruharu',
  'Bioré',
  'Aveeno',
  'Olay',
  'Differin',
  'PanOxyl',
  'Murad',
  'Byoma',
  'Bubble',
  'Naturium',
  'Missha',
  'Purito',
  'Klairs',
  'Isntree',
  'Mixsoon',
  'Axis-Y',
  'Numbuzin',
  'Origins',
  'Svr',
  'RoC',
  'Babe',
  'e.l.f.',
];

export interface ParsedLabelInfo {
  rawOcrText: string;
  extractedIngredientsText: string;
  ingredients: string[];
  detectedBrand: string | null;
  detectedProductName: string | null;
  detectedBarcode: string | null;
  detectedVolumeMeta: string | null;
}

const stripDiacritics = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const INCI_KEYWORDS = [
  'aqua',
  'water',
  'eau',
  'glycerin',
  'glycol',
  'alcohol',
  'sodium',
  'potassium',
  'extract',
  'acid',
  'oil',
  'butter',
  'ceramide',
  'niacinamide',
  'dimethicone',
  'phenoxyethanol',
  'tocopherol',
  'panthenol',
  'parfum',
  'fragrance',
  'stearate',
  'polysorbate',
  'citric',
  'xanthan',
  'carbomer',
  'edta',
  'hyaluronate',
  'squalane',
  'cetearyl',
  'cetyl',
  'peg-',
  'ppg-',
  'caprylyl',
  'caprylic',
  'ethylhexyl',
  'betaine',
  'cholesterol',
  'allantoin',
  'tocopheryl',
  'hexanediol',
  'benzoate',
  'sorbate',
  'chloride',
  'hydroxide',
  'phosphate',
  'lauryl',
  'laureth',
  'myristate',
  'palmitate',
  'silicone',
  'cyclopentasiloxane',
  'silica',
  'titanium',
  'zinc',
  'homosalate',
  'octocrylene',
  'bisabolol',
  'urea',
  'sorbitol',
  'petrolatum',
  'paraffinum',
  'phytosphingosine',
  'madecassoside',
  'centella',
  'salicylic',
  'retinol',
  'azelaic',
  'ascorbic',
];

const HEADER_REGEX =
  /(?:^|[\n\r.:;\s])(ingredients|içindekiler|icindekiler|ingrédients|ingredientes|ingredienti|zutaten|composición|composicion|inci(?:\s+list)?)\s*[:：\-]?\s*/i;

const STOP_MARKER_REGEX =
  /\b(made in|dist\.?\s*by|distributed by|manufactured (?:in|by|for)|directions|how to use|usage|kullanım|kullanim|uyarı|uyari|warnings?|caution|keep out of|batch|lot\s*(?:no)?|exp\.?|pao|www\.|https?:\/\/|©|copyright)\b/i;

const MARKETING_LINE_REGEX =
  /\b(dermatologist|recommended|developed with|fragrance[- ]free|non[- ]comedogenic|for (?:all|oily|dry|normal|sensitive|combination|acne)|with \d|helps restore|moisturizes &|essential ceramides|made in|distributed|www\.|http|@)\b/i;

const BRAND_LOOKUP = KNOWN_SKINCARE_BRANDS.map((brand) => ({
  canonical: brand,
  plain: stripDiacritics(brand).replace(/[^a-z0-9]+/g, ' ').trim(),
})).sort((a, b) => b.plain.length - a.plain.length);

function countInciHits(text: string): number {
  const lower = text.toLowerCase();
  let hits = 0;
  for (const kw of INCI_KEYWORDS) {
    if (lower.includes(kw)) hits += 1;
  }
  return hits;
}

function cleanOcrText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // Rejoin hyphenated line breaks such as "Niacina-\nmide" -> "Niacinamide"
    .replace(/([A-Za-zÀ-ÖØ-öø-ÿ])-\s*\n\s*([A-Za-zÀ-ÖØ-öø-ÿ])/g, '$1$2')
    // Normalize decorative separators inside lists
    .replace(/[•·▪●|]/g, ', ')
    .replace(/[“”"]/g, '')
    .trim();
}

function filterCleanIngredients(items: string[]): string[] {
  return items.filter((item) => {
    const trimmed = item.trim();
    if (!trimmed || trimmed.length < 2 || trimmed.length > 75) return false;
    if (/^\d+$/.test(trimmed)) return false;
    if (/www\.|https?:|\.com\b|\.co\b/i.test(trimmed)) return false;
    if (STOP_MARKER_REGEX.test(trimmed)) return false;
    if (/[!?]/.test(trimmed)) return false;
    // Drop long multi-word marketing sentences unless they contain INCI signals
    const wordCount = trimmed.split(/\s+/).length;
    if (wordCount > 7 && countInciHits(trimmed) === 0) return false;
    return /[A-Za-z]/.test(trimmed);
  });
}

function extractIngredientsSection(cleaned: string): {
  ingredientsText: string;
  remainingText: string;
} {
  const headerMatch = HEADER_REGEX.exec(cleaned);
  if (headerMatch && headerMatch.index !== undefined) {
    const startIdx = headerMatch.index + headerMatch[0].length;
    const afterHeader = cleaned.slice(startIdx);
    const beforeHeader = cleaned.slice(0, headerMatch.index);

    const stopMatch = STOP_MARKER_REGEX.exec(afterHeader);
    let block = stopMatch ? afterHeader.slice(0, stopMatch.index) : afterHeader;
    const trailing = stopMatch ? afterHeader.slice(stopMatch.index) : '';

    // Stop if we hit a clear blank line followed by non-INCI prose.
    const paragraphs = block.split(/\n{2,}/);
    const kept: string[] = [];
    for (let i = 0; i < paragraphs.length; i++) {
      const p = paragraphs[i].trim();
      if (!p) continue;
      if (i === 0) {
        kept.push(p);
      } else {
        const commas = (p.match(/,/g) || []).length;
        if (commas >= 1 || countInciHits(p) >= 2) {
          kept.push(p);
        } else {
          break;
        }
      }
    }
    block = kept.join(', ');

    const flattened = block.replace(/\n+/g, ' ').replace(/\s+,/g, ',').replace(/,+/g, ',').trim();
    const candidateItems = filterCleanIngredients(parseIngredientList(flattened));

    if (candidateItems.length >= 2) {
      return {
        ingredientsText: candidateItems.join(', '),
        remainingText: `${beforeHeader}\n${trailing}`.trim(),
      };
    }
  }

  // Fallback for tight crops with NO "INGREDIENTS:" header: find densest INCI paragraph/line block.
  const lines = cleaned.split('\n').map((l) => l.trim()).filter(Boolean);
  let bestStart = -1;
  let bestEnd = -1;
  let bestScore = 0;

  let curStart = -1;
  let curText = '';

  const evaluateWindow = (start: number, end: number, text: string) => {
    const commas = (text.match(/,/g) || []).length;
    const hits = countInciHits(text);
    const score = hits * 3 + commas * 2;
    if ((commas >= 2 || hits >= 3) && score > bestScore) {
      bestScore = score;
      bestStart = start;
      bestEnd = end;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineCommas = (line.match(/,/g) || []).length;
    const lineHits = countInciHits(line);
    const isStop = STOP_MARKER_REGEX.test(line);

    if (!isStop && (lineCommas >= 1 || lineHits >= 1 || line.endsWith(','))) {
      if (curStart === -1) {
        curStart = i;
        curText = line;
      } else {
        curText += ' ' + line;
      }
      evaluateWindow(curStart, i, curText);
    } else {
      curStart = -1;
      curText = '';
    }
  }

  if (bestStart !== -1 && bestEnd >= bestStart) {
    const block = lines.slice(bestStart, bestEnd + 1).join(' ');
    const items = filterCleanIngredients(parseIngredientList(block));
    if (items.length >= 2) {
      const restLines = [
        ...lines.slice(0, bestStart),
        ...lines.slice(bestEnd + 1),
      ];
      return {
        ingredientsText: items.join(', '),
        remainingText: restLines.join('\n').trim(),
      };
    }
  }

  return {
    ingredientsText: '',
    remainingText: cleaned,
  };
}

function detectBarcode(text: string): string | null {
  const matches = text.match(/\b(\d{8}|\d{12}|\d{13}|\d{14})\b/g);
  if (!matches) return null;
  // Prefer EAN-13 or UPC-12 barcodes.
  const preferred =
    matches.find((m) => m.length === 13) ??
    matches.find((m) => m.length === 12) ??
    matches[0];
  return preferred ?? null;
}

function detectVolumeMeta(text: string): string | null {
  const m = text.match(
    /\b(\d{1,4}(?:[.,]\d)?\s*(?:ml|mL|ML|fl\.?\s*oz|oz|g|gr|L))\b/
  );
  return m ? m[1].replace(/\s+/g, ' ').trim() : null;
}

function detectBrand(text: string): string | null {
  const plain = ` ${stripDiacritics(text).replace(/[^a-z0-9]+/g, ' ')} `;
  for (const entry of BRAND_LOOKUP) {
    if (plain.includes(` ${entry.plain} `)) {
      return entry.canonical;
    }
  }
  return null;
}

function detectProductName(
  remainingText: string,
  brand: string | null
): string | null {
  const lines = remainingText
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 3 && l.length <= 52);

  const usable = lines.filter((line) => {
    if (/^\d[\d\s\-/.]*$/.test(line)) return false;
    if (/^(\d+\s*(ml|mL|fl\.?\s*oz|g|gr|oz)|e\s*\d+)/i.test(line)) return false;
    if (STOP_MARKER_REGEX.test(line)) return false;
    if (MARKETING_LINE_REGEX.test(line)) return false;
    if (HEADER_REGEX.test(line)) return false;
    if ((line.match(/,/g) || []).length >= 2) return false;
    return /[A-Za-z]/.test(line);
  });

  if (usable.length === 0) return null;

  if (brand) {
    const brandPlain = stripDiacritics(brand).replace(/[^a-z0-9]+/g, ' ').trim();
    const brandIdx = usable.findIndex((l) =>
      stripDiacritics(l).replace(/[^a-z0-9]+/g, ' ').includes(brandPlain)
    );
    if (brandIdx >= 0) {
      const candidates: string[] = [];
      const brandLineRemainder = usable[brandIdx]
        .replace(new RegExp(brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '')
        .replace(/^[\s•\-:]+/, '')
        .trim();
      if (brandLineRemainder.length >= 3) {
        candidates.push(brandLineRemainder);
      }
      for (let i = brandIdx + 1; i < Math.min(usable.length, brandIdx + 4); i++) {
        if (candidates.join(' ').length > 36) break;
        candidates.push(usable[i]);
      }
      if (candidates.length > 0) {
        return candidates.join(' ').replace(/\s+/g, ' ').trim();
      }
    }
  }

  return usable[0] || null;
}

export function parseLabelOcrText(rawText: string): ParsedLabelInfo {
  if (!rawText || !rawText.trim()) {
    return {
      rawOcrText: '',
      extractedIngredientsText: '',
      ingredients: [],
      detectedBrand: null,
      detectedProductName: null,
      detectedBarcode: null,
      detectedVolumeMeta: null,
    };
  }

  const cleaned = cleanOcrText(rawText);
  const detectedBarcode = detectBarcode(cleaned);
  const detectedVolumeMeta = detectVolumeMeta(cleaned);
  const { ingredientsText, remainingText } = extractIngredientsSection(cleaned);
  const ingredients = parseIngredientList(ingredientsText);

  const detectedBrand =
    detectBrand(remainingText) ?? detectBrand(cleaned.slice(0, 260));
  const detectedProductName = detectProductName(remainingText, detectedBrand);

  return {
    rawOcrText: rawText,
    extractedIngredientsText: ingredients.join(', '),
    ingredients,
    detectedBrand,
    detectedProductName,
    detectedBarcode,
    detectedVolumeMeta,
  };
}
