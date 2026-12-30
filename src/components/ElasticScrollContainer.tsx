import React, { useRef, useState } from 'react';

interface ElasticScrollContainerProps {
  className?: string;
  children: React.ReactNode;
}

/**
 * Adds subtle elastic rubber-band overscroll bounce at the top and bottom of the page
 * without interfering with two-finger heatmap pinch-to-zoom or BottomSheet dragging.
 */
export const ElasticScrollContainer: React.FC<ElasticScrollContainerProps> = ({
  className,
  children,
}) => {
  const [offsetY, setOffsetY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startYRef = useRef<number | null>(null);
  const edgeRef = useRef<'top' | 'bottom' | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) {
      startYRef.current = null;
      edgeRef.current = null;
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target?.closest('[role="dialog"], input[type="range"]')) {
      startYRef.current = null;
      edgeRef.current = null;
      return;
    }
    const scrollY = window.scrollY;
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    if (scrollY <= 1) {
      edgeRef.current = 'top';
      startYRef.current = e.touches[0].clientY;
    } else if (scrollY >= maxScroll - 2) {
      edgeRef.current = 'bottom';
      startYRef.current = e.touches[0].clientY;
    } else {
      edgeRef.current = null;
      startYRef.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length !== 1 || startYRef.current === null || !edgeRef.current) return;
    const dy = e.touches[0].clientY - startYRef.current;
    if (edgeRef.current === 'top' && dy > 0 && window.scrollY <= 1) {
      setDragging(true);
      setOffsetY(Math.min(28, Math.pow(dy, 0.72)));
    } else if (edgeRef.current === 'bottom' && dy < 0) {
      setDragging(true);
      setOffsetY(-Math.min(28, Math.pow(Math.abs(dy), 0.72)));
    } else if (offsetY !== 0) {
      setOffsetY(0);
    }
  };

  const handleTouchEnd = () => {
    startYRef.current = null;
    edgeRef.current = null;
    if (offsetY !== 0 || dragging) {
      setDragging(false);
      setOffsetY(0);
    }
  };

  return (
    <main
      className={className}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      style={{
        transform: offsetY !== 0 ? `translate3d(0, ${offsetY.toFixed(1)}px, 0)` : undefined,
        transition: dragging
          ? 'none'
          : 'transform 320ms var(--md-sys-motion-easing-emphasized)',
        willChange: offsetY !== 0 ? 'transform' : undefined,
      }}
    >
      {children}
    </main>
  );
};
