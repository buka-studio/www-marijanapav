import type { Columns, Turns } from '../core';

interface BodyOptions {
  hard(leaf: number): boolean;
  redraw(): void;
}

type Side = 'left' | 'right';

// held in the air on its own back and sides: turned about an upright axis that stands
// a share of a page out from the gutter. the turn in degrees, or any css angle
interface BookPose {
  turn: number | string;
  pivot?: number;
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
}

const SIDES: readonly Side[] = ['left', 'right'];

function createBody({ hard, redraw }: BodyOptions) {
  let el: HTMLElement | undefined;
  const halves = new Map<Side, HTMLElement>();
  const written = new Map<Side, string>();
  const borne = new Set<number>();

  function draw(turns: Turns, columns: Columns) {
    borne.clear();
    if (!el) return;
    const { active, leafCount, turned } = turns;
    const lofted = columns === 2 && el.hasAttribute('data-aloft');
    const last = leafCount - 1;
    const aloft = new Map(active.map((leaf) => [leaf.index, leaf.t]));
    const pile: Record<Side, Half> = {
      left: { boards: 0, leaves: 0, lid: false, swing: undefined },
      right: { boards: 0, leaves: 0, lid: false, swing: undefined },
    };
    let soft = 0;
    for (let index = 0; index <= last; index++) {
      const t = aloft.get(index);
      const cover = (index === 0 || index === last) && hard(index);
      if (!cover) soft++;
      if (cover && t !== undefined && t > 0 && t < 1) {
        if (index === 0) pile.left.swing = (1 - t) * 180;
        else pile.right.swing = -t * 180;
        if (lofted) borne.add(index);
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
      const { boards, leaves, lid, swing } = pile[side];
      const swung = swing !== undefined;
      const lies = !swung && boards + leaves > 0 && (side === 'right' || columns === 2);
      const share = lies ? leaves / Math.max(1, soft) : 0;
      const now = `${lies ? boards : 0} ${share.toFixed(4)} ${lid} ${swing?.toFixed(2)}`;
      if (written.get(side) === now) continue;
      written.set(side, now);
      el.style.setProperty(`--book-${side}-boards`, String(lies ? boards : 0));
      el.style.setProperty(`--book-${side}-leaves`, share.toFixed(4));
      half.toggleAttribute('data-lies', lies);
      half.toggleAttribute('data-lid', lies && lid);
      half.toggleAttribute('data-swung', swung && columns === 2);
      if (swung) half.style.setProperty('--book-swing', `${swing.toFixed(2)}deg`);
      else half.style.removeProperty('--book-swing');
    }
  }

  function bind(body: HTMLElement) {
    el = body;
    for (const side of SIDES) {
      const half = body.querySelector<HTMLElement>(
        `:scope > [data-name="book-half"][data-side="${side}"]`,
      );
      if (half) halves.set(side, half);
    }
    // taking off or landing mid-swing, the cover changes hands within the frame
    const watch = new MutationObserver(redraw);
    watch.observe(body, { attributes: true, attributeFilter: ['data-aloft'] });
    return () => {
      watch.disconnect();
      if (el !== body) return;
      el = undefined;
      halves.clear();
      written.clear();
      borne.clear();
    };
  }

  // in the air a swinging cover is the body's own, hinged in space: the pages leave it out
  const bears = (leaf: number) => borne.has(leaf);

  function pose(next: BookPose | null) {
    if (!el) return;
    el.toggleAttribute('data-aloft', next !== null);
    if (next === null) {
      el.style.removeProperty('--book-turn');
      el.style.removeProperty('--book-pivot');
      return;
    }
    for (const [name, value] of Object.entries(poseStyle(next))) el.style.setProperty(name, value);
  }

  return { draw, bind, bears, pose };
}

export { createBody, poseStyle };
export type { BookPose };
