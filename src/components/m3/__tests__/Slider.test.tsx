import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Slider } from '../Slider';

describe('M3 Slider', () => {
  it('auto-expands max when user taps value badge and types a value above initial max', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <Slider
        label="Calories"
        value={500}
        min={0}
        max={1500}
        step={10}
        unit="kcal"
        onChange={onChange}
      />
    );

    const badge = screen.getByRole('button', { name: /edit calories/i });
    await user.click(badge);

    const input = screen.getByRole('spinbutton', { name: /calories value/i });
    await user.clear(input);
    await user.type(input, '2100{Enter}');

    expect(onChange).toHaveBeenCalledWith(2100);
    const range = screen.getByRole('slider', { name: /calories/i });
    expect(Number(range.getAttribute('max'))).toBeGreaterThanOrEqual(2100);
  });
});
