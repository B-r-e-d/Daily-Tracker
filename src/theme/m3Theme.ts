import {
  argbFromHex,
  hexFromArgb,
  Hct,
  MaterialDynamicColors,
  SchemeTonalSpot,
  sourceColorFromImage,
} from '@material/material-color-utilities';
import { syncNativeStatusBar } from '../native/statusBar';

export type ThemeMode = 'system' | 'light' | 'dark' | 'amoled';

export interface ThemePreferences {
  mode: ThemeMode;
  seedHex: string;
  useWallpaperColor?: boolean;
}

export const DEFAULT_SEED_HEX = '#6750A4';
export const THEME_STORAGE_KEY = 'daily-tracker-theme-v1';

export const PRESET_SEEDS: Array<{ name: string; hex: string }> = [
  { name: 'M3 Violet', hex: '#6750A4' },
  { name: 'Sage Leaf', hex: '#386A20' },
  { name: 'Ocean Slate', hex: '#0061A4' },
  { name: 'Terracotta', hex: '#9C4234' },
  { name: 'Amber Gold', hex: '#825500' },
  { name: 'Teal Mint', hex: '#006A6A' },
];

export function resolveDarkMode(mode: ThemeMode): boolean {
  if (mode === 'light') return false;
  if (mode === 'dark' || mode === 'amoled') return true;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return false;
}

export function generateM3Tokens(
  seedHex: string,
  resolvedDark: boolean,
  isAmoled: boolean
): Record<string, string> {
  const normalizedHex = /^#[0-9a-f]{6}$/i.test(seedHex) ? seedHex : DEFAULT_SEED_HEX;
  const hct = Hct.fromInt(argbFromHex(normalizedHex));
  const scheme = new SchemeTonalSpot(hct, resolvedDark, 0.0);

  const color = (dc: { getArgb: (s: SchemeTonalSpot) => number }) => hexFromArgb(dc.getArgb(scheme));

  const tokens: Record<string, string> = {
    '--md-sys-color-primary': color(MaterialDynamicColors.primary),
    '--md-sys-color-on-primary': color(MaterialDynamicColors.onPrimary),
    '--md-sys-color-primary-container': color(MaterialDynamicColors.primaryContainer),
    '--md-sys-color-on-primary-container': color(MaterialDynamicColors.onPrimaryContainer),
    '--md-sys-color-secondary': color(MaterialDynamicColors.secondary),
    '--md-sys-color-on-secondary': color(MaterialDynamicColors.onSecondary),
    '--md-sys-color-secondary-container': color(MaterialDynamicColors.secondaryContainer),
    '--md-sys-color-on-secondary-container': color(MaterialDynamicColors.onSecondaryContainer),
    '--md-sys-color-tertiary': color(MaterialDynamicColors.tertiary),
    '--md-sys-color-on-tertiary': color(MaterialDynamicColors.onTertiary),
    '--md-sys-color-tertiary-container': color(MaterialDynamicColors.tertiaryContainer),
    '--md-sys-color-on-tertiary-container': color(MaterialDynamicColors.onTertiaryContainer),
    '--md-sys-color-error': color(MaterialDynamicColors.error),
    '--md-sys-color-on-error': color(MaterialDynamicColors.onError),
    '--md-sys-color-error-container': color(MaterialDynamicColors.errorContainer),
    '--md-sys-color-on-error-container': color(MaterialDynamicColors.onErrorContainer),
    '--md-sys-color-background': color(MaterialDynamicColors.background),
    '--md-sys-color-on-background': color(MaterialDynamicColors.onBackground),
    '--md-sys-color-surface': color(MaterialDynamicColors.surface),
    '--md-sys-color-on-surface': color(MaterialDynamicColors.onSurface),
    '--md-sys-color-surface-variant': color(MaterialDynamicColors.surfaceVariant),
    '--md-sys-color-on-surface-variant': color(MaterialDynamicColors.onSurfaceVariant),
    '--md-sys-color-outline': color(MaterialDynamicColors.outline),
    '--md-sys-color-outline-variant': color(MaterialDynamicColors.outlineVariant),
    '--md-sys-color-surface-container-lowest': color(MaterialDynamicColors.surfaceContainerLowest),
    '--md-sys-color-surface-container-low': color(MaterialDynamicColors.surfaceContainerLow),
    '--md-sys-color-surface-container': color(MaterialDynamicColors.surfaceContainer),
    '--md-sys-color-surface-container-high': color(MaterialDynamicColors.surfaceContainerHigh),
    '--md-sys-color-surface-container-highest': color(MaterialDynamicColors.surfaceContainerHighest),
    '--md-sys-color-inverse-surface': color(MaterialDynamicColors.inverseSurface),
    '--md-sys-color-inverse-on-surface': color(MaterialDynamicColors.inverseOnSurface),
    '--md-sys-color-scrim': 'rgba(0, 0, 0, 0.45)',
  };

  if (resolvedDark && isAmoled) {
    tokens['--md-sys-color-surface'] = '#000000';
    tokens['--md-sys-color-background'] = '#000000';
    tokens['--md-sys-color-surface-container-lowest'] = '#000000';
    tokens['--md-sys-color-surface-container-low'] = '#000000';
    tokens['--md-sys-color-surface-container'] = '#000000';
    tokens['--md-sys-color-surface-container-high'] = '#0B0B0D';
    tokens['--md-sys-color-surface-container-highest'] = '#16161A';
    tokens['--md-sys-color-outline-variant'] = '#23252C';
  }

  // Semantic heatmap & grading colors tuned for Light / Dark / AMOLED readability
  if (!resolvedDark) {
    tokens['--semantic-green-soft'] = '#C8E6C9';
    tokens['--semantic-green-mid'] = '#66BB6A';
    tokens['--semantic-green-strong'] = '#2E7D32';
    tokens['--semantic-green-on'] = '#0F3814';
    tokens['--semantic-amber-soft'] = '#FFE082';
    tokens['--semantic-amber-mid'] = '#FFB300';
    tokens['--semantic-amber-strong'] = '#E68A00';
    tokens['--semantic-amber-on'] = '#422900';
    tokens['--semantic-red-soft'] = '#FFCDD2';
    tokens['--semantic-red-mid'] = '#E57373';
    tokens['--semantic-red-strong'] = '#C62828';
    tokens['--semantic-red-on'] = '#4A0E0E';
    tokens['--semantic-empty'] = '#ECE6F0';
  } else if (isAmoled) {
    tokens['--semantic-green-soft'] = '#1B4326';
    tokens['--semantic-green-mid'] = '#2F7A43';
    tokens['--semantic-green-strong'] = '#4CAF68';
    tokens['--semantic-green-on'] = '#D7F5DF';
    tokens['--semantic-amber-soft'] = '#4A3812';
    tokens['--semantic-amber-mid'] = '#9E7318';
    tokens['--semantic-amber-strong'] = '#D9A636';
    tokens['--semantic-amber-on'] = '#FFF0CC';
    tokens['--semantic-red-soft'] = '#4E1D21';
    tokens['--semantic-red-mid'] = '#9B3840';
    tokens['--semantic-red-strong'] = '#D95C66';
    tokens['--semantic-red-on'] = '#FFD9DC';
    tokens['--semantic-empty'] = '#181A20';
  } else {
    tokens['--semantic-green-soft'] = '#214A2B';
    tokens['--semantic-green-mid'] = '#35854B';
    tokens['--semantic-green-strong'] = '#57BD73';
    tokens['--semantic-green-on'] = '#D9F7E1';
    tokens['--semantic-amber-soft'] = '#523F16';
    tokens['--semantic-amber-mid'] = '#AB7D1C';
    tokens['--semantic-amber-strong'] = '#E0AE3E';
    tokens['--semantic-amber-on'] = '#FFF2D1';
    tokens['--semantic-red-soft'] = '#572226';
    tokens['--semantic-red-mid'] = '#A83E46';
    tokens['--semantic-red-strong'] = '#E06770';
    tokens['--semantic-red-on'] = '#FFDBDE';
    tokens['--semantic-empty'] = '#2B2930';
  }

  return tokens;
}

