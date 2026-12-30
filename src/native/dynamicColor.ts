interface DynamicColorPluginApi {
  getSeedColor?: () => Promise<{ hex?: string | null; supported?: boolean }>;
}

interface CapacitorWithDynamicColor {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    DynamicColor?: DynamicColorPluginApi;
  };
}

const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;

function getDynamicColorPlugin(): DynamicColorPluginApi | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: CapacitorWithDynamicColor }).Capacitor;
  if (!cap?.isNativePlatform?.() || cap?.getPlatform?.() !== 'android') return null;
  return cap.Plugins?.DynamicColor ?? null;
}

export async function isDynamicColorSupported(): Promise<boolean> {
  const plugin = getDynamicColorPlugin();
  if (!plugin?.getSeedColor) return false;
  try {
    const res = await plugin.getSeedColor();
    return Boolean(res?.supported && typeof res?.hex === 'string' && HEX_PATTERN.test(res.hex));
  } catch {
    return false;
  }
}

export async function getAndroidDynamicSeedColor(): Promise<string | null> {
  const plugin = getDynamicColorPlugin();
  if (!plugin?.getSeedColor) return null;
  try {
    const res = await plugin.getSeedColor();
    if (res?.supported === false) return null;
    if (typeof res?.hex === 'string' && HEX_PATTERN.test(res.hex)) {
      return res.hex.toUpperCase();
    }
    return null;
  } catch {
    return null;
  }
}
