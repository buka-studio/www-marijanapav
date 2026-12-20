'use client';

import type Lenis from 'lenis';
import { useCallback, useEffect, useRef, useState } from 'react';

import CardTitle from '~/src/components/ui/CardTitle';
import useIsInert from '~/src/hooks/useIsInert';
import useMatchMedia from '~/src/hooks/useMatchMedia';
import useResizeRef from '~/src/hooks/useResizeRef';

import Card from '../Card';
import { photos } from '../photos';
import CameraRollOverlay from './CameraRollOverlay';
import {
  applyDotRect,
  DOT_GAP_PX,
  DOT_HIT_HEIGHT_PX,
  DOT_PX,
  INDICATORS_WIDTH,
  INITIAL_DOTS,
  layoutDots,
} from './dots';
import { easeOutCubic, SNAP_DURATION_S } from './LenisSync';
import { defaultPhotoDistortParams, type PhotoDistortParams } from './params';
import PhotoPlaceholder from './PhotoPlaceholder';
import PhotosStage from './PhotosStage';
import { nearestPhotoScroll, PHOTO_COUNT, PHOTO_GAP_PX, wrapPhoto } from './strip';
import usePanelOverlay from './usePanelOverlay';

const PLACEHOLDER_FADE_MS = 150;

export default function PhotosCardWebgl({
  params = defaultPhotoDistortParams,
}: {
  params?: PhotoDistortParams;
}) {
  const [photo, setPhoto] = useState(0);
  const [liveText, setLiveText] = useState('');
  const [inView, setInView] = useState(true);
  const [photoDrawn, setPhotoDrawn] = useState(false);
  const [placeholderMounted, setPlaceholderMounted] = useState(true);
  const { ref: containerRef, dimensions } = useResizeRef<HTMLDivElement>();
  const stageRef = useRef<HTMLDivElement>(null);
  const behindModal = useIsInert(containerRef);
  const carouselFocusedRef = useRef(false);
  const lenisRef = useRef<Lenis | undefined>(undefined);
  const photoRef = useRef(0);
  const activePhotoRef = useRef(0);
  const dotBaseRefs = useRef<(SVGRectElement | null)[]>([]);
  const dotFillRefs = useRef<(SVGRectElement | null)[]>([]);
  const dotLayoutRef = useRef(INITIAL_DOTS);
  const reduceMotionRef = useRef(false);
  const strideRef = useRef(0);
  const reduceMotion = useMatchMedia('(prefers-reduced-motion: reduce)');
  reduceMotionRef.current = reduceMotion;
  const overlay = usePanelOverlay();

  const width = Math.round(dimensions.width);
  const height = Math.round(dimensions.height);
  strideRef.current = width + PHOTO_GAP_PX;
  const canRender = width > 0 && height > 0;

  useEffect(() => {
    if (!photoDrawn) {
      return;
    }

    const timer = setTimeout(() => {
      setPlaceholderMounted(false);
    }, PLACEHOLDER_FADE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [photoDrawn]);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
      },
      { rootMargin: '200px' },
    );
    observer.observe(node);

    return () => {
      observer.disconnect();
    };
  }, []);

  const handlePhotoChange = useCallback((index: number) => {
    if (photoRef.current === index) {
      return;
    }

    photoRef.current = index;
    if (carouselFocusedRef.current) {
      setLiveText(`Photo ${index + 1} of ${PHOTO_COUNT}`);
    }
  }, []);

  const handleScrollProgress = useCallback((position: number) => {
    const previousDots = dotLayoutRef.current;
    const dots = layoutDots(position);
    dotLayoutRef.current = dots;
    for (let index = 0; index < PHOTO_COUNT; index += 1) {
      const dot = dots[index];
      const previous = previousDots[index];
      if (previous.x === dot.x && previous.active === dot.active) {
        continue;
      }

      const base = dotBaseRefs.current[index];
      const fill = dotFillRefs.current[index];
      if (base) {
        applyDotRect(base, dot);
      }
      if (fill) {
        applyDotRect(fill, dot);
        fill.setAttribute('opacity', String(dot.active));
      }
    }

    const activePhoto = wrapPhoto(Math.round(position));
    if (activePhotoRef.current !== activePhoto) {
      activePhotoRef.current = activePhoto;
      setPhoto(activePhoto);
    }
  }, []);

  const handleFirstPhotoDrawn = useCallback(() => {
    setPhotoDrawn(true);
  }, []);

  const scrollToPhoto = useCallback(
    (index: number) => {
      const lenis = lenisRef.current;
      const nextStride = strideRef.current;
      if (!lenis || nextStride <= 1) {
        return;
      }

      handlePhotoChange(index);
      const prefersReduced = reduceMotionRef.current;
      lenis.scrollTo(nearestPhotoScroll(lenis.animatedScroll, index, nextStride), {
        programmatic: false,
        immediate: prefersReduced,
        duration: prefersReduced ? 0 : SNAP_DURATION_S,
        easing: easeOutCubic,
      });
    },
    [handlePhotoChange],
  );

  const handleKeyNavigate = useCallback(
    (delta: number) => {
      scrollToPhoto(wrapPhoto(photoRef.current + delta));
    },
    [scrollToPhoto],
  );

  const handleIndicatorPointerDown = useCallback(
    (event: React.PointerEvent<SVGSVGElement>) => {
      if (event.button !== 0) {
        return;
      }

      const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
      const index = dotLayoutRef.current.findIndex(
        (dot) => x >= dot.x - DOT_GAP_PX / 2 && x <= dot.x + dot.width + DOT_GAP_PX / 2,
      );
      if (index === -1) {
        return;
      }

      event.preventDefault();
      scrollToPhoto(index);
    },
    [scrollToPhoto],
  );

  return (
    <Card className="flex flex-col gap-5">
      <div className="xxs:flex-row xxs:items-center flex flex-col items-start justify-between gap-2">
        <CardTitle variant="mono">Camera roll</CardTitle>
        <svg
          className="block shrink-0 cursor-pointer overflow-visible"
          width={INDICATORS_WIDTH}
          height={DOT_PX}
          viewBox={`0 0 ${INDICATORS_WIDTH} ${DOT_PX}`}
          aria-hidden
          onPointerDown={handleIndicatorPointerDown}
        >
          <rect
            x={-DOT_GAP_PX / 2}
            y={(DOT_PX - DOT_HIT_HEIGHT_PX) / 2}
            width={INDICATORS_WIDTH + DOT_GAP_PX}
            height={DOT_HIT_HEIGHT_PX}
            fill="transparent"
          />
          {photos.map((item, index) => {
            const dot = INITIAL_DOTS[index];
            return (
              <g key={item.src}>
                <rect
                  ref={(node) => {
                    dotBaseRefs.current[index] = node;
                  }}
                  className="fill-panel-overlay"
                  x={dot.x}
                  y={dot.y}
                  width={dot.width}
                  height={dot.height}
                  rx={dot.height / 2}
                />
                <rect
                  ref={(node) => {
                    dotFillRefs.current[index] = node;
                  }}
                  className="fill-theme-1"
                  x={dot.x}
                  y={dot.y}
                  width={dot.width}
                  height={dot.height}
                  rx={dot.height / 2}
                  opacity={dot.active}
                />
              </g>
            );
          })}
        </svg>
      </div>

      <div
        ref={stageRef}
        role="region"
        aria-roledescription="carousel"
        aria-label={`Camera roll, photo ${photo + 1} of ${PHOTO_COUNT}`}
        aria-describedby="camera-roll-keys"
        tabIndex={0}
        onFocus={() => {
          carouselFocusedRef.current = true;
        }}
        onBlur={() => {
          carouselFocusedRef.current = false;
          setLiveText('');
        }}
        onMouseDown={(event) => {
          event.preventDefault();
          event.currentTarget.focus({ preventScroll: true, focusVisible: false });
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') {
            event.preventDefault();
            handleKeyNavigate(1);
          }
          if (event.key === 'ArrowLeft') {
            event.preventDefault();
            handleKeyNavigate(-1);
          }
        }}
        className="group focus-visible:ring-theme-1 relative aspect-square w-full focus-visible:ring-2 focus-visible:outline-none"
      >
        <p id="camera-roll-keys" className="sr-only">
          Use left and right arrow keys to change photos.
        </p>
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {liveText}
        </div>
        <div ref={containerRef} className="absolute inset-0 touch-pan-y overflow-hidden">
          {canRender ? (
            <PhotosStage
              width={width}
              height={height}
              reduceMotion={reduceMotion}
              params={params}
              overlay={overlay}
              inView={inView && !behindModal}
              lenisRef={lenisRef}
              onPhotoChange={handlePhotoChange}
              onScrollProgress={handleScrollProgress}
              onFirstPhotoDrawn={handleFirstPhotoDrawn}
            />
          ) : null}
        </div>
        {placeholderMounted ? <PhotoPlaceholder hidden={photoDrawn} /> : null}
        <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
          <CameraRollOverlay />
        </div>
      </div>
    </Card>
  );
}
