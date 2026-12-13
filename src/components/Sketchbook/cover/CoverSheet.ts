import { whenIdle } from '~/src/util';

import { srgb } from './colour';
import { press } from './CoverPress';
import Lettering from './Lettering';
import { watchLight, type Light } from './light';
import { inkOf, sameLabel, sheetOf, type CoverLabel, type CoverLook } from './look';
import { bare, eased, MOST_WET, revealDefaults, unseen, type Reveal } from './reveal';

export type Dress = {
  look: CoverLook;
  label?: CoverLabel;
  reveal?: Reveal;
  wash?: unknown;
  dry?: boolean;
  late?: boolean;
};

type Print = { look: CoverLook; cut: string };
type Wash = { to: WebGLTexture; started?: number; print: Print };
// a wash's time is moved on by shown frames only: a stalled page uses none of it up
type Wet = { washes: Wash[]; under?: WebGLTexture; epoch: number; time: number; shown?: number };

const MOST_DENSE = 2;
const TALLEST = 1536;
const HOME: Light = { x: -0.5, y: -0.65 };
const UNSEEN = 0.015;
const IN_VIEW = 0.2;
const LONGEST_FRAME = 50;

const hung = new Set<CoverSheet>();

const begun = (wet: Wet, reveal: Reveal) => wet.time - unseen(reveal) * reveal.duration;

export default class CoverSheet {
  private canvas?: HTMLCanvasElement;
  private pen?: CanvasRenderingContext2D | null;
  private lettering = new Lettering(() => this.paint(false));

  private dressed?: Dress;
  private light: Light = HOME;
  private shone: Light = HOME;
  private grid = { width: 0, height: 0 };
  private page = { left: 0, top: 0, width: 0, height: 0 };
  private painted = false;
  private arrived = false;
  private printed?: Print;
  private inView = false;
  private wet?: Wet;
  private frame = 0;
  private unwatch?: () => void;
  private unwait?: () => void;

  public bind = (canvas: HTMLCanvasElement | null) => {
    if (!canvas) return;
    this.canvas = canvas;
    this.pen = canvas.getContext('2d', { alpha: false });
    hung.add(this);
    const resize = new ResizeObserver(([entry]) => this.fit(entry!));
    resize.observe(canvas);
    const sight = new IntersectionObserver(this.sighted, { threshold: IN_VIEW });
    sight.observe(canvas);
    this.watch();

    return () => {
      hung.delete(this);
      resize.disconnect();
      sight.disconnect();
      this.settle();
      this.arrive(false);
      this.canvas = undefined;
      this.pen = undefined;
      this.painted = false;
      this.printed = undefined;
      this.grid = { width: 0, height: 0 };
      this.watch();
    };
  };

  public dress(next: Dress) {
    const before = this.dressed;
    const relettered = !sameLabel(next.label, before?.label);
    this.dressed = next;
    const worn =
      !!before &&
      !relettered &&
      next.look.key === before.look.key &&
      next.reveal === before.reveal &&
      next.wash === before.wash &&
      next.dry === before.dry &&
      next.late === before.late;
    if (worn) return;
    if (relettered) this.lettering.fade();
    this.watch();
    this.paint(!!before && next.wash !== before.wash);
  }

  private watch() {
    const laid = this.grid.width > 0 && this.grid.height > 0;
    const follows = !!this.canvas && laid && (this.dressed?.look.dials.follow ?? 0) > 0;
    if (follows === !!this.unwatch) return;
    if (!follows) {
      this.unwatch?.();
      this.unwatch = undefined;
      this.light = HOME;
      return;
    }
    this.unwatch = watchLight((light) => {
      this.light = light;
      const follow = this.dressed?.look.dials.follow ?? 0;
      const moved = Math.hypot(light.x - this.shone.x, light.y - this.shone.y);
      if (this.painted && !this.wet && follow * moved >= UNSEEN) this.paint(false);
    });
  }

  private sighted = (entries: IntersectionObserverEntry[]) => {
    this.inView = entries.at(-1)!.isIntersecting;
    if (this.inView && this.unwait && !this.dressed?.late) this.paint(false);
    const wet = this.wet;
    const waiting = wet?.washes[0];
    if (!this.inView || !wet || !waiting || waiting.started !== undefined) return;
    waiting.started = begun(wet, this.dressed?.reveal ?? revealDefaults);
    this.frame = requestAnimationFrame(this.step);
  };

  private fit(entry: ResizeObserverEntry) {
    const canvas = this.canvas;
    if (!canvas) return;
    const { inlineSize, blockSize } = entry.contentBoxSize[0]!;
    const dense = Math.min(
      window.devicePixelRatio || 1,
      MOST_DENSE,
      TALLEST / Math.max(1, blockSize),
    );
    const width = Math.round(inlineSize * dense);
    const height = Math.round(blockSize * dense);
    if (width === this.grid.width && height === this.grid.height) return;
    this.grid = { width, height };
    this.watch();
    const style = getComputedStyle(canvas);
    const past = (edge: string) => Math.max(0, -Number.parseFloat(edge) || 0) * dense;
    const left = past(style.left);
    const top = past(style.top);
    this.page = {
      left,
      top,
      width: width - left - past(style.right),
      height: height - top - past(style.bottom),
    };
    canvas.width = width;
    canvas.height = height;
    this.lettering.fade();
    if (this.wet && !this.wet.under) this.arrive(false);
    this.painted = false;
    this.printed = undefined;
    this.paint(false);
  }

