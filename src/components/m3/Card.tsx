import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'filled' | 'elevated' | 'outlined';
  padding?: number | string;
}

export const Card: React.FC<CardProps> = ({
  variant = 'filled',
  padding = 20,
  style,
  className = '',
  children,
  ...rest
}) => {
  const bg =
    variant === 'elevated'
      ? 'var(--md-sys-color-surface-container-low)'
      : variant === 'outlined'
        ? 'var(--md-sys-color-surface)'
        : 'var(--md-sys-color-surface-container)';

  return (
    <div
      className={`m3-card ${className}`.trim()}
      style={{
        backgroundColor: bg,
        color: 'var(--md-sys-color-on-surface)',
        borderRadius: 'var(--md-sys-shape-corner-large)',
        padding,
        border: variant === 'outlined' ? '1px solid var(--md-sys-color-outline-variant)' : undefined,
        boxShadow: variant === 'elevated' ? '0 2px 8px rgba(0,0,0,0.08)' : undefined,
        transition:
          'background-color var(--md-sys-motion-duration-short) var(--md-sys-motion-easing-emphasized)',
        ...style,
      }}
      {...rest}
    >
      {children}
    </div>
  );
};
