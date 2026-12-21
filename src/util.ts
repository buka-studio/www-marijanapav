import { ClassValue, clsx } from 'clsx';
import ReactDOM from 'react-dom';
import { twMerge } from 'tailwind-merge';

import { formatHex, parse } from '~/src/lib/culori';

export function cn(...classes: ClassValue[]) {
  return twMerge(clsx(classes));
}

export function oklabToHex(oklabString: string) {
  const color = parse(oklabString);

  return formatHex(color);
}

export async function withTimeout<T>(
  promise: Promise<T>,
  fallback: T,
  timeoutMs = 1000,
): Promise<T> {
  let timer: NodeJS.Timeout;

  const timeoutPromise = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    clearTimeout(timer!);
  }
}

export function preloadImage(url: string) {
  return ReactDOM.preload(url, { as: 'image' });
}

export function supportsHtmlInCanvas() {
  if (typeof document === 'undefined' || typeof WebGL2RenderingContext === 'undefined') {
    return false;
  }

  const canvas = document.createElement('canvas');

  canvas.setAttribute('content', 'drawable');

  return (
    canvas.content === 'drawable' &&
    typeof canvas.requestPaint === 'function' &&
    'texElementSubImage2D' in WebGL2RenderingContext.prototype
  );
}

export function afterNextPaint(work: () => void) {
  requestAnimationFrame(() => setTimeout(work));
}

export function whenIdle(work: () => void) {
  if (typeof requestIdleCallback === 'function') {
    const waited = requestIdleCallback(work, { timeout: 2000 });

    return () => cancelIdleCallback(waited);
  }
  const waited = setTimeout(work, 300);

  return () => clearTimeout(waited);
}
