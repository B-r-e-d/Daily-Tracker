import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { HistorySearch } from '../HistorySearch';
import type { DayRating, MealEntry } from '../../../domain/types';

describe('HistorySearch', () => {
  const meals: MealEntry[] = [
    {
      id: 'm1',
      date: '2026-12-10',
      slot: 'lunch',
      label: 'Chicken Biryani',
      calories: 750,
      protein: 42,
      createdAt: '2026-12-10T13:00:00.000Z',
      updatedAt: '2026-12-10T13:00:00.000Z',
    },
    {
      id: 'm2',
      date: '2026-12-15',
      slot: 'breakfast',
      label: 'Oats & Berries',
      calories: 400,
      protein: 28,
      createdAt: '2026-12-15T08:00:00.000Z',
      updatedAt: '2026-12-15T08:00:00.000Z',
    },
  ];

  const ratings: DayRating[] = [
    {
      date: '2026-12-15',
      score: 9,
      note: 'Slept 8 hours and crushed legs at the gym',
      updatedAt: '2026-12-15T21:00:00.000Z',
    },
  ];

  it('finds unrated meal-only days and invokes onSelectDate when clicked', () => {
    const onSelectDate = vi.fn();
    render(<HistorySearch meals={meals} ratings={ratings} onSelectDate={onSelectDate} />);

    const input = screen.getByPlaceholderText(/Search notes or meals/i);
    fireEvent.change(input, { target: { value: 'biryani' } });

    const resultBtn = screen.getByRole('button', { name: /2026-12-10/i });
    expect(resultBtn).toBeInTheDocument();
    expect(screen.getByText(/750 kcal/i)).toBeInTheDocument();

    fireEvent.click(resultBtn);
    expect(onSelectDate).toHaveBeenCalledWith('2026-12-10');
  });

  it('finds note matches and clears results when clicking clear button', () => {
    const onSelectDate = vi.fn();
    render(<HistorySearch meals={meals} ratings={ratings} onSelectDate={onSelectDate} />);

    const input = screen.getByPlaceholderText(/Search notes or meals/i);
    fireEvent.change(input, { target: { value: 'crushed legs' } });

    expect(screen.getByRole('button', { name: /2026-12-15/i })).toBeInTheDocument();
    expect(screen.getByText(/9\/10/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Clear search/i }));
    expect(input).toHaveValue('');
    expect(screen.queryByRole('button', { name: /2026-12-15/i })).not.toBeInTheDocument();
  });
});
