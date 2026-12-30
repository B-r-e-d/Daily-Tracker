import { describe, expect, it } from 'vitest';
import { getMoodColor, getProgressColor } from '../goals';

describe('10-shade continuous mood & progress color scale', () => {
  it('returns 10 distinct hex background colors for scores 1 through 10', () => {
    const bgs = new Set<string>();
    for (let score = 1; score <= 10; score++) {
      const color = getMoodColor(score);
      expect(color.bg).toMatch(/^#[0-9A-F]{6}$/i);
      expect(color.fg).toMatch(/^#[0-9A-F]{6}$/i);
      expect(color.border).toMatch(/^#[0-9A-F]{6}$/i);
      bgs.add(color.bg.toUpperCase());
    }
    expect(bgs.size).toBe(10);
    expect(getMoodColor(1).bg).toBe('#7F1D1D');
    expect(getMoodColor(5).bg).toBe('#EC8226');
    expect(getMoodColor(10).bg).toBe('#15804B');
  });

  it('clamps out-of-range and non-finite inputs safely', () => {
    expect(getMoodColor(0)).toEqual(getMoodColor(1));
    expect(getMoodColor(-5)).toEqual(getMoodColor(1));
    expect(getMoodColor(11)).toEqual(getMoodColor(10));
    expect(getMoodColor(99)).toEqual(getMoodColor(10));
    expect(getMoodColor(Number.NaN)).toEqual(getMoodColor(5));
  });

  it('maps progress ratios 0..1+ onto the same 10-shade ramp', () => {
    expect(getProgressColor(0).bg).toBe('#7F1D1D');
    expect(getProgressColor(-0.2).bg).toBe('#7F1D1D');
    expect(getProgressColor(Number.NaN).bg).toBe('#7F1D1D');
    expect(['#EC8226', '#EAB32B']).toContain(getProgressColor(0.5).bg);
    expect(getProgressColor(0.95).bg).toBe('#15804B');
    expect(getProgressColor(1.0).bg).toBe('#15804B');
    expect(getProgressColor(1.2).bg).toBe('#15804B');
  });
});
