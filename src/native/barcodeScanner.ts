import { Capacitor } from '@capacitor/core';

export interface BarcodeScanResult {
  barcode: string | null;
  reason?: 'unavailable' | 'denied' | 'cancelled';
}

export async function scanBarcodeNative(): Promise<BarcodeScanResult> {
  if (!Capacitor.isNativePlatform()) {
    return { barcode: null, reason: 'unavailable' };
  }

  try {
    const { BarcodeScanner, BarcodeFormat } = await import('@capacitor-mlkit/barcode-scanning');

    const support = await BarcodeScanner.isSupported();
    if (!support?.supported) {
      return { barcode: null, reason: 'unavailable' };
    }

    let perm = await BarcodeScanner.checkPermissions();
    if (perm.camera !== 'granted' && perm.camera !== 'limited') {
      perm = await BarcodeScanner.requestPermissions();
    }
    if (perm.camera !== 'granted' && perm.camera !== 'limited') {
      return { barcode: null, reason: 'denied' };
    }

    const result = await BarcodeScanner.scan({
      formats: [
        BarcodeFormat.Ean13,
        BarcodeFormat.Ean8,
        BarcodeFormat.UpcA,
        BarcodeFormat.UpcE,
        BarcodeFormat.Code128,
      ],
    });

    const first = result?.barcodes?.[0]?.rawValue?.trim() ?? '';
    if (!first) {
      return { barcode: null, reason: 'cancelled' };
    }
    return { barcode: first };
  } catch (err) {
    const message = err instanceof Error ? err.message.toLowerCase() : '';
    if (message.includes('cancel')) {
      return { barcode: null, reason: 'cancelled' };
    }
    if (message.includes('permission') || message.includes('denied')) {
      return { barcode: null, reason: 'denied' };
    }
    return { barcode: null, reason: 'unavailable' };
  }
}
