import { supportsHtmlInCanvas } from '~/src/util';

import { Copy } from './Copy';
import { Stills } from './Stills';
import { Place, Warp, WarpLook, WarpSide } from './Warp';

export interface GenieFlight {
  target?: HTMLElement | null;
  side: WarpSide;
  duration: number;
  autoHide?: boolean;
  onStart?: () => void;
}

const CANVAS =
  'absolute inset-0 size-full opacity-0 transition-opacity duration-500 data-shown:opacity-100 data-shown:duration-0';

function placeIn(target: HTMLElement, stage: HTMLElement): Place {
  const rect = target.getBoundingClientRect();
  const around = stage.getBoundingClientRect();

  return {
    x: rect.left - around.left,
    y: rect.top - around.top,
    width: rect.width,
    height: rect.height,
  };
}

export class Genie {
  private warp: Warp | undefined;
  private copy: Copy | undefined;
  private stage: HTMLElement | undefined;
  private resize: ResizeObserver | undefined;
  private measured = false;
  private readonly stills = new Stills();

  constructor(private readonly look: WarpLook) {}

  warm() {
    this.ready();

    if (!this.copy) {
      Stills.warm();
    }
  }

  mount(stage: HTMLElement) {
    this.stage = stage;
    this.ready();
  }

  unmount() {
    this.resize?.disconnect();
    this.resize = undefined;
    this.measured = false;
    this.stills.rest();
    this.copy?.drop();
    this.warp?.clear();
    this.warp?.canvas.remove();
    this.show(false);
    this.stage = undefined;
  }

  prepare(target?: HTMLElement | null) {
    this.ready();

    if (target && !this.copy) {
      this.stills.follow(target);
    }
  }

  enter(flight: GenieFlight) {
    return this.fly(flight, true);
  }

  exit(flight: GenieFlight) {
    return this.fly(flight, false);
  }

  dispose() {
    this.unmount();
    this.copy?.dispose();
    this.copy = undefined;
    this.warp?.dispose();
    this.warp = undefined;
  }

  private ready() {
    if (!this.warp || this.warp.lost) {
      const canvas = document.createElement('canvas');

      canvas.className = CANVAS;
      this.copy?.dispose();
      this.warp?.canvas.remove();
      this.warp = Warp.on(canvas, this.look);
      this.copy = this.warp && supportsHtmlInCanvas() ? new Copy(canvas, this.warp) : undefined;
    }

    if (this.warp && this.stage && this.warp.canvas.parentNode !== this.stage) {
      this.stage.appendChild(this.warp.canvas);
      this.watch(this.warp);
    }

    return this.warp;
  }

  private watch(warp: Warp) {
    this.resize?.disconnect();
    this.resize = new ResizeObserver(([entry]) => {
      this.measured = true;
      warp.fit(
        entry.contentRect,
        window.devicePixelRatio || 1,
        entry.devicePixelContentBoxSize?.[0],
      );
      this.copy?.refresh();
    });

    try {
      this.resize.observe(warp.canvas, { box: 'device-pixel-content-box' });
    } catch {
      this.resize.observe(warp.canvas);
    }
  }

  private async picture(target?: HTMLElement | null) {
    const warp = this.ready();
    const { stage } = this;

    if (!warp || !stage || !target) {
      return false;
    }

    if (!this.measured) {
      warp.fit(stage.getBoundingClientRect(), window.devicePixelRatio || 1);
    }

    warp.place(placeIn(target, stage));

    if (await this.copy?.show(target)) {
      return true;
    }

    this.stills.rest();

    const still = this.stage === stage && (await this.stills.take(target).catch(() => undefined));

    if (!still || warp.lost || this.stage !== stage) {
      return false;
    }

    warp.image(still, still.width, still.height);

    return true;
  }

  private async fly(flight: GenieFlight, reversed: boolean) {
    if (!(await this.picture(flight.target))) {
      return;
    }

    this.show(true);
    flight.onStart?.();
    await this.warp?.play(reversed, flight.side, flight.duration);
    this.copy?.drop();

    if (flight.autoHide) {
      this.show(false);
    }
  }

  private show(shown: boolean) {
    this.warp?.canvas.toggleAttribute('data-shown', shown);
  }
}
