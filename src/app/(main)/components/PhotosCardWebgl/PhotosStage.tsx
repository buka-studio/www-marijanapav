'use client';

import type Lenis from 'lenis';
import { ReactLenis } from 'lenis/react';
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useErrorBoundary } from 'react-error-boundary';

import LenisSync from './LenisSync';
import type { PhotoDistortParams } from './params';
import { Roll } from './Roll';
import type { Rgba } from './RollPainter';
import { PHOTO_COUNT, PHOTO_GAP_PX } from './strip';

const LENIS_OPTIONS = {
  orientation: 'horizontal' as const,
  gestureOrientation: 'both' as const,
  infinite: true,
  syncTouch: true,
  syncTouchLerp: 1,
  lerp: 0,
  smoothWheel: true,
  overscroll: false,
  autoResize: false,
  autoRaf: false,
  respectReducedMotion: false,
  virtualScroll: (data: { deltaX: number; deltaY: number; event: Event }) => {
    if (!data.event.type.includes('touch')) {
      return true;
    }

    // Don't dump leftover velocity as an instant jump on lift — that skips photos.
    if (data.event.type === 'touchend' || data.event.type === 'touchcancel') {
      data.deltaX = 0;
      data.deltaY = 0;
      return true;
    }

    // Vertical-dominant thumb motion should scroll the page, not the roll.
    if (Math.abs(data.deltaX) < Math.abs(data.deltaY)) {
      return false;
    }

    data.deltaY = 0;
    return true;
  },
};

export default memo(function PhotosStage({
  width,
  height,
  reduceMotion,
  params,
  overlay,
  inView,
  lenisRef,
  onPhotoChange,
  onScrollProgress,
  onFirstPhotoDrawn,
}: {
  width: number;
  height: number;
  reduceMotion: boolean;
  params: PhotoDistortParams;
  overlay: Rgba;
  inView: boolean;
  lenisRef: React.MutableRefObject<Lenis | undefined>;
  onPhotoChange: (index: number) => void;
  onScrollProgress: (position: number) => void;
  onFirstPhotoDrawn: () => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const { showBoundary } = useErrorBoundary();
  const [roll] = useState(() => new Roll(() => lenisRef.current));
  const stride = width + PHOTO_GAP_PX;
  const loopWidth = PHOTO_COUNT * stride;

  useLayoutEffect(() => {
    roll.listen({
      progress: onScrollProgress,
      firstPhoto: onFirstPhotoDrawn,
      failed: showBoundary,
    });
  }, [roll, onScrollProgress, onFirstPhotoDrawn, showBoundary]);

  useLayoutEffect(() => {
    roll.resize(width, height);
  }, [roll, width, height]);

  useLayoutEffect(() => {
    roll.mount(hostRef.current!);

    return () => roll.unmount();
  }, [roll]);

  useEffect(() => {
    roll.tune({ params, overlay, reduceMotion });
  }, [roll, params, overlay, reduceMotion]);

  useEffect(() => {
    roll.play(inView);
  }, [roll, inView]);

  return (
    <>
      <div
        ref={hostRef}
        className="pointer-events-none absolute top-0 left-0"
        style={{ width, height }}
      />

      <ReactLenis
        className="absolute inset-0 z-10 cursor-grab touch-pan-x overflow-hidden select-none [&>div]:h-full [&>div]:w-max"
        options={LENIS_OPTIONS}
        aria-hidden
      >
        <LenisSync
          lenisRef={lenisRef}
          stride={stride}
          loopWidth={loopWidth}
          reduceMotion={reduceMotion}
          onPhotoChange={onPhotoChange}
        />
        <div aria-hidden className="h-full shrink-0" style={{ width: loopWidth + width }} />
      </ReactLenis>
    </>
  );
});
