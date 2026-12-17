'use client';

import { CSSProperties, useEffect, useRef, useState } from 'react';

import { cn } from '../util';

// A grid of thin lines that fits its box exactly: a whole number of cells across and down,
// with the first and last lines sitting right on the border, so nothing is cut off or doubled
// at any edge. Cells stay (almost) square; `n` keeps the old density — about n / 10 cells along
// the longer side.
export default function GridBackground({ n = 200, className }: { n?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [cell, setCell] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      if (!width || !height) return;
      const target = Math.max(width, height) / (n / 10);
      const cols = Math.max(1, Math.round(width / target));
      const rows = Math.max(1, Math.round(height / target));
      setCell({ w: width / cols, h: height / rows });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [n]);

  const style: CSSProperties = {
    // lines at the start of every cell, measured from the outer edge so the first line sits
    // under the border and the last cell ends exactly at the far border
    backgroundImage:
      'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
    backgroundSize: cell ? `${cell.w}px ${cell.h}px` : '16px 16px',
    backgroundOrigin: 'border-box',
    backgroundClip: 'border-box',
  };

  return (
    <div
      ref={ref}
      aria-hidden
      className={cn(
        'border-panel-border text-text-contrast overflow-hidden rounded-md border',
        className,
      )}
      style={style}
    />
  );
}