  private arrive(arrived: boolean) {
    this.arrived = arrived;
    this.canvas?.toggleAttribute('data-arrived', arrived);
  }

  private pause() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.unwait?.();
    this.unwait = undefined;
  }

  private settle() {
    this.pause();
    const wet = this.wet;
    if (!wet) return;
    press.drop(wet.under, wet.epoch);
    for (const wash of wet.washes) press.drop(wash.to, wet.epoch);
    this.wet = undefined;
  }

  private paint(changed: boolean, due = false) {
    const { canvas, pen, dressed } = this;
    const { width, height } = this.grid;
    if (!canvas || !pen || !dressed || width === 0 || height === 0) return;
    const { look, reveal = revealDefaults, late } = dressed;
    this.lettering.write(canvas, dressed.label, this.grid, this.page);
    const print = { look, cut: `${width}x${height} ${this.lettering.set}` };

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const shown = (canvas.checkVisibility?.({ visibilityProperty: true }) ?? true) && !late;
    const hurried = shown && this.inView;
    const arriving = !this.arrived && !dressed.dry;
    const changing = changed && this.painted && this.inView;
    const sweeps = shown && (arriving || changing) && !still && reveal.duration > 0;

    const twin = sweeps ? undefined : this.twin(print);
    if (twin) {
      this.settle();
      pen.drawImage(twin, 0, 0);
      this.show(print);
      return;
    }
    if (!hurried && !due) {
      this.settle();
      if (!this.painted) this.plain(sweeps && arriving);
      this.unwait = whenIdle(() => this.paint(false, true));
      return;
    }

    const wet = sweeps && !arriving && this.wet?.epoch === press.epoch ? this.wet : undefined;
    if (wet) this.pause();
    else this.settle();
    const order = {
      look,
      width,
      height,
      light: this.light,
      stamp: this.lettering.stamp,
      lettered: this.lettering.version,
    };
    const sheet = sweeps ? press.sheet(width, height) : undefined;
    const to = press.paint(order, sheet);
    this.shone = this.light;
    if (!to) {
      press.drop(sheet, press.epoch);
      this.settle();
      this.plain();
      return;
    }
    if (!sweeps) {
      press.show(pen, { coats: [{ to, progress: 1 }], width, height, reveal });
      this.show(print);
      return;
    }
    this.printed = undefined;
    const soaked: Wet = wet ?? {
      washes: [],
      under: arriving ? undefined : press.sheet(width, height, canvas),
      epoch: press.epoch,
      time: 0,
    };
    soaked.washes.push({ to, started: this.inView ? begun(soaked, reveal) : undefined, print });
    this.wet = soaked;
    this.step(performance.now());
  }

  private show(print: Print) {
    this.painted = true;
    this.arrive(true);
    this.printed = print;
  }

  private twin(print: Print) {
    if (print.look.dials.follow > 0) return undefined;
    for (const other of hung) {
      const { printed } = other;
      if (other !== this && printed?.look.key === print.look.key && printed.cut === print.cut) {
        return other.canvas;
      }
    }
    return undefined;
  }

  private step = (now: number) => {
    const { pen, wet, dressed } = this;
    if (!pen || !wet || !dressed) return;
    if (wet.epoch !== press.epoch) {
      this.wet = undefined;
      this.paint(false);
      return;
    }
    const { width, height } = this.grid;
    const reveal = dressed.reveal ?? revealDefaults;
    const { washes } = wet;
    if (wet.shown !== undefined) {
      wet.time += Math.min(Math.max(0, now - wet.shown), LONGEST_FRAME);
    }
    wet.shown = now;
    const share = ({ started }: Wash) =>
      started === undefined ? 0 : (wet.time - started) / reveal.duration;
    while (washes.length > 1 && (share(washes[0]!) >= 1 || washes.length > MOST_WET)) {
      press.drop(wet.under, wet.epoch);
      wet.under = washes.shift()!.to;
    }
    const coats = washes.map((wash) => ({
      to: wash.to,
      progress: eased(share(wash), reveal.ease),
    }));
    press.show(pen, { coats, under: wet.under, width, height, reveal });
    const last = washes.at(-1)!;
    if (last.started === undefined) {
      wet.shown = undefined;
      return;
    }
    this.painted = true;
    this.arrive(true);
    if (share(last) < 1) {
      this.frame = requestAnimationFrame(this.step);
      return;
    }
    this.settle();
    this.show(last.print);
  };

  private plain(unwashed = false) {
    const { pen, dressed } = this;
    if (!pen || !dressed) return;
    const { width, height } = this.grid;
    const tone = (of: string) => (unwashed ? bare(srgb(of)) : of);
    pen.fillStyle = tone(sheetOf(dressed.look));
    pen.fillRect(0, 0, width, height);
    this.painted = true;
    this.printed = undefined;
    const letters = this.lettering.stamp;
    if (!letters) return;

    const inked = document.createElement('canvas');
    inked.width = width;
    inked.height = height;
    const ink = inked.getContext('2d')!;
    ink.drawImage(letters, 0, 0);
    ink.globalCompositeOperation = 'source-in';
    ink.fillStyle = tone(inkOf(dressed.look));
    ink.fillRect(0, 0, width, height);
    pen.globalAlpha = 0.5;
    pen.drawImage(inked, 0, 0);
    pen.globalAlpha = 1;
  }
}
