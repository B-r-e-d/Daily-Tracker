import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Snackbar } from '../Snackbar';

describe('Snackbar', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('calls onAction when action button is clicked before timeout', () => {
    const onAction = vi.fn();
    const onDismiss = vi.fn();

    render(
      <Snackbar
        open={true}
        message="Meal deleted"
        actionLabel="Undo"
        onAction={onAction}
        onDismiss={onDismiss}
        durationMs={4000}
      />
    );

    expect(screen.getByText('Meal deleted')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onAction).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('calls onDismiss after durationMs elapses', () => {
    const onDismiss = vi.fn();

    render(
      <Snackbar
        open={true}
        message="Meal deleted"
        actionLabel="Undo"
        onAction={vi.fn()}
        onDismiss={onDismiss}
        durationMs={4000}
      />
    );

    act(() => {
      vi.advanceTimersByTime(3999);
    });
    expect(onDismiss).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
