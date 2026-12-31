import type { MealEntry, MealSlot } from './types';

export type CommonMealSort = 'most_used' | 'recent' | 'high_protein' | 'low_cal';

export interface CommonMealGroup {
  key: string;
  label: string;
  calories: number;
  protein: number;
  count: number;
  lastDate: string;
  slots: MealSlot[];
  pinned: boolean;
}

const PINNED_MEALS_STORAGE_KEY = 'daily-tracker-pinned-meals-v1';

const UNIT_AND_FILLER_WORDS = new Set([
  'a',
  'an',
  'and',
  'big',
  'bowl',
  'bowls',
  'cup',
  'cups',
  'for',
  'full',
  'g',
  'glass',
  'glasses',
  'gm',
  'gms',
  'gram',
  'grams',
  'half',
  'in',
  'katori',
  'kg',
  'l',
  'large',
  'medium',
  'ml',
  'of',
  'on',
  'pc',
  'pcs',
  'piece',
  'pieces',
  'plate',
  'plates',
  'plus',
  'quarter',
  'scoop',
  'scoops',
  'serving',
  'servings',
  'slice',
  'slices',
  'small',
  'tbsp',
  'the',
  'tsp',
  'white',
  'whites',
  'with',
]);

const SYNONYM_MAP: Record<string, string> = {
  // Rice
  chawal: 'rice',
  bhaat: 'rice',
  bhat: 'rice',
  // Lentil / Dal
  dal: 'lentil',
  daal: 'lentil',
  dhal: 'lentil',
  // Flatbread / Roti
  roti: 'flatbread',
  rotis: 'flatbread',
  chapati: 'flatbread',
  chapatis: 'flatbread',
  chappati: 'flatbread',
  chappatis: 'flatbread',
  phulka: 'flatbread',
  phulkas: 'flatbread',
  fulka: 'flatbread',
  // Potato
  aloo: 'potato',
  alu: 'potato',
  aaloo: 'potato',
  potatoes: 'potato',
  // Yogurt / Curd
  dahi: 'yogurt',
  curd: 'yogurt',
  curds: 'yogurt',
  yoghurt: 'yogurt',
  // Paneer
  paneer: 'cottagecheese',
  panner: 'cottagecheese',
  panir: 'cottagecheese',
  // Egg
  anda: 'egg',
  ande: 'egg',
  eggs: 'egg',
  // Milk
  doodh: 'milk',
  dudh: 'milk',
  // Veggie / Sabzi
  sabzi: 'veggie',
  sabji: 'veggie',
  subzi: 'veggie',
  subji: 'veggie',
  bhaji: 'veggie',
  veggies: 'veggie',
  // Biryani
  biriyani: 'biryani',
  briyani: 'biryani',
  // Paratha
  parathas: 'paratha',
  parantha: 'paratha',
  paranthas: 'paratha',
  parotta: 'paratha',
  // Chickpea / Chana / Chole
  chana: 'chickpea',
  channa: 'chickpea',
  chole: 'chickpea',
  chhole: 'chickpea',
  chickpeas: 'chickpea',
  // Kidney bean / Rajma
  rajma: 'kidneybean',
  rajmah: 'kidneybean',
  // Common variants / typos
  pohe: 'poha',
  oatmeal: 'oats',
  chiken: 'chicken',
  chikn: 'chicken',
};

const QUANTITY_TOKEN_RE = /^\d+(?:\.\d+)?(?:g|gm|gms|kg|ml|l|oz|kcal|cal|x)?$/i;

export function canonicalizeMealKey(label: string): string {
  const cleaned = label
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  if (!cleaned) return '';

  const rawTokens = cleaned.split(/\s+/);
  const canonicalTokens: string[] = [];

  for (const token of rawTokens) {
    if (!token) continue;
    if (QUANTITY_TOKEN_RE.test(token)) continue;
    if (UNIT_AND_FILLER_WORDS.has(token)) continue;
    const mapped = SYNONYM_MAP[token] ?? token;
    if (!canonicalTokens.includes(mapped)) {
      canonicalTokens.push(mapped);
    }
  }

  if (canonicalTokens.length === 0) {
    return cleaned;
  }

  canonicalTokens.sort();
  return canonicalTokens.join(' ');
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j];
    }
  }

  return prev[b.length];
}

function levenshteinSimilarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshteinDistance(a, b) / maxLen;
}

export function loadPinnedMealKeys(): Set<string> {
  try {
    const raw = localStorage.getItem(PINNED_MEALS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string' && item.length > 0));
  } catch {
    return new Set();
  }
}

export function togglePinnedMealKey(key: string): Set<string> {
  const next = loadPinnedMealKeys();
  if (next.has(key)) {
    next.delete(key);
  } else {
    next.add(key);
  }
  try {
    localStorage.setItem(PINNED_MEALS_STORAGE_KEY, JSON.stringify(Array.from(next)));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function buildCommonMeals(
  meals: MealEntry[],
  options: {
    activeSlot: MealSlot;
    sort: CommonMealSort;
    pinnedKeys: Set<string>;
    query?: string;
  }
): CommonMealGroup[] {
  const { activeSlot, sort, pinnedKeys, query } = options;

  const activeMeals = meals
    .filter((m) => !m.deletedAt && m.label.trim().length > 0)
    .slice()
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    });

  const groups: CommonMealGroup[] = [];

  for (const meal of activeMeals) {
    const canonKey = canonicalizeMealKey(meal.label);
    if (!canonKey) continue;

    let match: CommonMealGroup | undefined;
    for (const existing of groups) {
      if (existing.key === canonKey || levenshteinSimilarity(existing.key, canonKey) >= 0.84) {
        match = existing;
        break;
      }
    }

    if (match) {
      match.count += 1;
      if (!match.slots.includes(meal.slot)) {
        match.slots.push(meal.slot);
      }
      if (meal.date > match.lastDate) {
        match.lastDate = meal.date;
      }
    } else {
      groups.push({
        key: canonKey,
        label: meal.label.trim(),
        calories: meal.calories,
        protein: meal.protein,
        count: 1,
        lastDate: meal.date,
        slots: [meal.slot],
        pinned: pinnedKeys.has(canonKey),
      });
    }
  }

  let filtered = groups;
  const trimmedQuery = query?.trim().toLowerCase() ?? '';
  if (trimmedQuery.length > 0) {
    const queryCanon = canonicalizeMealKey(trimmedQuery);
    filtered = groups.filter((g) => {
      if (g.label.toLowerCase().includes(trimmedQuery)) return true;
      if (g.key.includes(trimmedQuery)) return true;
      if (queryCanon && g.key.includes(queryCanon)) return true;
      return false;
    });
  }

  filtered.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;

    switch (sort) {
      case 'most_used': {
        const scoreA = a.count * (a.slots.includes(activeSlot) ? 1.35 : 1);
        const scoreB = b.count * (b.slots.includes(activeSlot) ? 1.35 : 1);
        if (scoreB !== scoreA) return scoreB - scoreA;
        if (b.count !== a.count) return b.count - a.count;
        return b.lastDate.localeCompare(a.lastDate);
      }
      case 'recent': {
        if (a.lastDate !== b.lastDate) return b.lastDate.localeCompare(a.lastDate);
        return b.count - a.count;
      }
      case 'high_protein': {
        if (b.protein !== a.protein) return b.protein - a.protein;
        if (b.count !== a.count) return b.count - a.count;
        return b.lastDate.localeCompare(a.lastDate);
      }
      case 'low_cal': {
        if (a.calories !== b.calories) return a.calories - b.calories;
        if (b.protein !== a.protein) return b.protein - a.protein;
        return b.lastDate.localeCompare(a.lastDate);
      }
    }
  });

  return filtered;
}
