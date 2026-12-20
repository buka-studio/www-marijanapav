'use client';

import type Lenis from 'lenis';
import { useLenis } from 'lenis/react';
import { useEffect, useRef } from 'react';

import { wrapPhoto } from './strip';

const SNAP_SETTLE_MS = 160;
export const SNAP_DURATION_S = 0.32;
const FLICK_PX_PER_S = 2600;
const FLICK_DECEL_PX_S2 = 2200;
const FLICK_VELOCITY_PX_S = 900;
const FLICK_MULTI_VELOCITY_PX_S = 2100;
const FLICK_VELOCITY_WINDOW_MS = 72;
const FLICK_MOVE_EPS_PX = 6;
const FLICK_MAX_STEPS = 8;
const CAPTURE_PASSIVE = { capture: true, passive: true } as const;

export function easeOutCubic(t: number) {
  return 1 - (1 - t) ** 3;
}

export default function LenisSync({
  lenisRef,
  stride,
  loopWidth,
  reduceMotion,
  onPhotoChange,
}: {
  lenisRef: React.MutableRefObject<Lenis | undefined>;
  stride: number;
  loopWidth: number;
  reduceMotion: boolean;
  onPhotoChange: (index: number) => void;
}) {
  const strideRef = useRef(stride);
  const reduceMotionRef = useRef(reduceMotion);
  strideRef.current = stride;
  reduceMotionRef.current = reduceMotion;
  const hasStride = stride > 1;
  const lenis = useLenis();

  useEffect(() => {
    lenis?.resize();
  }, [lenis, loopWidth]);

  useEffect(() => {
    if (!lenis || !hasStride) {
      return;
    }

    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    let stillTimer: ReturnType<typeof setTimeout> | undefined;
    let gestureActive = false;
    let gestureDelta = 0;
    let startIndex = 0;
    let lastEventMs = 0;
    let samples: Array<{ t: number; v: number }> = [];
    let dragging = false;

    const pruneSamples = (now: number) => {
      const cutoff = now - FLICK_VELOCITY_WINDOW_MS;
      while (samples.length > 0 && samples[0].t < cutoff) {
        samples.shift();
      }
    };

    const recentSpeed = (now: number) => {
      pruneSamples(now);
      let peak = 0;
      let last = 0;
      for (const sample of samples) {
        peak = Math.max(peak, Math.abs(sample.v));
        last = sample.v;
      }
      return { peak, last };
    };

    const snapToRest = () => {
      if (!gestureActive) {
        return;
      }
      gestureActive = false;
      window.clearTimeout(stillTimer);

      const scroll = lenis.animatedScroll;
      const stride = Math.max(strideRef.current, 1);
      const reduceMotion = reduceMotionRef.current;
      const { peak: peakSpeed, last: lastVelocity } = recentSpeed(performance.now());
      const releaseSpeed = Math.abs(lastVelocity);
      const direction = Math.sign(gestureDelta) || Math.sign(lastVelocity) || 1;
      const nearest = Math.round(scroll / stride);
      let index = nearest;

      if (reduceMotion) {
        index = nearest;
      } else if (peakSpeed >= FLICK_MULTI_VELOCITY_PX_S) {
        const stopDistance = (peakSpeed * peakSpeed) / (2 * FLICK_DECEL_PX_S2);
        index = Math.round((scroll + direction * stopDistance) / stride);
        index = direction > 0 ? Math.max(index, startIndex + 1) : Math.min(index, startIndex - 1);
      } else if (peakSpeed >= FLICK_VELOCITY_PX_S && releaseSpeed >= FLICK_VELOCITY_PX_S * 0.3) {
        index =
          direction > 0
            ? Math.max(startIndex + 1, Math.ceil(scroll / stride))
            : Math.min(startIndex - 1, Math.floor(scroll / stride));
      }

      const currentIndex = Math.round(scroll / stride);
      const maxIndex = currentIndex + direction * FLICK_MAX_STEPS;
      if (direction > 0) {
        index = Math.min(index, maxIndex);
      } else {
        index = Math.max(index, maxIndex);
      }

      gestureDelta = 0;
      samples = [];

      const target = index * stride;
      const distance = Math.abs(target - scroll);
      onPhotoChange(wrapPhoto(index));
      if (distance < 0.5) {
        return;
      }

      const duration = reduceMotion
        ? 0
        : Math.min(0.55, Math.max(SNAP_DURATION_S, distance / FLICK_PX_PER_S));

      // Keep animatedScroll unwrapped so we never take the shorter path
      // around the infinite loop.
      lenis.scrollTo(target, {
        programmatic: false,
        lock: false,
        duration,
        easing: easeOutCubic,
      });
    };

    const beginGesture = () => {
      gestureActive = true;
      gestureDelta = 0;
      samples = [];
      window.clearTimeout(stillTimer);
      startIndex = Math.round(lenis.animatedScroll / Math.max(strideRef.current, 1));
    };

    const applyDelta = (delta: number, now: number) => {
      if (!gestureActive) {
        beginGesture();
      }
      gestureDelta += delta;
      if (Math.abs(delta) < FLICK_MOVE_EPS_PX) {
        return;
      }

      const dt = Math.max(now - (lastEventMs || now), 8);
      lastEventMs = now;
      samples.push({ t: now, v: (delta / dt) * 1000 });
      pruneSamples(now);
      window.clearTimeout(stillTimer);
      stillTimer = setTimeout(() => {
        samples = [];
      }, FLICK_VELOCITY_WINDOW_MS);
    };

    const onVirtualScroll = ({
      deltaX,
      deltaY,
      event,
    }: {
      deltaX: number;
      deltaY: number;
      event: Event;
    }) => {
      if (dragging) {
        return;
      }

      const touching = event.type === 'touchstart' || event.type === 'touchmove';
      const touchEnded = event.type === 'touchend' || event.type === 'touchcancel';
      if (!touchEnded) {
        const delta = Math.abs(deltaY) > Math.abs(deltaX) ? deltaY : deltaX;
        applyDelta(delta, performance.now());
      }

      window.clearTimeout(settleTimer);
      if (touching) {
        queueMicrotask(() => {
          lenis.raf(performance.now());
        });
        return;
      }

      settleTimer = setTimeout(snapToRest, touchEnded ? 0 : SNAP_SETTLE_MS);
    };

    const wrapper = lenis.rootElement;
    let pending = false;
    let lastX = 0;
    let originX = 0;
    let originY = 0;
    let pointerId = 0;

    const stopDrag = () => {
      if (!pending && !dragging) {
        return;
      }
      pending = false;
      const wasDragging = dragging;
      dragging = false;
      wrapper.classList.remove('cursor-grabbing');
      try {
        wrapper.releasePointerCapture(pointerId);
      } catch {
        // already released
      }
      if (wasDragging) {
        snapToRest();
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || event.button !== 0) {
        return;
      }

      pending = true;
      dragging = false;
      pointerId = event.pointerId;
      lastX = event.clientX;
      originX = event.clientX;
      originY = event.clientY;
      window.clearTimeout(settleTimer);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!pending && !dragging) {
        return;
      }
      if (event.pointerId !== pointerId) {
        return;
      }

      if (pending) {
        const dx = event.clientX - originX;
        const dy = event.clientY - originY;
        if (Math.abs(dx) < 4 && Math.abs(dy) < 4) {
          return;
        }
        if (Math.abs(dy) > Math.abs(dx)) {
          pending = false;
          return;
        }
        pending = false;
        dragging = true;
        lastX = event.clientX;
        beginGesture();
        wrapper.classList.add('cursor-grabbing');
        wrapper.setPointerCapture(event.pointerId);
      }

      const dx = event.clientX - lastX;
      lastX = event.clientX;
      if (dx === 0) {
        return;
      }

      const delta = -dx;
      applyDelta(delta, performance.now());
      lenis.scrollTo(lenis.animatedScroll + delta, {
        programmatic: false,
        lock: false,
        lerp: 0,
      });
      lenis.raf(performance.now());
      event.preventDefault();
    };

    const onPointerUp = (event: PointerEvent) => {
      if (pending || dragging) {
        if (pointerId !== 0 && event.pointerId !== pointerId) {
          return;
        }
        stopDrag();
        return;
      }

      if (gestureActive) {
        window.clearTimeout(settleTimer);
        snapToRest();
      }
    };

    const onWindowTouchEnd = () => {
      if (pending || dragging) {
        return;
      }
      if (gestureActive) {
        window.clearTimeout(settleTimer);
        snapToRest();
      }
    };

    lenis.on('virtual-scroll', onVirtualScroll);
    wrapper.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp, CAPTURE_PASSIVE);
    window.addEventListener('pointercancel', onPointerUp, CAPTURE_PASSIVE);
    window.addEventListener('touchend', onWindowTouchEnd, CAPTURE_PASSIVE);
    window.addEventListener('touchcancel', onWindowTouchEnd, CAPTURE_PASSIVE);

    return () => {
      window.clearTimeout(settleTimer);
      window.clearTimeout(stillTimer);
      lenis.off('virtual-scroll', onVirtualScroll);
      wrapper.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp, CAPTURE_PASSIVE);
      window.removeEventListener('pointercancel', onPointerUp, CAPTURE_PASSIVE);
      window.removeEventListener('touchend', onWindowTouchEnd, CAPTURE_PASSIVE);
      window.removeEventListener('touchcancel', onWindowTouchEnd, CAPTURE_PASSIVE);
    };
  }, [hasStride, lenis, onPhotoChange]);

  useLenis((instance) => {
    lenisRef.current = instance;
  });

  return null;
}
