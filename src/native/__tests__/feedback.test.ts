import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  resetFeedbackCacheForTests,
  saveFeedbackPrefs,
  triggerSliderTick,
  triggerTap,
  triggerToggle,
} from '../feedback';

describe('feedback haptics preferences and throttling', () => {
  const vibrateSpy = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    resetFeedbackCacheForTests();
    vibrateSpy.mockReset();
    Object.defineProperty(navigator, 'vibrate', {
      value: vibrateSpy,
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('suppresses all haptic calls when hapticsEnabled is false', () => {
    saveFeedbackPrefs({ hapticsEnabled: false, soundsEnabled: false });

    triggerTap();
    triggerToggle();
    triggerSliderTick();

    expect(vibrateSpy).not.toHaveBeenCalled();
  });

  it('fires web vibrate fallback when hapticsEnabled is true and throttles rapid slider ticks', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-01T12:00:00.000Z'));
    saveFeedbackPrefs({ hapticsEnabled: true, soundsEnabled: false });

    triggerSliderTick();
    triggerSliderTick(); // within 35ms throttle window -> suppressed
    expect(vibrateSpy).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(40);
    triggerSliderTick(); // outside 35ms throttle window -> fires
    expect(vibrateSpy).toHaveBeenCalledTimes(2);
  });
});
