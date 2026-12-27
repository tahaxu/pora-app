import type {
  IngredientRecord,
  RoutineSlot,
  RoutineState,
  ShelfProduct,
  SkinProfile,
} from '../types/inci';
import { classifyProductActives, detectProductConflicts } from './conflictEngine';

const CATEGORY_ORDER: Record<string, number> = {
  Cleanser: 10,
  Toner: 20,
  Exfoliant: 30,
  Serum: 40,
  'Eye Care': 50,
  Skincare: 55,
  Moisturizer: 60,
  Oil: 70,
  Sunscreen: 80,
  Mask: 90,
};

function categoryPriority(category: string): number {
  return CATEGORY_ORDER[category] ?? 55;
}

function sortSlotIds(ids: string[], byId: Map<string, ShelfProduct>): string[] {
  return [...ids].sort((idA, idB) => {
    const a = byId.get(idA);
    const b = byId.get(idB);
    return (
      categoryPriority(a?.category ?? 'Skincare') -
      categoryPriority(b?.category ?? 'Skincare')
    );
  });
}

function canPlaceWithoutConflict(
  slotIds: string[],
  candidate: ShelfProduct,
  byId: Map<string, ShelfProduct>,
  extraRecords?: Record<string, IngredientRecord>
): boolean {
  if (slotIds.includes(candidate.id)) return false;
  const existing = slotIds
    .map((id) => byId.get(id))
    .filter((item): item is ShelfProduct => Boolean(item));
  const conflicts = detectProductConflicts([...existing, candidate], extraRecords);
  return conflicts.length === 0;
}

function tryAdd(
  routine: RoutineState,
  slot: RoutineSlot,
  product: ShelfProduct,
  byId: Map<string, ShelfProduct>,
  extraRecords?: Record<string, IngredientRecord>
): boolean {
  if (canPlaceWithoutConflict(routine[slot], product, byId, extraRecords)) {
    routine[slot].push(product.id);
    return true;
  }
  return false;
}

/**
 * Generates a conflict-free local fallback skincare routine grouped by
 * Morning / Noon / Evening using ingredient active rules and category layering.
 */
export function buildLocalSafeRoutine(
  shelf: ShelfProduct[],
  profile: SkinProfile,
  extraRecords?: Record<string, IngredientRecord>
): RoutineState {
  const routine: RoutineState = { morning: [], noon: [], evening: [] };
  const byId = new Map<string, ShelfProduct>();
  const validProducts = shelf.filter((item) => Boolean(item && item.id));
  for (const item of validProducts) {
    byId.set(item.id, item);
  }

  const meta = validProducts.map((product) => {
    const actives = classifyProductActives(product, extraRecords);
    const families = new Set(actives.map((a) => a.family));
    return { product, families };
  });

  // Pass 1: Place strong actives and time-specific essentials first.
  for (const { product, families } of meta) {
    if (product.category === 'Sunscreen') {
      tryAdd(routine, 'morning', product, byId, extraRecords);
      tryAdd(routine, 'noon', product, byId, extraRecords);
      continue;
    }

    if (families.has('retinoid')) {
      tryAdd(routine, 'evening', product, byId, extraRecords);
      continue;
    }

    if (families.has('vitamin_c')) {
      const placedMorning = tryAdd(routine, 'morning', product, byId, extraRecords);
      if (!placedMorning) {
        tryAdd(routine, 'noon', product, byId, extraRecords);
      }
      continue;
    }

    if (families.has('benzoyl_peroxide')) {
      const placedMorning = tryAdd(routine, 'morning', product, byId, extraRecords);
      if (!placedMorning) {
        tryAdd(routine, 'evening', product, byId, extraRecords);
      }
      continue;
    }

    if (
      families.has('aha') ||
      families.has('bha') ||
      product.category === 'Exfoliant'
    ) {
      const placedEvening = tryAdd(routine, 'evening', product, byId, extraRecords);
      if (!placedEvening) {
        tryAdd(routine, 'morning', product, byId, extraRecords);
      }
      continue;
    }

    if (families.has('copper_peptide')) {
      const placedEvening = tryAdd(routine, 'evening', product, byId, extraRecords);
      if (!placedEvening) {
        tryAdd(routine, 'morning', product, byId, extraRecords);
      }
      continue;
    }
  }

  // Pass 2: Place gentle/supportive products and masks.
  for (const { product, families } of meta) {
    const alreadyPlaced =
      routine.morning.includes(product.id) ||
      routine.noon.includes(product.id) ||
      routine.evening.includes(product.id);
    if (alreadyPlaced) continue;

    if (product.category === 'Mask') {
      tryAdd(routine, 'evening', product, byId, extraRecords);
      continue;
    }

    if (product.category === 'Oil') {
      tryAdd(routine, 'evening', product, byId, extraRecords);
      if (profile.skinType === 'dry') {
        tryAdd(routine, 'morning', product, byId, extraRecords);
      }
      continue;
    }

    tryAdd(routine, 'morning', product, byId, extraRecords);
    tryAdd(routine, 'evening', product, byId, extraRecords);

    if (
      families.size === 0 &&
      (profile.skinType === 'dry' || profile.concerns.includes('sensitivity')) &&
      (product.category === 'Toner' || product.category === 'Moisturizer')
    ) {
      tryAdd(routine, 'noon', product, byId, extraRecords);
    }
  }

  return {
    morning: sortSlotIds(routine.morning, byId),
    noon: sortSlotIds(routine.noon, byId),
    evening: sortSlotIds(routine.evening, byId),
  };
}

