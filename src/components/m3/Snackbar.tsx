import React, { useEffect, useRef } from 'react';

export interface SnackbarProps {
  open: boolean;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
  durationMs?: number;
}

export const Snackbar: React.FC<SnackbarProps> = ({
  open,
  message,
  actionLabel,
  onAction,
  onDismiss,
  durationMs = 4000,
}) => {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    if (!open) return;
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      onDismissRef.current();
    }, durationMs);
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [open, message, durationMs]);

  if (!open) return null;

  const handleAction = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    onAction?.();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        left: '50%',
        transform: 'translateX(-50%)',
        bottom: 'calc(var(--nav-height) + 16px + env(safe-area-inset-bottom, 0px))',
        zIndex: 90,
        width: 'min(calc(100vw - 32px), 440px)',
        minHeight: 48,
        padding: '6px 8px 6px 16px',
        borderRadius: 14,
        backgroundColor: 'var(--md-sys-color-inverse-surface, #313033)',
        color: 'var(--md-sys-color-inverse-on-surface, #f4eff4)',
        boxShadow: '0 6px 20px rgba(0, 0, 0, 0.28)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        animation: 'm3FadeScale 220ms cubic-bezier(0.2, 0, 0, 1)',
      }}
    >
      <span className="md-body-medium" style={{ flex: 1 }}>
        {message}
      </span>
      {actionLabel && onAction && (
        <button
          type="button"
          className="m3-state"
          onClick={handleAction}
          style={{
            minHeight: 44,
            minWidth: 48,
            padding: '0 12px',
            borderRadius: 'var(--md-sys-shape-corner-full)',
            border: 'none',
            backgroundColor: 'transparent',
            color: 'var(--md-sys-color-inverse-primary, #d0bcff)',
            fontWeight: 700,
            fontSize: '0.875rem',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
