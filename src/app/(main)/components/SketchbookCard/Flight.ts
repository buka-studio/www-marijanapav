import { clamp, inOutCubic, inOutSine, promptInOutCubic } from './easing';

const FLIGHT = 950;
const OPENS = 470;
const WAITS = 5;
const DIMS = { after: 180, over: 340 };
const SPINS = 0.68;
const RISE = 0.05;
const SLIDE = 520;
const LANDS = 120;
const LINGERS = 1.4;
const HELD = 4000;

export interface FlightOptions {
  from(): HTMLElement | null;
  ajar?(): number;
  // what the open will lift is made ready ahead of it
  ready(): void;
  open(): void;
  // 0 open at its front cover, 1 at its back: it shuts on the nearer
  read(): number;
  // the pages fall shut within this long
  shut(onto: 'front' | 'back', within: number): void;
  front(): void;
  // 0 shut on its front, 1 open, 2 shut on its back. live, a cover in the air counts as far as it leans
  lies(live?: boolean): number;
  columns(): 1 | 2;
  turning(): boolean;
  // held turned in the air, a share of a page from its gutter: null once it lies flat
  pose(pose: { turn: number; pivot: number } | null): void;
  away?(away: boolean): void;
}

interface Geometry {
  width: number;
  height: number;
  page: number;
  dx: number;
  dy: number;
  off: number;
  small: number;
  scrolled: number;
}

function prefersStill() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// carries the book between the card and the dialog, turning it once round on the way.
// the book has its own back and sides, so it turns open or shut
export default class Flight {
  private options: FlightOptions;

  private flyer?: HTMLElement;
  private scroller?: HTMLElement;
  private faders = new Set<HTMLElement>();

  private frame = 0;
  private lastFrameAt = 0;
  private at = 0;
  private heading: 1 | -1 = -1;
  private opened = false;
  private waits = false;
  private away = false;
  private framesLain = 0;
  private geometry?: Geometry;
  private hold?: Animation;
  private drawn = '';

  private lying = 0;
  private slide = { live: false, to: 0, gap: 0, at: 0 };
  private spin = { far: 0, near: 360 };
  private faceDown = false;

  constructor(options: FlightOptions) {
    this.options = options;
  }

  public out() {
    if (!this.away) this.reset();
    const angle = this.angle();
    this.heading = 1;
    if (this.at <= 0) this.spin = { far: 0, near: this.rested() };
    else this.aim('far', 0, angle);
    this.opened = false;
    this.waits = false;
    this.wake();
  }

  public back() {
    const angle = this.angle();
    this.heading = -1;
    const still = prefersStill();
    // shut on its back it flies home face down
    this.faceDown = !still && this.options.columns() === 2 && this.options.read() > 0.5;
    this.waits = !still;
    // waited for, it has that much longer to shut than the flight home alone would give it
    const lingers = this.waits ? LINGERS : 1;
    this.options.shut(this.faceDown ? 'back' : 'front', Math.max(0, this.at - LANDS) * lingers);
    this.aim('near', this.faceDown ? -180 : 360, angle);
    this.geometry = undefined;
    if (this.flyer && !still) {
      this.hold?.cancel();
      this.hold = this.flyer.animate([{}, {}], { duration: this.at + HELD });
    }
    this.wake();
  }

  public bind = (el: HTMLElement | null) => {
    if (!el) return undefined;
    this.flyer = el;
    this.scroller = el.closest<HTMLElement>('.sketchbook-card-scroller') ?? undefined;
    this.scroller?.addEventListener('scroll', this.wake, { passive: true });
    this.reset();
    window.addEventListener('resize', this.measureAgain);
    // built ahead of its first flight, it waits to be sent out
    if (this.heading === 1) this.wake();

    return () => {
      window.removeEventListener('resize', this.measureAgain);
      this.scroller?.removeEventListener('scroll', this.wake);
      this.home();
      this.hold = undefined;
      this.flyer = this.scroller = undefined;
    };
  };

