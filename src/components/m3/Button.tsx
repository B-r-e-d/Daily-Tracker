import React from 'react';
import { triggerTap } from '../../native/feedback';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: React.ReactNode;
  fullWidth?: boolean;
}

const baseStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  minHeight: 'var(--md-tap-min)',
  minWidth: 64,
  padding: '0 22px',
  borderRadius: 'var(--md-sys-shape-corner-full)',
  border: 'none',
  outline: 'none',
  boxShadow: 'none',
  cursor: 'pointer',
  fontWeight: 500,
  fontSize: '0.9rem',
  letterSpacing: '0.01em',
  whiteSpace: 'nowrap',
  flexShrink: 0,
};

function wrapPointerDown(
  onPointerDown: React.PointerEventHandler<HTMLButtonElement> | undefined,
  disabled: boolean | undefined
): React.PointerEventHandler<HTMLButtonElement> {
  return (e) => {
    if (!disabled) triggerTap();
    onPointerDown?.(e);
  };
}

export const FilledButton: React.FC<ButtonProps> = ({
  icon,
  fullWidth,
  disabled,
  style,
  children,
  className = '',
  onPointerDown,
  ...rest
}) => (
  <button
    className={`m3-state ${className}`}
    disabled={disabled}
    onPointerDown={wrapPointerDown(onPointerDown, disabled)}
    style={{
      ...baseStyle,
      width: fullWidth ? '100%' : undefined,
      backgroundColor: disabled
        ? 'color-mix(in srgb, var(--md-sys-color-on-surface) 12%, transparent)'
        : 'var(--md-sys-color-primary)',
      color: disabled
        ? 'color-mix(in srgb, var(--md-sys-color-on-surface) 38%, transparent)'
        : 'var(--md-sys-color-on-primary)',
      cursor: disabled ? 'not-allowed' : 'pointer',
      ...style,
    }}
    {...rest}
  >
    {icon}
    {children}
  </button>
);

export const TonalButton: React.FC<ButtonProps> = ({
  icon,
  fullWidth,
  disabled,
  style,
  children,
  className = '',
  onPointerDown,
  ...rest
}) => (
  <button
    className={`m3-state ${className}`}
    disabled={disabled}
    onPointerDown={wrapPointerDown(onPointerDown, disabled)}
    style={{
      ...baseStyle,
      width: fullWidth ? '100%' : undefined,
      backgroundColor: disabled
        ? 'color-mix(in srgb, var(--md-sys-color-on-surface) 12%, transparent)'
        : 'var(--md-sys-color-secondary-container)',
      color: disabled
        ? 'color-mix(in srgb, var(--md-sys-color-on-surface) 38%, transparent)'
        : 'var(--md-sys-color-on-secondary-container)',
      cursor: disabled ? 'not-allowed' : 'pointer',
      ...style,
    }}
    {...rest}
  >
    {icon}
    {children}
  </button>
);

export const TextButton: React.FC<ButtonProps> = ({
  icon,
  fullWidth,
  disabled,
  style,
  children,
  className = '',
  onPointerDown,
  ...rest
}) => (
  <button
    className={`m3-state ${className}`}
    disabled={disabled}
    onPointerDown={wrapPointerDown(onPointerDown, disabled)}
    style={{
      ...baseStyle,
      padding: '0 16px',
      width: fullWidth ? '100%' : undefined,
      backgroundColor: 'transparent',
      color: disabled
        ? 'color-mix(in srgb, var(--md-sys-color-on-surface) 38%, transparent)'
        : 'var(--md-sys-color-primary)',
      cursor: disabled ? 'not-allowed' : 'pointer',
      ...style,
    }}
    {...rest}
  >
    {icon}
    {children}
  </button>
);

export const Fab: React.FC<ButtonProps & { label?: string }> = ({
  icon,
  label,
  style,
  className = '',
  onPointerDown,
  disabled,
  ...rest
}) => (
  <button
    className={`m3-state ${className}`}
    disabled={disabled}
    onPointerDown={wrapPointerDown(onPointerDown, disabled)}
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      height: 56,
      padding: label ? '0 22px' : '0 16px',
      borderRadius: 16,
      border: 'none',
      backgroundColor: 'var(--md-sys-color-primary-container)',
      color: 'var(--md-sys-color-on-primary-container)',
      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.18)',
      cursor: 'pointer',
      fontWeight: 500,
      fontSize: '0.95rem',
      whiteSpace: 'nowrap',
      ...style,
    }}
    {...rest}
  >
    {icon}
    {label && <span>{label}</span>}
  </button>
);