export function applyM3Tokens(tokens: Record<string, string>): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  for (const [key, value] of Object.entries(tokens)) {
    root.style.setProperty(key, value);
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && tokens['--md-sys-color-surface']) {
    meta.setAttribute('content', tokens['--md-sys-color-surface']);
  }
}

export function loadThemePreferences(): ThemePreferences {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return { mode: 'system', seedHex: DEFAULT_SEED_HEX, useWallpaperColor: false };
    const parsed = JSON.parse(raw) as Partial<ThemePreferences>;
    const validModes: ThemeMode[] = ['system', 'light', 'dark', 'amoled'];
    return {
      mode: validModes.includes(parsed.mode as ThemeMode) ? (parsed.mode as ThemeMode) : 'system',
      seedHex: typeof parsed.seedHex === 'string' && /^#[0-9a-f]{6}$/i.test(parsed.seedHex)
        ? parsed.seedHex
        : DEFAULT_SEED_HEX,
      useWallpaperColor: Boolean(parsed.useWallpaperColor),
    };
  } catch {
    return { mode: 'system', seedHex: DEFAULT_SEED_HEX, useWallpaperColor: false };
  }
}

export function saveThemePreferences(prefs: ThemePreferences): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore quota errors
  }
}

export function applyThemePreferences(
  prefs: ThemePreferences,
  dynamicSeedOverride?: string | null
): void {
  const isDark = resolveDarkMode(prefs.mode);
  const isAmoled = prefs.mode === 'amoled';
  const effectiveSeed =
    prefs.useWallpaperColor &&
    typeof dynamicSeedOverride === 'string' &&
    /^#[0-9a-f]{6}$/i.test(dynamicSeedOverride)
      ? dynamicSeedOverride
      : prefs.seedHex;
  const tokens = generateM3Tokens(effectiveSeed, isDark, isAmoled);
  applyM3Tokens(tokens);
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = isAmoled ? 'amoled' : isDark ? 'dark' : 'light';
  }
  void syncNativeStatusBar(tokens['--md-sys-color-surface'], isDark);
}

export async function extractSeedFromImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to load image for color extraction'));
      img.src = url;
    });
    const argb = await sourceColorFromImage(img);
    return hexFromArgb(argb);
  } finally {
    URL.revokeObjectURL(url);
  }
}
