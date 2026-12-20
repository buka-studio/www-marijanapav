import type Lenis from 'lenis';
import type { VirtualScrollData } from 'lenis';

import { wrapPhoto } from './strip';

export const SNAP_DURATION_S = 0.32;
const SNAP_MAX_DURATION_S = 0.55;
const SNAP_SETTLE_MS = 160;
const SNAP_MIN_TRAVEL_PX = 0.5;
const FLICK_PX_PER_S = 2600;
const FLICK_DECEL_PX_S2 = 2200;
const FLICK_VELOCITY_PX_S = 900;
const FLICK_RELEASE_RATIO = 0.3;
const FLICK_MULTI_VELOCITY_PX_S = 2100;
const FLICK_VELOCITY_WINDOW_MS = 72;
const FLICK_MOVE_EPS_PX = 6;
const FLICK_MAX_STEPS = 8;
const MIN_SAMPLE_GAP_MS = 8;
const DRAG_SLOP_PX = 4;
const CAPTURE_PASSIVE = { capture: true, passive: true } as const;

type Press = 'none' | 'pending' | 'dragging';

export function easeOutCubic(t: number) {
  return 1 - (1 - t) ** 3;
}

class FlickSpeed {
  private samples: { at: number; velocity: number }[] = [];
  private lastAt = 0;
  private stale: ReturnType<typeof setTimeout> | undefined;

  add(delta: number, now: number) {
    const elapsed = Math.max(now - (this.lastAt || now), MIN_SAMPLE_GAP_MS);

    this.lastAt = now;
    this.samples.push({ at: now, velocity: (delta / elapsed) * 1000 });
    this.prune(now);
    clearTimeout(this.stale);
    this.stale = setTimeout(() => this.clear(), FLICK_VELOCITY_WINDOW_MS);
  }

  read(now: number) {
    this.prune(now);

    let peak = 0;
    let last = 0;
    for (const { velocity } of this.samples) {
      peak = Math.max(peak, Math.abs(velocity));
      last = velocity;
    }

    return { peak, last };
  }

  clear() {
    clearTimeout(this.stale);
    this.samples = [];
  }

  private prune(now: number) {
    const cutoff = now - FLICK_VELOCITY_WINDOW_MS;

    while (this.samples.length > 0 && this.samples[0].at < cutoff) {
      this.samples.shift();
    }
  }
}

export class RollGesture {
  private readonly wrapper: HTMLElement;
  private readonly speed = new FlickSpeed();
  private stride = 1;
  private reduceMotion = false;
  private settle: ReturnType<typeof setTimeout> | undefined;
  private active = false;
  private travelled = 0;
  private startIndex = 0;
  private press: Press = 'none';
  private pointerId = 0;
  private lastX = 0;
  private originX = 0;
  private originY = 0;

  constructor(
    private readonly lenis: Lenis,
    private readonly onPhotoChange: (index: number) => void,
  ) {
    this.wrapper = lenis.rootElement;
  }

  tune({ stride, reduceMotion }: { stride: number; reduceMotion: boolean }) {
    this.stride = Math.max(stride, 1);
    this.reduceMotion = reduceMotion;
  }

  attach() {
    const { lenis, wrapper } = this;

    lenis.on('virtual-scroll', this.onVirtualScroll);
    wrapper.addEventListener('pointerdown', this.onPointerDown, { passive: true });
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp, CAPTURE_PASSIVE);
    window.addEventListener('pointercancel', this.onPointerUp, CAPTURE_PASSIVE);
    window.addEventListener('touchend', this.onTouchEnd, CAPTURE_PASSIVE);
    window.addEventListener('touchcancel', this.onTouchEnd, CAPTURE_PASSIVE);

