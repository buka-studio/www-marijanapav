'use client';

import { useEffect, useRef, useState } from 'react';

import { cn } from '~/src/util';

const IDLE_MS = 1500;

// The soft glow that follows the mouse. It only shows while the mouse is moving over the page,
// and fades out when it stops or leaves, so it never sits there as a fixed smudge.
export default function MouseGlow() {
  const [active, setActive] = useState(false);
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      setActive(true);
      clearTimeout(idle.current);
      idle.current = setTimeout(() => setActive(false), IDLE_MS);
    };
    const onLeave = () => {
      clearTimeout(idle.current);
      setActive(false);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
    return () => {
      clearTimeout(idle.current);
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
    };
  }, []);

  return (
    <div
      aria-hidden
      className={cn(
        'glow pointer-events-none fixed h-[400px] w-[400px] rounded-full blur-3xl transition-opacity duration-700',
        active ? 'opacity-10' : 'opacity-0',
      )}
    />
  );
}
