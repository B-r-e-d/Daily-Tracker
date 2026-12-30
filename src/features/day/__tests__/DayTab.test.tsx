import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IndexedDbAdapter } from '../../../storage/IndexedDbAdapter';
import { StorageProvider } from '../../../storage/StorageContext';
import { DayTab } from '../DayTab';

describe('DayTab', () => {
  it('persists 1-10 rating and notes via StorageAdapter and displays read-only food recap', async () => {
    const user = userEvent.setup();
    const adapter = new IndexedDbAdapter(`daytab-test-${Date.now()}`);
    await adapter.saveMeal({
      id: 'm1',
      date: '2026-12-30',
      slot: 'lunch',
      label: 'Steak & Rice',
      calories: 820,
      protein: 62,
      createdAt: '2026-12-30T12:00:00.000Z',
      updatedAt: '2026-12-30T12:00:00.000Z',
    });

    render(
      <StorageProvider adapter={adapter}>
        <DayTab date="2026-12-30" onDateChange={() => {}} />
      </StorageProvider>
    );

    // Recap chip shows day's logged totals
    expect(await screen.findByText(/820 kcal/i)).toBeInTheDocument();
    expect(screen.getByText(/62g protein/i)).toBeInTheDocument();

    // Tap rating 9
    await user.click(screen.getByRole('button', { name: /rate day 9/i }));

    // Type note
    const textarea = screen.getByPlaceholderText(/how did today go/i);
    await user.type(textarea, 'High energy, great gym session');

    await waitFor(
      async () => {
        const saved = await adapter.getDayRating('2026-12-30');
        expect(saved?.score).toBe(9);
        expect(saved?.note).toBe('High energy, great gym session');
      },
      { timeout: 2000 }
    );
  });

  it('persists optional morning weigh-in with score undefined when no mood rating is selected', async () => {
    const adapter = new IndexedDbAdapter(`daytab-weight-${Date.now()}`);

    render(
      <StorageProvider adapter={adapter}>
        <DayTab date="2026-12-29" onDateChange={() => {}} />
      </StorageProvider>
    );

    const weightInput = await screen.findByLabelText(/Morning weigh-in/i);
    fireEvent.change(weightInput, { target: { value: '74.5' } });

    await waitFor(
      async () => {
        const saved = await adapter.getDayRating('2026-12-29');
        expect(saved?.weightKg).toBeCloseTo(74.5, 1);
        expect(saved?.score).toBeUndefined();
      },
      { timeout: 2000 }
    );
  });
});
