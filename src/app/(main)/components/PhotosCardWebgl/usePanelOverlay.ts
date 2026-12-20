import { useEffect, useState, useSyncExternalStore } from 'react';

import { converter, parse } from '~/src/lib/culori';

import type { Rgba } from './RollPainter';

const toRgb = converter('rgb');

function subscribeRootClass(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}

function getRootClass() {
  return document.documentElement.className;
}

export default function usePanelOverlay() {
  const rootClass = useSyncExternalStore(subscribeRootClass, getRootClass, () => '');
  const [overlay, setOverlay] = useState<Rgba>([0, 0, 0, 0.1]);

  useEffect(() => {
    const value = getComputedStyle(document.documentElement)
      .getPropertyValue('--panel-overlay')
      .trim();
    const rgb = toRgb(parse(value));
    if (rgb) {
      setOverlay([rgb.r, rgb.g, rgb.b, rgb.alpha ?? 1]);
    }
  }, [rootClass]);

  return overlay;
}
