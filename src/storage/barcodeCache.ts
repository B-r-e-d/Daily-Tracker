export interface CachedBarcodeProduct {
  barcode: string;
  name: string;
  kcalPer100g: number;
  proteinPer100g: number;
  lastGrams: number;
  updatedAt: string;
}

const BARCODE_CACHE_KEY = 'daily-tracker-barcode-cache-v1';

function readCacheMap(): Record<string, CachedBarcodeProduct> {
  try {
    const raw = localStorage.getItem(BARCODE_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, CachedBarcodeProduct>;
  } catch {
    return {};
  }
}

function writeCacheMap(map: Record<string, CachedBarcodeProduct>): void {
  try {
    localStorage.setItem(BARCODE_CACHE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function getCachedBarcode(barcode: string): CachedBarcodeProduct | null {
  const clean = barcode.trim();
  if (!clean) return null;
  const map = readCacheMap();
  return map[clean] ?? null;
}

export function saveCachedBarcode(product: CachedBarcodeProduct): void {
  const clean = product.barcode.trim();
  if (!clean) return;
  const map = readCacheMap();
  map[clean] = {
    ...product,
    barcode: clean,
    updatedAt: product.updatedAt || new Date().toISOString(),
  };
  writeCacheMap(map);
}

export function computeMacrosForGrams(
  product: Pick<CachedBarcodeProduct, 'kcalPer100g' | 'proteinPer100g'>,
  grams: number
): { calories: number; protein: number } {
  const safeGrams = Number.isFinite(grams) && grams > 0 ? grams : 0;
  return {
    calories: Math.round((product.kcalPer100g * safeGrams) / 100),
    protein: Math.round((product.proteinPer100g * safeGrams) / 100),
  };
}

function parseFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim().length > 0) {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

interface OpenFoodFactsResponse {
  status?: number;
  product?: {
    product_name?: string;
    product_name_en?: string;
    generic_name?: string;
    brands?: string;
    serving_quantity?: number | string;
    nutriments?: Record<string, unknown>;
  };
}

export async function lookupBarcode(
  barcode: string
): Promise<{ product: CachedBarcodeProduct; source: 'cache' | 'network' } | null> {
  const clean = barcode.trim();
  if (!clean) return null;

  const cached = getCachedBarcode(clean);
  if (cached) {
    return { product: cached, source: 'cache' };
  }

  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(clean)}.json`;
  const response = await fetch(url);
  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as OpenFoodFactsResponse;
  if (data.status !== 1 || !data.product) {
    return null;
  }

  const p = data.product;
  const nutriments = p.nutriments ?? {};

  const kcal =
    parseFiniteNumber(nutriments['energy-kcal_100g']) ??
    parseFiniteNumber(nutriments['energy-kcal_value']) ??
    (parseFiniteNumber(nutriments['energy_100g']) !== null
      ? Math.round((parseFiniteNumber(nutriments['energy_100g']) as number) / 4.184)
      : 0);

  const protein =
    parseFiniteNumber(nutriments['proteins_100g']) ??
    parseFiniteNumber(nutriments['proteins_value']) ??
    0;

  const parsedServing = parseFiniteNumber(p.serving_quantity);
  const lastGrams = parsedServing && parsedServing > 0 ? Math.round(parsedServing) : 100;

  const name =
    (p.product_name && p.product_name.trim()) ||
    (p.product_name_en && p.product_name_en.trim()) ||
    (p.generic_name && p.generic_name.trim()) ||
    (p.brands && p.brands.trim()) ||
    `Product ${clean}`;

  const item: CachedBarcodeProduct = {
    barcode: clean,
    name,
    kcalPer100g: Math.max(0, kcal),
    proteinPer100g: Math.max(0, protein),
    lastGrams,
    updatedAt: new Date().toISOString(),
  };

  saveCachedBarcode(item);
  return { product: item, source: 'network' };
}
