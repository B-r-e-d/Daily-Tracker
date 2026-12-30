import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';

/**
 * Syncs Android/iOS native status bar icon contrast with the active
 * Light / Dark / AMOLED theme while keeping true edge-to-edge overlay enabled
 * so the WebView surface color flows seamlessly behind the status bar.
 */
export async function syncNativeStatusBar(
  _surfaceHex: string,
  isDark: boolean
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    // Style.Dark = light icons for dark/AMOLED backgrounds; Style.Light = dark icons for light backgrounds
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
  } catch {
    // Gracefully ignore on platforms or environments where StatusBar plugin is unavailable
  }
}
