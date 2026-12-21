import type Lenis from 'lenis';

import { Frames } from '~/src/lib/Frames';

import { defaultPhotoDistortParams, type PhotoDistortParams } from './params';
import { RollMotion, type Distortion } from './RollMotion';
import { RollPainter, type Rgba } from './RollPainter';
import { PHOTO_COUNT } from './strip';

const MIN_STEP_S = 1 / 120;

export interface RollEvents {
  progress: (position: number) => void;
  firstPhoto: () => void;
  failed: (error: unknown) => void;
}

export interface RollLook {
  params: PhotoDistortParams;
  overlay: Rgba;
  reduceMotion: boolean;
}

export class Roll {
  private events: RollEvents | undefined;
  private look: RollLook = {
    params: defaultPhotoDistortParams,
    overlay: [0, 0, 0, 0.1],
    reduceMotion: false,
  };
  private readonly painter = new RollPainter({
    ready: () => this.onReady(),
    failed: (error) => this.onFailed(error),
  });
  private readonly motion = new RollMotion();
  private readonly frames = new Frames((elapsed) => this.step(elapsed));
  private distortion: Distortion = { squash: 0, blur: 0 };
  private playing = false;
  private ready = false;
  private shown = false;
  private spaced = 0;
  private position = Number.NaN;
  private still = 0;
  private reveal = 0;

  constructor(private readonly lenis: () => Lenis | undefined) {}

  mount(host: HTMLElement) {
    this.painter.mount(host);
  }

  unmount() {
    this.frames.stop();
    cancelAnimationFrame(this.still);
    cancelAnimationFrame(this.reveal);
    this.still = 0;
    this.reveal = 0;
    this.ready = false;
    this.shown = false;
    this.painter.unmount();
  }

  listen(events: RollEvents) {
    this.events = events;
  }

  tune(look: RollLook) {
    this.look = look;
  }

  resize(width: number, height: number) {
    this.painter.resize(width, height);
    this.refresh();
  }

  play(playing: boolean) {
    this.playing = playing;
    this.refresh();
  }

  private onReady() {
    this.ready = true;
    this.refresh();
  }

  private onFailed(error: unknown) {
    this.ready = false;
    this.frames.stop();
    this.events?.failed(error);
  }

  private refresh() {
    if (!this.ready) {
      return;
    }

    if (this.playing) {
      cancelAnimationFrame(this.still);
      this.still = 0;
      this.frames.start();
      return;
    }

    this.frames.stop();
    this.still ||= requestAnimationFrame(() => {
      this.still = 0;
      this.present(this.respace(this.lenis()));
    });
  }

  private step(elapsed: number) {
    const lenis = this.lenis();

    lenis?.raf(performance.now());

    const scroll = this.respace(lenis);

    this.distortion = this.motion.step(
      scroll,
      PHOTO_COUNT * this.painter.spacing,
      Math.max(elapsed, MIN_STEP_S),
      this.look.params,
      this.look.reduceMotion,
    );
    this.present(scroll);
  }

  private respace(lenis: Lenis | undefined) {
    const { spacing } = this.painter;
    if (!lenis) {
      return 0;
    }

    if (this.spaced > 0 && this.spaced !== spacing) {
      const index = Math.round(lenis.animatedScroll / this.spaced);

      lenis.resize();
      lenis.scrollTo(index * spacing, { immediate: true, force: true, programmatic: false });
      this.motion.rebase(lenis.animatedScroll);
    }
    this.spaced = spacing;

    return lenis.animatedScroll;
  }

  private present(scroll: number) {
    const drawn = this.painter.paint({
      scroll,
      ...this.distortion,
      envelope: this.look.params.envelope,
      overlay: this.look.overlay,
    });

    this.report(scroll / this.painter.spacing);
    if (drawn && !this.shown) {
      this.shown = true;
      this.announce();
    }
  }

  private report(position: number) {
    if (this.position !== position) {
      this.position = position;
      this.events?.progress(position);
    }
  }

  private announce() {
    this.reveal = requestAnimationFrame(() => {
      this.reveal = requestAnimationFrame(() => {
        this.reveal = 0;
        this.events?.firstPhoto();
      });
    });
  }
}
