import React from 'react';

interface DialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  actions: React.ReactNode;
  children: React.ReactNode;
}

export const Dialog: React.FC<DialogProps> = ({ open, title, onClose, actions, children }) => {
  if (!open) return null;
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 120,
        backgroundColor: 'var(--md-sys-color-scrim, rgba(0,0,0,0.45))',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        className="m3-fade-scale"
        style={{
          width: '100%',
          maxWidth: 400,
          borderRadius: 28,
          backgroundColor: 'var(--md-sys-color-surface-container-high)',
          color: 'var(--md-sys-color-on-surface)',
          padding: 24,
          boxShadow: '0 12px 36px rgba(0,0,0,0.32)',
        }}
      >
        <h3 className="md-headline-small" style={{ margin: '0 0 12px' }}>
          {title}
        </h3>
        <div className="md-body-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
          {children}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 24 }}>
          {actions}
        </div>
      </div>
    </div>
  );
};
