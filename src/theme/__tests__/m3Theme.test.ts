import { describe, it, expect } from 'vitest';
import { generateM3Tokens, applyM3Tokens } from '../m3Theme';

describe('m3Theme', () => {
  it('produces light surface and primary tokens for light mode', () => {
    const tokens = generateM3Tokens('#6750A4', false, false);
    expect(tokens['--md-sys-color-surface']).toMatch(/^#[0-9a-f]{6}$/i);
    expect(tokens['--md-sys-color-primary']).toMatch(/^#[0-9a-f]{6}$/i);
    expect(tokens['--md-sys-color-surface'].toLowerCase()).not.toBe('#000000');
    expect(tokens['--md-sys-color-background'].toLowerCase()).not.toBe('#000000');
  });

  it('produces dark non-black surface for standard dark mode', () => {
    const tokens = generateM3Tokens('#6750A4', true, false);
    expect(tokens['--md-sys-color-surface']).toMatch(/^#[0-9a-f]{6}$/i);
    expect(tokens['--md-sys-color-surface'].toLowerCase()).not.toBe('#000000');
  });

  it('forces true pitch-black surfaces and card containers in AMOLED mode with subtle elevated tiers', () => {
    const tokens = generateM3Tokens('#6750A4', true, true);
    expect(tokens['--md-sys-color-surface'].toLowerCase()).toBe('#000000');
    expect(tokens['--md-sys-color-background'].toLowerCase()).toBe('#000000');
    expect(tokens['--md-sys-color-surface-container-lowest'].toLowerCase()).toBe('#000000');
    expect(tokens['--md-sys-color-surface-container-low'].toLowerCase()).toBe('#000000');
    expect(tokens['--md-sys-color-surface-container'].toLowerCase()).toBe('#000000');
    expect(tokens['--md-sys-color-surface-container-high'].toLowerCase()).toBe('#0b0b0d');
    expect(tokens['--md-sys-color-surface-container-highest'].toLowerCase()).toBe('#16161a');
    expect(tokens['--md-sys-color-outline-variant'].toLowerCase()).toBe('#23252c');
  });

  it('applies generated tokens to documentElement style properties', () => {
    const tokens = generateM3Tokens('#386A20', false, false);
    applyM3Tokens(tokens);
    expect(document.documentElement.style.getPropertyValue('--md-sys-color-primary')).toBe(
      tokens['--md-sys-color-primary']
    );
  });
});
