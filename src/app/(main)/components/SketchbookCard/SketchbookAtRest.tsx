'use client';

import { useLayoutEffect, useRef, type Ref, type RefObject } from 'react';

import SketchbookVolume from './SketchbookVolume';
import { unthemed } from './unthemed';

// turned as the flyer turns, so that can take over mid-pose
const pose = { turn: 'var(--sketchbook-card-ajar)', pivot: 0.5 };

// measured in js: safari 26 miscomputes tan(atan2()) of two lengths
function useRestScale(bookRef: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const rest = bookRef.current?.closest<HTMLElement>('.sketchbook-card-rest');
    if (!rest) {
      return;
    }

    const measure = () => {
      const style = getComputedStyle(rest);
      const coverWidth = parseFloat(style.width);
      const pageWidth = parseFloat(style.getPropertyValue('--sketchbook-card-page'));
      if (coverWidth > 0 && pageWidth > 0) {
        rest.style.setProperty('--rest-scale', String(coverWidth / pageWidth));
      }
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(rest);
    window.addEventListener('resize', measure);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      rest.style.removeProperty('--rest-scale');
    };
  }, [bookRef]);
}

type SketchbookAtRestProps = {
  ref?: Ref<HTMLDivElement>;
  onOpen: () => void;
  bookmark: number;
};

// the shut book on the card
export default function SketchbookAtRest({ ref, onOpen, bookmark }: SketchbookAtRestProps) {
  const bookRef = useRef<HTMLDivElement>(null);
  useRestScale(bookRef);

  return (
    <div ref={ref} className="sketchbook-card-rest" style={unthemed}>
      <div ref={bookRef} className="sketchbook-card-rest-book">
        <SketchbookVolume shut pose={pose} bookmark={bookmark} ribbon="drops" />
      </div>
      <button
        type="button"
        className="sketchbook-card-rest-button"
        aria-label="Open sketchbook"
        aria-haspopup="dialog"
        onClick={onOpen}
      />
    </div>
  );
}
