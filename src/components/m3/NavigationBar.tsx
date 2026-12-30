import React from 'react';
import { triggerTap } from '../../native/feedback';

export interface NavItem<T extends string> {
  id: T;
  label: string;
  icon: React.ReactNode;
}

interface NavigationBarProps<T extends string> {
  items: NavItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
}

export function NavigationBar<T extends string>({
  items,
  activeId,
  onSelect,
}: NavigationBarProps<T>) {
  return (
    <nav
      aria-label="Primary"
      style={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 50,
        minHeight: 'calc(var(--nav-height) + env(safe-area-inset-bottom, 0px))',
        paddingBottom: 'max(8px, env(safe-area-inset-bottom, 0px))',
        paddingTop: 4,
        backgroundColor: 'var(--md-sys-color-surface-container)',
        borderTop: '1px solid var(--md-sys-color-outline-variant)',
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 680,
          display: 'grid',
          gridTemplateColumns: `repeat(${items.length}, 1fr)`,
          alignItems: 'center',
        }}
      >
        {items.map((item) => {
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              className="m3-nav-btn"
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                if (!active) triggerTap();
                onSelect(item.id);
              }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                minHeight: 64,
                border: 'none',
                backgroundColor: 'transparent',
                color: active
                  ? 'var(--md-sys-color-on-surface)'
                  : 'var(--md-sys-color-on-surface-variant)',
                cursor: 'pointer',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 64,
                  height: 32,
                  borderRadius: 'var(--md-sys-shape-corner-full)',
                  backgroundColor: active
                    ? 'var(--md-sys-color-secondary-container)'
                    : 'transparent',
                  color: active
                    ? 'var(--md-sys-color-on-secondary-container)'
                    : 'var(--md-sys-color-on-surface-variant)',
                  transition:
                    'background-color var(--md-sys-motion-duration-short) var(--md-sys-motion-easing-emphasized), transform 180ms var(--md-sys-motion-easing-emphasized)',
                }}
              >
                {item.icon}
              </span>
              <span className="md-label-medium" style={{ fontWeight: active ? 600 : 500 }}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
