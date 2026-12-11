import { HOME, type Columns, type Eye, type Turns } from '../core';
import { layPaper } from '../dom/paper';
import type { BookPaper } from '../paper';

interface CaseOptions {
  hard(leaf: number): boolean;
  // whether the pages' picture can hold a board swung this far, as it looks from there
  held(leaf: number, t: number, eye: Eye): boolean;
  redraw(): void;
  // a turn in the air is drawing the pages every frame
  turning(): boolean;
  paper(): BookPaper | undefined;
}

type Side = 'left' | 'right';

// held in the air on its own back and sides: turned about an upright axis that stands
// a share of a page out from the gutter. the turn in degrees, or any css angle
interface BookPose {
  turn: number | string;
  pivot?: number;
}

// where a book turned so is seen from: as styles.css works it out for a pose set in css
function eyeOf(turn: number, pivot: number, eye: number, depth: number): Eye {
  const out = eye + depth / 2;
  const angle = (turn * Math.PI) / 180;
  return { x: pivot - out * Math.sin(angle), z: out * Math.cos(angle) - depth / 2 };
}

const poseStyle = ({ turn, pivot = 0 }: BookPose) => ({
  '--book-turn': typeof turn === 'number' ? `${turn}deg` : turn,
  '--book-pivot': String(pivot),
});

interface Half {
  boards: number;
  leaves: number;
  lid: boolean;
  swing: number | undefined;
  ours: boolean;
}

const SIDES: readonly Side[] = ['left', 'right'];
// the eye is this long in gliding home once the book is down, and no nearer the paper than this
const SETTLE = 280;
const LOW = 0.02;