  // shut away with the dialog, wherever it had got to it is home
  public home() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.say(false);
  }

  // shut it shows one cover: the half of its box the other would lie on is bare
  public shows(x: number) {
    const { flyer, options } = this;
    if (!flyer || options.columns() === 1) return true;
    const box = flyer.getBoundingClientRect();
    const across = (x - box.left) / box.width;
    const lies = options.lies(true);

    return lies < 1 ? across >= (1 - lies) / 2 : across <= (3 - lies) / 2;
  }

  public fade = (el: HTMLElement | null) => {
    if (!el) return undefined;
    this.faders.add(el);

    return () => {
      this.faders.delete(el);
    };
  };

  public wake = () => {
    if (this.frame !== 0 || !this.flyer) return;
    this.lastFrameAt = 0;
    this.frame = requestAnimationFrame(this.tick);
  };

  // home and unseen, it is as it was before it ever flew
  private reset() {
    this.at = 0;
    this.framesLain = 0;
    this.waits = false;
    this.lying = 0;
    this.slide = { live: false, to: 0, gap: 0, at: 0 };
    this.spin = { far: 0, near: this.rested() };
    this.faceDown = false;
    this.geometry = undefined;
    this.drawn = '';
    this.flyer?.style.removeProperty('opacity');
  }

  // the angle it leaves from: a hovered book has already begun its turn
  private rested() {
    return 360 + (prefersStill() ? 0 : (this.options.ajar?.() ?? 0));
  }

  private progress() {
    return clamp(this.at / FLIGHT);
  }

  // how much of its turn is left: on the way out it is round early, to open facing us
  private round() {
    const progress = this.progress();

    return this.heading === 1 ? promptInOutCubic(clamp(progress / SPINS)) : inOutCubic(progress);
  }

  private angle() {
    const { far, near } = this.spin;

    return far + (near - far) * (1 - this.round());
  }

  private aim(end: 'far' | 'near', to: number, now: number) {
    const part = 1 - this.round();
    const { far, near } = this.spin;
    if (end === 'far') {
      this.spin = { far: to, near: part > 0 ? to + (now - to) / part : to + near - far };
    } else {
      this.spin = { far: part < 1 ? (now - to * part) / (1 - part) : 0, near: to };
    }
  }

  // shut and edge-on, back cover up is front cover up turned half round: it lands on its front
  private turnFaceUp() {
    this.faceDown = false;
    this.spin = { far: this.spin.far - 180, near: this.spin.near - 180 };
    this.slide.gap = -this.slide.gap;
    this.options.front();
  }

  private say(away: boolean) {
    if (this.away === away) return;
    this.away = away;
    this.options.away?.(away);
  }

  private measure(): Geometry | undefined {
    const { flyer, options } = this;
    if (!flyer) return undefined;
    flyer.style.transform = 'none';
    this.drawn = '';
    const box = flyer.getBoundingClientRect();
    if (box.width === 0) return undefined;
    const from = options.from()?.getBoundingClientRect();

    return {
      width: box.width,
      height: box.height,
      page: box.width / options.columns(),
      dx: from ? from.left + from.width / 2 - (box.left + box.width / 2) : 0,
      dy: from ? from.top + from.height / 2 - (box.top + box.height / 2) : 0,
      off: box.left + box.width / 2 - document.documentElement.clientWidth / 2,
      small: from ? Math.min(1, from.height / box.height) : 0.5,
      scrolled: this.scroller?.scrollLeft ?? 0,
    };
  }

  private draw() {
    const { flyer, options, geometry: g, lying } = this;
    if (!flyer || !g) return;
    const progress = this.progress();
    const gone = inOutCubic(progress);
    const flying = progress < 1;

    const scale = g.small + (1 - g.small) * gone;
    const aside = ((g.width - g.page) / 2) * (1 - lying);
    const scrolled = (this.scroller?.scrollLeft ?? 0) - g.scrolled;
    const x =
      (g.dx + scrolled) * (1 - gone) -
      aside * scale -
      (g.off - scrolled) * gone * Math.abs(1 - lying);
    const y = g.dy * (1 - gone) - RISE * g.height * Math.sin(Math.PI * gone);
    const moved = flying || Math.abs(x) > 0.01;
    const placed = moved
      ? `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${scale.toFixed(4)})`
      : '';
    const turn = flying ? this.angle().toFixed(2) : '';
    const pivot = (g.width > g.page ? (1 - lying) / 2 : 0.5).toFixed(4);
    const dim = inOutSine(clamp((this.at - DIMS.after) / DIMS.over)).toFixed(3);

    const drawn = `${placed} ${turn} ${pivot} ${dim}`;
    if (drawn === this.drawn) return;
    this.drawn = drawn;
    flyer.style.transform = placed;
    flyer.style.opacity = '1';
    flyer.toggleAttribute('data-flying', flying);
    options.pose(flying ? { turn: Number(turn), pivot: Number(pivot) } : null);
    for (const el of this.faders) el.style.opacity = dim;
  }

  private tick = (now: number) => {
    const { flyer, options } = this;
    this.frame = 0;
    if (!flyer) return;

    const leaving = this.heading === 1;
    this.geometry ??= this.measure();
    if (!this.geometry) {
      // on its way out it is about to be laid out: at home it is not there to be measured
      if (leaving) this.frame = requestAnimationFrame(this.tick);
      return;
    }
    if (leaving && this.framesLain < WAITS) {
      if (this.framesLain === 0) options.ready();
      this.framesLain++;
      this.draw();
      this.frame = requestAnimationFrame(this.tick);
      return;
    }

    const passed = this.lastFrameAt === 0 ? 0 : Math.min(50, now - this.lastFrameAt);
    this.lastFrameAt = now;
    // it stays where it is until the cover it shuts on is over the top, and only then turns for home
    if (this.waits && options.lies(true) === (this.faceDown ? 2 : 0)) this.waits = false;
    if (prefersStill()) this.at = leaving ? FLIGHT : 0;
    else if (!this.waits) this.at = clamp(this.at + (leaving ? passed : -passed), 0, FLIGHT);

    if (leaving && !this.opened && this.at >= OPENS) {
      this.opened = true;
      options.open();
    }
    if (this.faceDown && !leaving && this.angle() <= -90) this.turnFaceUp();
    if (this.faceDown && leaving && this.at >= FLIGHT) this.faceDown = false;

    // in the dialog it slides to where its covers are headed; going home it follows them as they fall
    const live = !leaving && !this.waits;
    const lies = options.lies(live);
    if (live !== this.slide.live || (!live && lies !== this.slide.to)) {
      this.slide = { live, to: lies, gap: this.lying - lies, at: now };
    }
    this.slide.to = lies;
    const slid = prefersStill() ? 1 : clamp((now - this.slide.at) / SLIDE);
    this.lying = lies + this.slide.gap * (1 - inOutCubic(slid));

    this.draw();
    if (leaving) this.say(true);

    const turning = options.turning();
    const flying = leaving ? this.at < FLIGHT : this.at > 0 || turning;
    if (flying || turning || slid < 1) {
      this.frame = requestAnimationFrame(this.tick);
    } else if (!leaving) {
      this.say(false);
      this.hold?.finish();
    }
  };

  private measureAgain = () => {
    this.geometry = undefined;
    if (this.away) this.wake();
  };
}
