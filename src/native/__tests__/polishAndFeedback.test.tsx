import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { SegmentedButton } from '../../components/m3/SegmentedButton';
import {
  loadFeedbackPrefs,
  resetFeedbackCacheForTests,
  saveFeedbackPrefs,
  triggerDelete,
  triggerGoalHit,
  triggerSliderTick,
  triggerSuccess,
  triggerTap,
  triggerToggle,
} from '../feedback';

describe('Native Polish: SegmentedButton & Feedback', () => {
  beforeEach(() => {
    localStorage.clear();
    resetFeedbackCacheForTests();
  });

  it('SegmentedButton clips pill cleanly and omits border-right on the rightmost option', () => {
    render(
      <SegmentedButton<'all' | 'calories' | 'protein' | 'steps'>
        ariaLabel="Stats metric"
        value="all"
        onChange={vi.fn()}
        options={[
          { value: 'all', label: 'All' },
          { value: 'calories', label: 'Calories' },
          { value: 'protein', label: 'Protein' },
          { value: 'steps', label: 'Steps' },
        ]}
      />
    );

    const group = screen.getByRole('radiogroup', { name: 'Stats metric' });
    expect(group.style.overflow).toBe('hidden');
    expect(group.style.borderRadius).toBe('9999px');

    const buttons = screen.getAllByRole('radio');
    expect(buttons).toHaveLength(4);
    expect(buttons[0].style.borderRight).toContain('1px solid');
    expect(buttons[1].style.borderRight).toContain('1px solid');
    expect(buttons[2].style.borderRight).toContain('1px solid');
    // Rightmost button must never have a stray right border
    expect(buttons[3].style.borderRight).toBe('');
    expect(buttons[3].style.whiteSpace).toBe('nowrap');
  });

  it('defaults haptics ON and sounds OFF, persists preferences, and never throws in browsers', () => {
    const defaults = loadFeedbackPrefs();
    expect(defaults).toEqual({ hapticsEnabled: true, soundsEnabled: false });

    saveFeedbackPrefs({ hapticsEnabled: false, soundsEnabled: true });
    resetFeedbackCacheForTests();
    expect(loadFeedbackPrefs()).toEqual({ hapticsEnabled: false, soundsEnabled: true });

    expect(() => {
      triggerTap();
      triggerToggle();
      triggerSliderTick();
      triggerSuccess();
      triggerGoalHit();
      triggerDelete();
    }).not.toThrow();
  });

  it('SegmentedButton invokes onChange when clicking a new segment', () => {
    const onChange = vi.fn();
    render(
      <SegmentedButton<'cut' | 'bulk'>
        ariaLabel="Goal mode"
        value="cut"
        onChange={onChange}
        options={[
          { value: 'cut', label: 'Cut' },
          { value: 'bulk', label: 'Bulk' },
        ]}
      />
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Bulk' }));
    expect(onChange).toHaveBeenCalledWith('bulk');
  });
});