function createCase({ hard, held, redraw, turning, paper }: CaseOptions) {
  let el: HTMLElement | undefined;
  const halves = new Map<Side, HTMLElement>();
  const written = new Map<Side, string>();
  const borne = new Set<number>();
  let seen: Eye | undefined;
  let landed = 0;
  let stood = false;
  let posed: { turn: number; pivot: number } | undefined;
  let stance: { eye: number; depth: number } | undefined;

  const aloft = () => el?.hasAttribute('data-aloft') === true;

  const land = () => {
    if (aloft()) landed = 0;
    else {
      landed ||= performance.now();
      stance = undefined;
    }
  };

  // in the air the pages are seen from where the book is seen: what stands on them is drawn
  // as it looks from there. down, they are seen from home, and the eye glides back to it
  function eye(): Eye {
    if (el && aloft()) {
      const at = (name: string) =>
        Number.parseFloat(getComputedStyle(el!).getPropertyValue(name)) || 0;
      // posed from script, its turn is known: nothing is asked of the styles in the middle of a frame
      if (posed) stance ??= { eye: at('--book-eye'), depth: at('--book-depth') };
      const from = posed
        ? eyeOf(posed.turn, posed.pivot, stance!.eye, stance!.depth)
        : { x: at('--book-eye-x'), z: at('--book-eye-z') };
      seen = { x: from.x, z: Math.max(LOW, from.z) };
      return seen;
    }
    if (!seen) return HOME;
    const gone = (performance.now() - landed) / SETTLE;
    if (gone >= 1) {
      seen = undefined;
      return HOME;
    }
    const home = 1 - (1 - gone) ** 3;
    return { x: seen.x + (HOME.x - seen.x) * home, z: seen.z + (HOME.z - seen.z) * home };
  }

  // the pages are all on the side a cover's lining faces. seen from its outside it is over every
  // one of them, at any lean, and the case's own. seen from its lining the leaves that follow it
  // pass over it: it is the pages' to draw, while their picture can hold it
  function carries(index: number, t: number, from: Eye) {
    if (from.z <= LOW) return true;
    const faced = from.z * Math.cos(Math.PI * t) - from.x * Math.sin(Math.PI * t);
    return (index === 0 ? faced > 0 : faced < 0) || !held(index, t, from);
  }

  function draw(turns: Turns, columns: Columns) {
    borne.clear();
    stood = turns.active.length > 0;
    if (!el) return;
    const { active, leafCount, turned } = turns;
    const lofted = columns === 2 && aloft();
    let from: Eye | undefined;
    const last = leafCount - 1;
    const lifted = new Map(active.map((leaf) => [leaf.index, leaf.t]));
    const pile: Record<Side, Half> = {
      left: { boards: 0, leaves: 0, lid: false, swing: undefined, ours: false },
      right: { boards: 0, leaves: 0, lid: false, swing: undefined, ours: false },
    };
    let soft = 0;
    for (let index = 0; index <= last; index++) {
      const t = lifted.get(index);
      const cover = (index === 0 || index === last) && hard(index);
      if (!cover) soft++;
      if (cover && t !== undefined && t > 0 && t < 1) {
        const half = index === 0 ? pile.left : pile.right;
        half.swing = index === 0 ? (1 - t) * 180 : -t * 180;
        half.ours = lofted && carries(index, t, (from ??= eye()));
        if (half.ours) borne.add(index);
        continue;
      }
      const side: Side = (t ?? (index < turned ? 1 : 0)) >= 0.5 ? 'left' : 'right';
      if (!cover) pile[side].leaves++;
      else {
        pile[side].boards++;
        pile[side].lid ||= (index === 0) === (side === 'right');
      }
    }

    for (const side of SIDES) {
      const half = halves.get(side);
      if (!half) continue;
      const { boards, leaves, lid, swing, ours } = pile[side];
      const lies =
        swing === undefined && boards + leaves > 0 && (side === 'right' || columns === 2);
      const share = lies ? leaves / Math.max(1, soft) : 0;
      const swung = ours ? swing!.toFixed(2) : undefined;
      const now = `${lies ? boards : 0} ${share.toFixed(4)} ${lid} ${swung}`;
      if (written.get(side) === now) continue;
      written.set(side, now);
      el.style.setProperty(`--book-${side}-boards`, String(lies ? boards : 0));
      el.style.setProperty(`--book-${side}-leaves`, share.toFixed(4));
      half.toggleAttribute('data-lies', lies);
      half.toggleAttribute('data-lid', lies && lid);
      half.toggleAttribute('data-swung', ours);
      if (swung) half.style.setProperty('--book-swing', `${swung}deg`);
      else half.style.removeProperty('--book-swing');
    }
  }

  function bind(bound: HTMLElement) {
    el = bound;
    for (const side of SIDES) {
      const half = bound.querySelector<HTMLElement>(
        `:scope > [data-name="book-half"][data-side="${side}"]`,
      );
      if (half) halves.set(side, half);
    }
    // taking off or landing, what stands on the pages is drawn again within the frame
    const watch = new MutationObserver(() => {
      land();
      redraw();
    });
    watch.observe(bound, { attributes: true, attributeFilter: ['data-aloft'] });
    // the inside of its covers is pasted with the pages' paper
    const lining = paper();
    const unlined = lining && layPaper(bound, lining, '--book-lining');
    return () => {
      watch.disconnect();
      unlined?.();
      if (el !== bound) return;
      el = undefined;
      halves.clear();
      written.clear();
      borne.clear();
      seen = posed = stance = undefined;
      stood = false;
    };
  }

  // the pages leave out a cover the case is swinging itself
  const bears = (leaf: number) => borne.has(leaf);

  function pose(next: BookPose | null) {
    if (!el) return;
    el.toggleAttribute('data-aloft', next !== null);
    posed =
      next && typeof next.turn === 'number'
        ? { turn: next.turn, pivot: next.pivot ?? 0 }
        : undefined;
    if (next === null) {
      el.style.removeProperty('--book-turn');
      el.style.removeProperty('--book-pivot');
    } else {
      for (const [name, value] of Object.entries(poseStyle(next))) {
        el.style.setProperty(name, value);
      }
    }
    land();
    // what stands on the pages is seen from somewhere new: a turn in the air draws it anyway
    if (stood && !turning()) redraw();
  }

  return {
    get aloft() {
      return aloft();
    },
    draw,
    bind,
    bears,
    eye,
    pose,
  };
}

export { createCase, poseStyle };
export type { BookPose };