/**
 * Post-validates an AI-generated routine so invalid IDs, duplicates, unsafe
 * slot placements (e.g. sunscreen at night, retinoid in morning), and
 * same-slot active conflicts are removed or relocated safely.
 */
export function enforceConflictFreeRoutine(
  candidate: RoutineState,
  shelf: ShelfProduct[],
  extraRecords?: Record<string, IngredientRecord>
): RoutineState {
  const byId = new Map<string, ShelfProduct>();
  const familiesById = new Map<string, Set<string>>();

  for (const item of shelf) {
    if (!item?.id) continue;
    byId.set(item.id, item);
    familiesById.set(
      item.id,
      new Set(classifyProductActives(item, extraRecords).map((a) => a.family))
    );
  }

  const clean: RoutineState = { morning: [], noon: [], evening: [] };
  const dropped: ShelfProduct[] = [];
  const slots: RoutineSlot[] = ['morning', 'noon', 'evening'];

  for (const slot of slots) {
    const seen = new Set<string>();
    for (const id of candidate[slot] ?? []) {
      if (seen.has(id)) continue;
      seen.add(id);
      const product = byId.get(id);
      if (!product) continue;
      const families = familiesById.get(id) ?? new Set<string>();

      // Enforce hard timing rules
      if (product.category === 'Sunscreen' && slot === 'evening') {
        dropped.push(product);
        continue;
      }
      if (families.has('retinoid') && slot !== 'evening') {
        dropped.push(product);
        continue;
      }

      if (!tryAdd(clean, slot, product, byId, extraRecords)) {
        dropped.push(product);
      }
    }
  }

  // Try to relocate any dropped products to a safe conflict-free slot.
  for (const product of dropped) {
    const families = familiesById.get(product.id) ?? new Set<string>();
    const allowedSlots: RoutineSlot[] =
      product.category === 'Sunscreen'
        ? ['morning', 'noon']
        : families.has('retinoid')
          ? ['evening']
          : families.has('vitamin_c')
            ? ['morning', 'noon', 'evening']
            : ['evening', 'morning', 'noon'];

    const alreadyPlaced = allowedSlots.some((s) => clean[s].includes(product.id));
    if (alreadyPlaced) continue;

    for (const slot of allowedSlots) {
      if (tryAdd(clean, slot, product, byId, extraRecords)) {
        break;
      }
    }
  }

  return {
    morning: sortSlotIds(clean.morning, byId),
    noon: sortSlotIds(clean.noon, byId),
    evening: sortSlotIds(clean.evening, byId),
  };
}
