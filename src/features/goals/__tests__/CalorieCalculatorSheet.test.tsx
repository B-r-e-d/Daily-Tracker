import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CalorieCalculatorSheet } from '../CalorieCalculatorSheet';
import { calculateTargets, ftInToCm, lbToKg } from '../../../domain/calculator';

describe('CalorieCalculatorSheet', () => {
  it('computes metric targets and calls onApply when clicking "Use these numbers"', () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    render(
      <CalorieCalculatorSheet
        open={true}
        initialMode="cut"
        onClose={onClose}
        onApply={onApply}
      />
    );

    // Fill height (cm), weight (kg), age
    fireEvent.change(screen.getByLabelText(/Height \(cm\)/i), { target: { value: '180' } });
    fireEvent.change(screen.getByLabelText(/Weight \(kg\)/i), { target: { value: '80' } });
    fireEvent.change(screen.getByLabelText(/Age/i), { target: { value: '30' } });

    // Select Male, Moderate activity, Standard pace (already defaults or explicitly click)
    fireEvent.click(screen.getByRole('radio', { name: 'Male' }));
    fireEvent.change(screen.getByLabelText(/Activity level/i), { target: { value: 'moderate' } });
    fireEvent.click(screen.getByRole('radio', { name: /Standard/i }));

    const expected = calculateTargets({
      weightKg: 80,
      heightCm: 180,
      age: 30,
      sex: 'male',
      activity: 'moderate',
      mode: 'cut',
      pace: 'standard',
    });

    // Live preview displays maintenance & target calories
    expect(screen.getByText(new RegExp(expected.maintenanceCalories.toLocaleString()))).toBeInTheDocument();
    expect(screen.getByText(new RegExp(expected.targetCalories.toLocaleString()))).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Use these numbers/i }));

    expect(onApply).toHaveBeenCalledWith(expected.targetCalories, expected.suggestedProtein, 'cut');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('supports switching to Imperial units and Bulk mode', () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    render(
      <CalorieCalculatorSheet
        open={true}
        initialMode="bulk"
        onClose={onClose}
        onApply={onApply}
      />
    );

    fireEvent.click(screen.getByRole('radio', { name: /Imperial/i }));

    fireEvent.change(screen.getByLabelText(/Feet/i), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText(/Inches/i), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText(/Weight \(lb\)/i), { target: { value: '180' } });
    fireEvent.change(screen.getByLabelText(/Age/i), { target: { value: '28' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Female' }));
    fireEvent.change(screen.getByLabelText(/Activity level/i), { target: { value: 'light' } });
    fireEvent.click(screen.getByRole('radio', { name: /Gentle/i }));

    const expected = calculateTargets({
      weightKg: lbToKg(180),
      heightCm: ftInToCm(5, 10),
      age: 28,
      sex: 'female',
      activity: 'light',
      mode: 'bulk',
      pace: 'gentle',
    });

    fireEvent.click(screen.getByRole('button', { name: /Use these numbers/i }));

    expect(onApply).toHaveBeenCalledWith(expected.targetCalories, expected.suggestedProtein, 'bulk');
  });
});
