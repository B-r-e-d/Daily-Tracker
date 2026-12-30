import React from 'react';
import { triggerToggle } from '../../native/feedback';

interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  icon?: React.ReactNode;
}

export const Chip: React.FC<ChipProps> = ({
  selected = false,
  icon,
  style,
  children,
  className = '',
  onPointerDown,
  ...rest
}) => (
  <button
    type="button"
    aria-pressed={selected}
    className={`m3-state ${className}`}
    onPointerDown={(e) => {
      triggerToggle();
      onPointerDown?.(e);
    }}
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      minHeight: 36,
      padding: '0 14px',
      borderRadius: 'var(--md-sys-shape-corner-full)',
      border: selected ? '1px solid transparent' : '1px solid var(--md-sys-color-outline-variant)',
      backgroundColor: selected
        ? 'var(--md-sys-color-secondary-container)'
        : 'var(--md-sys-color-surface-container-low)',
      color: selected
        ? 'var(--md-sys-color-on-secondary-container)'
        : 'var(--md-sys-color-on-surface-variant)',
      fontSize: '0.825rem',
      fontWeight: selected ? 600 : 500,
      cursor: 'pointer',
      whiteSpace: 'nowrap',
      ...style,
    }}
    {...rest}
  >
    {icon}
    {children}
  </button>
);
