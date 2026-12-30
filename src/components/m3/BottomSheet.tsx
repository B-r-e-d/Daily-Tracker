import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({ open, onClose, title, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title ?? 'Sheet'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        backgroundColor: 'var(--md-sys-color-scrim, rgba(0,0,0,0.45))',
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 640,
          maxHeight: '90dvh',
          overflowY: 'auto',
          backgroundColor: 'var(--md-sys-color-surface-container-low)',
          color: 'var(--md-sys-color-on-surface)',
          borderTopLeftRadius: 'var(--md-sys-shape-corner-sheet)',
          borderTopRightRadius: 'var(--md-sys-shape-corner-sheet)',
          padding: '12px 20px calc(24px + env(safe-area-inset-bottom, 0px))',
          boxShadow: '0 -8px 32px rgba(0,0,0,0.28)',
          animation: 'm3SheetUp var(--md-sys-motion-duration-medium) var(--md-sys-motion-easing-emphasized)',
        }}
      >
        <div
          style={{
            width: 36,
            height: 4,
            borderRadius: 9999,
            backgroundColor: 'var(--md-sys-color-outline-variant)',
            margin: '0 auto 12px',
          }}
        />
        {title && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 16,
            }}
          >
            <h2 className="md-headline-small" style={{ margin: 0 }}>
              {title}
            </h2>
            <button
              type="button"
              aria-label="Close"
              className="m3-state"
              onClick={onClose}
              style={{
                width: 40,
                height: 40,
                borderRadius: 9999,
                border: 'none',
                backgroundColor: 'transparent',
                color: 'var(--md-sys-color-on-surface-variant)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={20} />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
};
