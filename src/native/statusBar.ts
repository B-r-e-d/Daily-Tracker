import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';

/**
 * Syncs Android/iOS native status bar background color and icon contrast
 * with the active Light / Dark / AMOLED theme, and ensures the status bar
 * does not overlap the WebView content.
 */
export async function syncNativeStatusBar(
  surfaceHex: string,
  isDark: boolean
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    if (/^#[0-9a-f]{6}$/i.test(surfaceHex)) {
      await StatusBar.setBackgroundColor({ color: surfaceHex });
    }
    // Style.Dark = light icons for dark backgrounds; Style.Light = dark icons for light backgrounds
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
  } catch {
    // Gracefully ignore on platforms or environments where StatusBar plugin is unavailable
  }
}
