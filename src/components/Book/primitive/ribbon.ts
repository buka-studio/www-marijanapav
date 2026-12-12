import { bindDrag, dragThreshold } from '@ui-sdk/core';
import { createVelocityTracker } from '@ui-sdk/core/gesture';

import type { Point, Ribbon, RibbonScene, Strip } from '../core';
import { development, reducedMotion, type Scene } from './scene';
import { ribbonAt, ribbonHere, type BookState } from './state';

const FLAT = { way: 0.01, corner: 0.02 };
const TARGET = 28;
const TAIL = 0.04;

interface RibbonOptions {
  scene: Scene;
  state(): BookState;
  locate(event: PointerEvent): Point;
  wake(quiet?: boolean): void;
  peeking(): boolean;
  seen(): boolean;
  onDestroy(cleanup: () => void): void;
}

function createRibbonKeeper({
  scene,
  state,
  locate,
  wake,
  peeking,
  seen,
  onDestroy,
}: RibbonOptions) {
  let ribbon: Ribbon | undefined;
  let el: HTMLElement | undefined;
  let shown = false;
  let dropping = false;

  const piles = (): RibbonScene['under'] => {
    const { turns, aspect } = scene;
    if (!turns) return { left: -1, right: 0 };
    const { active } = turns;
    const lies = (index: number, side: 0 | 1) => {
      const leaf = active.find((leaf) => leaf.index === index);
      if (!leaf || leaf.held || Math.abs(leaf.t - side) > FLAT.way) return false;
      const x = side === 1 ? -1 : 1;
      const y = leaf.corner === 'bottom' ? aspect : 0;
      return Math.hypot(leaf.point.x - x, leaf.point.y - y) <= FLAT.corner;
    };
    let { left, right } = turns.under;
    while (lies(left + 1, 1)) left++;
    while (lies(right - 1, 0)) right--;
    return { left, right };
  };

  const sceneOf = (): RibbonScene => {
    const { turns } = scene;
    return {
      h: scene.aspect,
      left: state().columns === 2 || scene.verso >= TAIL,
      leafCount: turns?.leafCount ?? 0,
      under: piles(),
      turned: turns?.turned ?? 0,
      turning: (turns?.active.length ?? 0) > 0 && !peeking(),
      still: reducedMotion(),
    };
  };

  const settle = () => {
    if (el) wake(true);
  };

  const dress = () => {
    if (el && ribbon) ribbon.strip.colour = getComputedStyle(el).color;
  };

  let stopPull: (() => void) | undefined;
  onDestroy(() => stopPull?.());

  return {
    get strip(): Strip | undefined {
      return shown ? ribbon?.strip : undefined;
    },

    sway(time: number) {
      const gap = scene.turns && el && ribbon ? ribbonAt(state()) : null;
      const unseen = dropping && !seen();
      shown = gap !== null && !unseen;
      if (gap === null || unseen) return false;
      const swaying = ribbon!.step(time, sceneOf(), gap);
      if (!dropping) return swaying;
      dropping = false;
      ribbon!.lay(time, true);
      ribbon!.step(time, sceneOf(), gap);

      return true;
    },

    rouse() {
      ribbon?.wake();
    },

    dress,

    place() {
      if (!scene.el || !el || !ribbon || !shown) return;
      const columns = state().columns;
      const width = scene.across / columns;
      const spine = columns === 2 ? width : 0;
      const [left, top, right, bottom] = ribbon.tail();
      const pad = Math.max(0, (TARGET - (right - left) * width) / 2);
      const box = [
        spine + left * width - pad,
        top * width,
        (right - left) * width + 2 * pad,
        (bottom - top) * width,
      ];
      const [x, y, w, h] = box.map((value) => `${(Math.round(value * 2) / 2).toFixed(1)}px`);
      const style = el.style;
      if (style.left !== x) style.left = x!;
      if (style.top !== y) style.top = y!;
      if (style.width !== w) style.width = w!;
      if (style.height !== h) style.height = h!;
    },

    settle,

    moved() {
      if (el && ribbon && ribbonHere(state()) && !reducedMotion()) ribbon.lay(performance.now());
      settle();
    },

    bind(button: HTMLElement, make: (() => Ribbon) | undefined, drops = false) {
      el = button;
      if (!ribbon && make) {
        ribbon = make();
        dropping = drops && !reducedMotion();
      }
      if (development() && !button.closest('[data-slot="book-stage"]')) {
        console.error('book: <BookRibbon> must be inside a <BookStage>, after its <BookBlock>.');
      }
      dress();
      settle();
      const redress = () => {
        dress();
        settle();
      };
      button.addEventListener('focus', redress);
      button.addEventListener('blur', redress);
      return () => {
        button.removeEventListener('focus', redress);
        button.removeEventListener('blur', redress);
        if (el !== button) return;
        el = undefined;
        for (const side of ['left', 'top', 'width', 'height'] as const) button.style[side] = '';
        wake(true);
      };
    },

    tug(event: PointerEvent, button: HTMLElement | undefined) {
      const cloth = ribbon;
      if (!button || !cloth || !scene.el || event.button !== 0) return;
      const across = createVelocityTracker();
      const down = createVelocityTracker();
      const from = locate(event);
      stopPull?.();
      stopPull = bindDrag(button, event, {
        threshold: dragThreshold,
        onStart: () => {
          cloth.grab(from);
          button.setAttribute('data-pulled', '');
          wake(true);
        },
        onMove: ({ event: move }) => {
          const point = locate(move);
          cloth.pull(point);
          across.add(move.timeStamp, point.x);
          down.add(move.timeStamp, point.y);
          wake(true);
        },
        onEnd: (up, canceled) => {
          button.removeAttribute('data-pulled');
          if (!cloth.held) return;
          if (canceled) cloth.back();
          else
            cloth.release({
              x: across.velocity(up.timeStamp) * 1000,
              y: down.velocity(up.timeStamp) * 1000,
            });
          wake(true);
        },
        cancelOnEscape: true,
      });
    },
  };
}

type RibbonKeeper = ReturnType<typeof createRibbonKeeper>;

export { createRibbonKeeper };
export type { RibbonKeeper };