    return () => {
      clearTimeout(this.settle);
      this.speed.clear();
      this.active = false;
      this.press = 'none';
      lenis.off('virtual-scroll', this.onVirtualScroll);
      wrapper.removeEventListener('pointerdown', this.onPointerDown);
      window.removeEventListener('pointermove', this.onPointerMove);
      window.removeEventListener('pointerup', this.onPointerUp, CAPTURE_PASSIVE);
      window.removeEventListener('pointercancel', this.onPointerUp, CAPTURE_PASSIVE);
      window.removeEventListener('touchend', this.onTouchEnd, CAPTURE_PASSIVE);
      window.removeEventListener('touchcancel', this.onTouchEnd, CAPTURE_PASSIVE);
    };
  }

  private begin() {
    this.active = true;
    this.travelled = 0;
    this.speed.clear();
    this.startIndex = Math.round(this.lenis.animatedScroll / this.stride);
  }

  private move(delta: number) {
    if (!this.active) {
      this.begin();
    }

    this.travelled += delta;
    if (Math.abs(delta) >= FLICK_MOVE_EPS_PX) {
      this.speed.add(delta, performance.now());
    }
  }

  private snap = () => {
    if (!this.active) {
      return;
    }

    const { lenis, stride, reduceMotion } = this;
    const scroll = lenis.animatedScroll;
    const { peak, last } = this.speed.read(performance.now());
    const direction = Math.sign(this.travelled) || Math.sign(last) || 1;
    const index = this.landing(scroll, direction, peak, Math.abs(last));
    const unwrapped = index * stride;
    const travel = Math.abs(unwrapped - scroll);

    this.active = false;
    this.travelled = 0;
    this.speed.clear();
    this.onPhotoChange(wrapPhoto(index));

    if (travel < SNAP_MIN_TRAVEL_PX) {
      return;
    }

    lenis.scrollTo(unwrapped, {
      programmatic: false,
      lock: false,
      duration: reduceMotion
        ? 0
        : Math.min(SNAP_MAX_DURATION_S, Math.max(SNAP_DURATION_S, travel / FLICK_PX_PER_S)),
      easing: easeOutCubic,
    });
  };

  private landing(scroll: number, direction: number, peak: number, release: number) {
    const { stride } = this;
    const nearest = Math.round(scroll / stride);
    const next = this.startIndex + direction;
    const further = direction > 0 ? Math.max : Math.min;
    const nearer = direction > 0 ? Math.min : Math.max;
    let index = nearest;

    if (this.reduceMotion) {
      return nearest;
    }

    if (peak >= FLICK_MULTI_VELOCITY_PX_S) {
      const coast = (peak * peak) / (2 * FLICK_DECEL_PX_S2);

      index = further(Math.round((scroll + direction * coast) / stride), next);
    } else if (
      peak >= FLICK_VELOCITY_PX_S &&
      release >= FLICK_VELOCITY_PX_S * FLICK_RELEASE_RATIO
    ) {
      const ahead = direction > 0 ? Math.ceil(scroll / stride) : Math.floor(scroll / stride);

      index = further(next, ahead);
    }

    return nearer(index, nearest + direction * FLICK_MAX_STEPS);
  }

  private release() {
    if (this.active) {
      clearTimeout(this.settle);
      this.snap();
    }
  }

  private stopDrag() {
    const wasDragging = this.press === 'dragging';

    this.press = 'none';
    this.wrapper.classList.remove('cursor-grabbing');
    if (this.wrapper.hasPointerCapture(this.pointerId)) {
      this.wrapper.releasePointerCapture(this.pointerId);
    }
    if (wasDragging) {
      this.snap();
    }
  }

  private onVirtualScroll = ({ deltaX, deltaY, event }: VirtualScrollData) => {
    if (this.press === 'dragging') {
      return;
    }

    const touching = event.type === 'touchstart' || event.type === 'touchmove';
    const lifted = event.type === 'touchend' || event.type === 'touchcancel';

    if (!lifted) {
      this.move(Math.abs(deltaY) > Math.abs(deltaX) ? deltaY : deltaX);
    }

    clearTimeout(this.settle);
    if (touching) {
      queueMicrotask(() => this.lenis.raf(performance.now()));
      return;
    }

    this.settle = setTimeout(this.snap, lifted ? 0 : SNAP_SETTLE_MS);
  };

  private onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === 'touch' || event.button !== 0) {
      return;
    }

    this.press = 'pending';
    this.pointerId = event.pointerId;
    this.lastX = event.clientX;
    this.originX = event.clientX;
    this.originY = event.clientY;
    clearTimeout(this.settle);
  };

  private onPointerMove = (event: PointerEvent) => {
    if (this.press === 'none' || event.pointerId !== this.pointerId) {
      return;
    }

    if (this.press === 'pending' && !this.startDrag(event)) {
      return;
    }

    const delta = this.lastX - event.clientX;

    this.lastX = event.clientX;
    if (delta === 0) {
      return;
    }

    this.move(delta);
    this.lenis.scrollTo(this.lenis.animatedScroll + delta, {
      programmatic: false,
      lock: false,
      lerp: 0,
    });
    this.lenis.raf(performance.now());
    event.preventDefault();
  };

  private startDrag(event: PointerEvent) {
    const dx = Math.abs(event.clientX - this.originX);
    const dy = Math.abs(event.clientY - this.originY);

    if (dx < DRAG_SLOP_PX && dy < DRAG_SLOP_PX) {
      return false;
    }
    if (dy > dx) {
      this.press = 'none';
      return false;
    }

    this.press = 'dragging';
    this.lastX = event.clientX;
    this.begin();
    this.wrapper.classList.add('cursor-grabbing');
    this.wrapper.setPointerCapture(event.pointerId);

    return true;
  }

  private onPointerUp = (event: PointerEvent) => {
    if (this.press === 'none') {
      this.release();
    } else if (event.pointerId === this.pointerId) {
      this.stopDrag();
    }
  };

  private onTouchEnd = () => {
    if (this.press === 'none') {
      this.release();
    }
  };
}
