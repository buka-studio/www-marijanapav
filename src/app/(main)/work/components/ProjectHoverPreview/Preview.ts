import type { MotionValue } from 'framer-motion';

import { Frames } from '~/src/lib/Frames';

import type { StaticProject } from '../../constants';
import { gridMetrics } from './grid';
import { defaultMotionBlurParams, motionBlurT, stepSmoothedSpeed } from './motionBlur';
import { PREVIEW_CELL_WIDTH, PREVIEW_GAP } from './params';
import { PreviewPainter } from './PreviewPainter';

const MIN_STEP_S = 1 / 120;
const STRIDE = gridMetrics(PREVIEW_CELL_WIDTH, PREVIEW_GAP).strideY;

export interface PreviewLook {
  projects: StaticProject[];
  reduceMotion: boolean;
}

export class Preview {
  private readonly painter = new PreviewPainter({
    ready: () => this.present(),
    failed: (error) => this.onFailed(error),
  });
  private readonly frames = new Frames((elapsed) => this.step(elapsed));
  private look: PreviewLook = { projects: [], reduceMotion: false };
  private onFail: ((error: unknown) => void) | undefined;
  private previous: number;
  private speed = 0;
  private blur = 0;
  private drawn = false;

  constructor(private readonly center: MotionValue<number>) {
    this.previous = center.get();
  }

  mount(host: HTMLElement) {
    this.painter.mount(host);
  }

  unmount() {
    this.frames.stop();
    this.painter.unmount();
  }

  listen(onFail: (error: unknown) => void) {
    this.onFail = onFail;
  }

  tune(look: PreviewLook) {
    this.look = look;
  }

  play(playing: boolean) {
    if (playing) {
      this.frames.start();
    } else {
      this.frames.stop();
    }
  }

  private onFailed(error: unknown) {
    this.frames.stop();
    this.onFail?.(error);
  }

  private step(elapsed: number) {
    const { reduceMotion } = this.look;
    const dt = Math.max(elapsed, MIN_STEP_S);
    const center = this.center.get();
    const velocity = (Math.abs(center - this.previous) * STRIDE) / dt;

    this.previous = center;
    this.speed = stepSmoothedSpeed(this.speed, velocity, dt, defaultMotionBlurParams, reduceMotion);

    const t = motionBlurT(this.speed, defaultMotionBlurParams, reduceMotion);

    this.blur = t * t * defaultMotionBlurParams.maxBlur;
    this.drawn = true;
    this.present();
  }

  private present() {
    if (this.drawn) {
      this.painter.paint({
        projects: this.look.projects,
        center: this.previous,
        blur: this.blur,
      });
    }
  }
}
