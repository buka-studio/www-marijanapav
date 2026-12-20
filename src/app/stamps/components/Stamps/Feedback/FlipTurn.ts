import { bindDrag } from '@ui-sdk/core';
import { createVelocityTracker, projectDistance } from '@ui-sdk/core/gesture';
import { animate, type AnimationPlaybackControls, type MotionValue } from 'framer-motion';

import { clamp } from '~/src/math';

export type FlipSide = 'front' | 'back';

const HALF_TURN = 180;
const SPRING = {
  type: 'spring',
  stiffness: 250,
  damping: 40,
  restDelta: 0.001,
  restSpeed: 0.01,
} as const;
const SWIPE_SLOP = 8;
const THROW_RATE = 0.99;
const SWIPE_IGNORES =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [data-no-swipe]';

const sideOf = (turn: number): FlipSide => (turn % 2 === 0 ? 'front' : 'back');

export class FlipTurn {
  private turn = 0;
  private heading: number | undefined;
  private settling: AnimationPlaybackControls | undefined;
  private letGo: (() => void) | undefined;

  constructor(private readonly angle: MotionValue<number>) {}

  show(side: FlipSide) {
    if (sideOf(this.turn) === side) {
      return;
    }

    this.turn += this.heading ?? (side === 'back' ? -1 : 1);
    this.heading = undefined;
    this.settle();
  }

  swipe(card: HTMLElement, press: PointerEvent, onFlip: (side: FlipSide) => void) {
    if (press.pointerType === 'mouse' || !press.isPrimary || this.ignores(press.target)) {
      return;
    }

    const across = createVelocityTracker();
    const perPixel = HALF_TURN / card.clientWidth;
    let fromX = 0;
    let fromAngle = 0;

    this.letGo?.();
    this.letGo = bindDrag(card, press, {
      threshold: SWIPE_SLOP,
      onStart: (move) => {
        if (Math.abs(move.clientX - press.clientX) < Math.abs(move.clientY - press.clientY)) {
          return false;
        }

        this.settling?.stop();
        this.heading = undefined;
        fromX = move.clientX;
        fromAngle = this.angle.get();
      },
      onMove: ({ x, event }) => {
        across.add(event.timeStamp, x);
        this.angle.set(fromAngle + clamp(-HALF_TURN, HALF_TURN, (x - fromX) * perPixel));
      },
      onEnd: (event, canceled) => {
        const thrown =
          this.angle.get() -
          this.turn * HALF_TURN +
          projectDistance(across.velocity(event.timeStamp) * perPixel, THROW_RATE);
        const direction = canceled ? 0 : clamp(-1, 1, Math.round(thrown / HALF_TURN));

        this.settle();

        if (direction) {
          this.heading = direction;
          onFlip(sideOf(this.turn + direction));
        }
      },
    });
  }

  dispose() {
    this.letGo?.();
    this.settling?.stop();
  }

  private ignores(target: EventTarget | null) {
    return target instanceof Element && target.closest(SWIPE_IGNORES) !== null;
  }

  private settle() {
    this.settling?.stop();
    this.settling = animate(this.angle, this.turn * HALF_TURN, SPRING);
  }
}
