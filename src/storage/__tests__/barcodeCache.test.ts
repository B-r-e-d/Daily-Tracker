import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  computeMacrosForGrams,
  getCachedBarcode,
  lookupBarcode,
  saveCachedBarcode,
} from '../barcodeCache';

describe('barcodeCache & Open Food Facts lookup', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('computes calories and protein accurately for arbitrary gram amounts', () => {
    expect(computeMacrosForGrams({ kcalPer100g: 480, proteinPer100g: 20 }, 40)).toEqual({
      calories: 192,
      protein: 8,
    });
    expect(computeMacrosForGrams({ kcalPer100g: 350, proteinPer100g: 12.5 }, 0)).toEqual({
      calories: 0,
      protein: 0,
    });
  });

  it('returns cached product without calling fetch', async () => {
    saveCachedBarcode({
      barcode: '8901234567890',
      name: 'Protein Bar',
      kcalPer100g: 420,
      proteinPer100g: 30,
      lastGrams: 50,
      updatedAt: '2026-12-30T10:00:00.000Z',
    });

    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await lookupBarcode('8901234567890');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result).not.toBeNull();
    expect(result?.source).toBe('cache');
    expect(result?.product.name).toBe('Protein Bar');
    expect(result?.product.lastGrams).toBe(50);
  });

  it('fetches from Open Food Facts, parses nutriments & serving_quantity, and caches locally', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: 1,
        product: {
          product_name: 'Greek Yogurt Cup',
          serving_quantity: 150,
          nutriments: {
            'energy-kcal_100g': 90,
            proteins_100g: 10,
          },
        },
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await lookupBarcode('1234567890123');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://world.openfoodfacts.org/api/v2/product/1234567890123.json'
    );
    expect(result).not.toBeNull();
    expect(result?.source).toBe('network');
    expect(result?.product.name).toBe('Greek Yogurt Cup');
    expect(result?.product.kcalPer100g).toBe(90);
    expect(result?.product.proteinPer100g).toBe(10);
    expect(result?.product.lastGrams).toBe(150);

    // Verify saved to localStorage
    const cached = getCachedBarcode('1234567890123');
    expect(cached?.name).toBe('Greek Yogurt Cup');
  });

  it('defaults serving_quantity to 100g when missing and returns null when product not found', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          status: 1,
          product: {
            product_name: 'Rolled Oats',
            nutriments: {
              'energy-kcal_100g': 380,
              proteins_100g: 13,
            },
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: 0 }),
      });

    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const found = await lookupBarcode('9991112223334');
    expect(found?.product.lastGrams).toBe(100);

    const missing = await lookupBarcode('0000000000000');
    expect(missing).toBeNull();
  });
});
