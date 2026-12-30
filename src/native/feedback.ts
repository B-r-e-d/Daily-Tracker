import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export interface FeedbackPreferences {
  hapticsEnabled: boolean;
  soundsEnabled: boolean;
}

export const FEEDBACK_STORAGE_KEY = 'daily-tracker-feedback-v1';

const DEFAULT_PREFS: FeedbackPreferences = {
  hapticsEnabled: true,
  soundsEnabled: false,
};

const SLIDER_TICK_THROTTLE_MS = 35;

let cachedPrefs: FeedbackPreferences | null = null;
let sharedAudioCtx: AudioContext | null = null;
let lastSliderTickAt = 0;

export function loadFeedbackPrefs(): FeedbackPreferences {
  if (cachedPrefs) return cachedPrefs;
  try {
    const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (!raw) {
      cachedPrefs = { ...DEFAULT_PREFS };
      return cachedPrefs;
    }
    const parsed = JSON.parse(raw) as Partial<FeedbackPreferences>;
    cachedPrefs = {
      hapticsEnabled:
        typeof parsed.hapticsEnabled === 'boolean'
          ? parsed.hapticsEnabled
          : DEFAULT_PREFS.hapticsEnabled,
      soundsEnabled:
        typeof parsed.soundsEnabled === 'boolean'
          ? parsed.soundsEnabled
          : DEFAULT_PREFS.soundsEnabled,
    };
    return cachedPrefs;
  } catch {
    cachedPrefs = { ...DEFAULT_PREFS };
    return cachedPrefs;
  }
}

export function saveFeedbackPrefs(next: FeedbackPreferences): void {
  cachedPrefs = {
    hapticsEnabled: Boolean(next.hapticsEnabled),
    soundsEnabled: Boolean(next.soundsEnabled),
  };
  try {
    localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(cachedPrefs));
  } catch {
    // ignore storage quota errors
  }
}

export function resetFeedbackCacheForTests(): void {
  cachedPrefs = null;
  lastSliderTickAt = 0;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new Ctor();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playTone(
  startHz: number,
  endHz: number,
  durationSec: number,
  peakGain = 0.045,
  delaySec = 0
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, now);
    if (endHz !== startHz) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endHz), now + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + Math.min(0.012, durationSec * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.01);
  } catch {
    // ignore Web Audio errors
  }
}

function vibrateWeb(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore unsupported vibration errors
    }
  }
}

function runHaptic(kind: 'selection' | 'light' | 'medium' | 'success' | 'warning'): void {
  const prefs = loadFeedbackPrefs();
  if (!prefs.hapticsEnabled) return;

  if (Capacitor.isNativePlatform()) {
    try {
      if (kind === 'selection') {
        // Explicit short vibration feels crisp on Android / Samsung One UI where selectionChanged() is often silent
        void Promise.resolve(Haptics.vibrate({ duration: 10 })).catch(() =>
          Haptics.impact({ style: ImpactStyle.Light }).catch(() => {})
        );
      } else if (kind === 'light') {
        void Promise.resolve(Haptics.impact({ style: ImpactStyle.Medium })).catch(() =>
          Haptics.vibrate({ duration: 14 }).catch(() => {})
        );
      } else if (kind === 'medium') {
        void Promise.resolve(Haptics.impact({ style: ImpactStyle.Heavy })).catch(() =>
          Haptics.vibrate({ duration: 18 }).catch(() => {})
        );
      } else if (kind === 'success') {
        void Promise.resolve(Haptics.notification({ type: NotificationType.Success })).catch(() =>
          Haptics.vibrate({ duration: 22 }).catch(() => {})
        );
      } else {
        void Promise.resolve(Haptics.notification({ type: NotificationType.Warning })).catch(() =>
          Haptics.vibrate({ duration: 24 }).catch(() => {})
        );
      }
      return;
    } catch {
      // fallback to web vibrate below
    }
  }

  if (kind === 'selection') vibrateWeb(10);
  else if (kind === 'light') vibrateWeb(14);
  else if (kind === 'medium') vibrateWeb(18);
  else if (kind === 'success') vibrateWeb([14, 35, 20]);
  else vibrateWeb([20, 25, 16]);
}

export function triggerTap(): void {
  runHaptic('light');
  if (loadFeedbackPrefs().soundsEnabled) {
    playTone(540, 480, 0.022, 0.032);
  }
}

export function triggerToggle(): void {
  runHaptic('selection');
  if (loadFeedbackPrefs().soundsEnabled) {
    playTone(620, 700, 0.02, 0.032);
  }
}

export function triggerSliderStart(): void {
  lastSliderTickAt = Date.now();
  runHaptic('selection');
}

export function triggerSliderTick(): void {
  const now = Date.now();
  if (now - lastSliderTickAt < SLIDER_TICK_THROTTLE_MS) return;
  lastSliderTickAt = now;
  runHaptic('selection');
  if (loadFeedbackPrefs().soundsEnabled) {
    playTone(720, 720, 0.012, 0.018);
  }
}

export function triggerSliderEnd(): void {
  runHaptic('light');
}

export function triggerSuccess(): void {
  runHaptic('success');
  if (loadFeedbackPrefs().soundsEnabled) {
    playTone(440, 660, 0.085, 0.045);
  }
}

export function triggerGoalHit(): void {
  runHaptic('success');
  if (loadFeedbackPrefs().soundsEnabled) {
    playTone(523.25, 523.25, 0.09, 0.04, 0);
    playTone(659.25, 659.25, 0.09, 0.04, 0.075);
    playTone(783.99, 783.99, 0.14, 0.045, 0.15);
  }
}

export function triggerDelete(): void {
  runHaptic('warning');
  if (loadFeedbackPrefs().soundsEnabled) {
    playTone(320, 210, 0.055, 0.038);
  }
}
