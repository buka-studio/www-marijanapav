'use client';

import { CSSProperties, useEffect, useRef, useState } from 'react';

import { cn } from '../util';

import './GridBackground.css';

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

  return (
    <div
      ref={ref}
      aria-hidden
      className={cn(
        'grid-background border-panel-border text-text-contrast overflow-hidden rounded-md border',
        className,
      )}
      style={
        cell
          ? ({
              '--grid-cell-width': `${cell.w}px`,
              '--grid-cell-height': `${cell.h}px`,
            } as CSSProperties)
          : undefined
      }
    />
  );
}
