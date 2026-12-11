import {
  fold,
  HOME,
  keptUnder,
  leans,
  overRibbon,
  type Columns,
  type Eye,
  type Fold,
  type Point,
  type Side,
  type Strip,
  type Turns,
} from '../core';
import { quieten } from '../takeover';
import { createStripCanvas, type StripCanvas } from './strip';

interface PageElements {
  slot: HTMLElement;
  clip: HTMLElement;
  content: HTMLElement;
  shade: HTMLElement;
  cast: HTMLElement;
  shadow: HTMLElement;
}

interface Look {
  colour: string;
  sheen: number;
}

interface RendererOptions {
  page: (index: number) => PageElements | undefined;
  faces: (leaf: number) => { front: number; back: number };
  columns?: () => Columns;
  verso?: () => number;
  blanks?: () => readonly PageElements[];
  hard?: (leaf: number) => boolean;
  borne?: (leaf: number) => boolean;
  eye?: () => Eye;
  strip?: () => HTMLElement | undefined;
}

const SHADE_STRETCH = 120;
const CAST_STRETCH = 10;
const OVER = 'translate(100cqw,0) scaleX(-1)';
// a board is no longer than this from its hinge, overhang and all, in page widths
const BOARD = 1.1;

function createRenderer(options: RendererOptions) {
  let drawn = new Set<PageElements>();
  const standIns = new Map<number, PageElements>();

  function reset(page: PageElements) {
    page.slot.removeAttribute('data-turning');
    page.slot.removeAttribute('data-under');
    page.slot.removeAttribute('data-side');
    page.slot.removeAttribute('data-verso');
    page.slot.removeAttribute('data-hinged');
    page.slot.removeAttribute('data-kept');
    unboard(page);
    unswing(page);
    page.slot.style.zIndex = '';
    page.clip.style.transform = '';
    page.content.style.transform = '';
    page.shade.style.transform = '';
    page.shade.style.opacity = '';
    page.cast.style.transform = '';
    page.cast.style.opacity = '';
    page.cast.removeAttribute('data-fall');
    page.shadow.style.transform = '';
  }

  function rest(
    page: PageElements,
    side: 'left' | 'right',
    hinged: boolean,
    verso?: 'paper' | 'board',
  ) {
    page.slot.removeAttribute('data-turning');
    page.slot.setAttribute('data-under', '');
    page.slot.setAttribute('data-side', side);
    page.slot.toggleAttribute('data-hinged', hinged);
    page.slot.removeAttribute('data-kept');
    if (verso) page.slot.setAttribute('data-verso', verso);
    else page.slot.removeAttribute('data-verso');
    unswing(page);
    page.slot.style.zIndex = '';
    page.clip.style.transform = '';
    page.content.style.transform = verso ? OVER : '';
    page.shade.style.opacity = '';
    page.cast.style.opacity = '';
  }

  const boards = new Set<PageElements>();
  const looks = new Map<PageElements, Look>();

  function lookOf(page: PageElements) {
    const known = looks.get(page);
    if (known) return known;
    const style = getComputedStyle(page.content);
    const look: Look = {
      colour: style.getPropertyValue('--book-board'),
      sheen: Number.parseFloat(style.getPropertyValue('--book-cover-sheen')) || 0,
    };
    looks.set(page, look);
    return look;
  }

  function board(page: PageElements, cover: PageElements | undefined, side = false) {
    if (!cover) {
      unboard(page);
      return;
    }
    if (boards.has(page)) return;
    const face = side && page.content.hasAttribute('data-hard');
    const look = lookOf(face ? page : cover);
    boards.add(page);
    page.slot.style.setProperty('--book-board', look.colour);
    page.slot.setAttribute('data-board', face ? 'face' : '');
    page.slot.style.setProperty('--book-board-sheen', String(look.sheen));
  }

  function unboard(page: PageElements) {
    if (!boards.delete(page)) return;
    page.slot.style.removeProperty('--book-board');
    page.slot.style.removeProperty('--book-board-sheen');
    page.slot.removeAttribute('data-board');
  }

  const swung = new Set<PageElements>();

  function unswing(page: PageElements) {
    if (!swung.delete(page)) return;
    page.slot.style.removeProperty('--book-swing');
    page.slot.style.removeProperty('--book-swing-shade');
    page.slot.style.removeProperty('--book-swing-cast');
  }

  function lift(page: PageElements, mode: '' | 'hard', z: number, kept?: Side) {
    page.slot.setAttribute('data-turning', mode);
    page.slot.removeAttribute('data-under');
    page.slot.removeAttribute('data-side');
    page.slot.removeAttribute('data-verso');
    page.slot.removeAttribute('data-hinged');
    if (kept) page.slot.setAttribute('data-kept', kept);
    else page.slot.removeAttribute('data-kept');
    if (mode === '') {
      unboard(page);
      unswing(page);
    }
    page.slot.style.zIndex = String(z * 2);
  }

  const shown = new Map<HTMLElement, { cloth: StripCanvas; z: string; covered: boolean }>();

  function lay(strip: Strip, h: number, lone: boolean, z: number, covered: boolean) {
    const el = options.strip?.();
    const canvas = el?.querySelector('canvas');
    if (!el || !canvas) return undefined;
    if (strip.opacity <= 0 || strip.count < 2) return undefined;
    let written = shown.get(el);
    if (!written) {
      const cloth = createStripCanvas(canvas);
      if (!cloth) return undefined;
      written = { cloth, z: '', covered: false };
      shown.set(el, written);
      el.setAttribute('data-shown', '');
    }
    written.cloth.lay(strip, h, lone);
    const level = String(z);
    if (level !== written.z) el.style.zIndex = written.z = level;
    if (covered !== written.covered) {
      el.toggleAttribute('data-covered', covered);
      written.covered = covered;
    }
    return el;
  }

  function unlay(kept?: HTMLElement) {
    for (const [el, { cloth }] of shown) {
      if (el === kept) continue;
      cloth.release();
      el.removeAttribute('data-shown');
      el.removeAttribute('data-covered');
      el.style.zIndex = '';
      shown.delete(el);
    }
  }

  function shade(page: PageElements, at: Point, angle: number, strength: number) {
    page.shade.style.transform = `translate(${cqw(at.x)},${cqw(at.y)}) rotate(${rad(angle)}) scaleY(${SHADE_STRETCH})`;
    page.shade.style.opacity = strength.toFixed(3);
  }

  function shadeBeneath(page: PageElements, origin: Point, above: Fold | undefined) {
    if (above) {
      shade(
        page,
        { x: above.mid.x - origin.x, y: above.mid.y - origin.y },
        above.normal,
        curl(above.progress),
      );
    } else {
      page.shade.style.opacity = '0';
    }
  }

  function turn(
    page: PageElements,
    f: Fold,
    h: number,
    flap: boolean,
    z: number,
    kept: Side | undefined,
    fall: Fall = 'both',
  ) {
    lift(page, '', z, kept);

    const at = flap ? f.flap : f.flat;
    const rotation = flap ? f.flapRotation : 0;
    const cos = Math.cos(f.normal);
    const sin = Math.sin(f.normal);

    page.clip.style.transform = `translate(${cqw(f.mid.x)},${cqw(f.mid.y - h / 2)}) rotate(${rad(f.normal)})`;
    const dx = at.x - f.mid.x;
    const dy = at.y - f.mid.y;
    const placed = `translate(${cqw(cos * dx + sin * dy)},${cqw(-sin * dx + cos * dy + h / 2)}) rotate(${rad(rotation - f.normal)})`;
    page.content.style.transform = placed;

    if (flap) {
      const turnCos = Math.cos(rotation);
      const turnSin = Math.sin(rotation);
      const mx = f.mid.x - at.x;
      const my = f.mid.y - at.y;
      const height = curl(f.progress);
      shade(
        page,
        { x: turnCos * mx + turnSin * my, y: -turnSin * mx + turnCos * my },
        f.normal - rotation,
        height,
      );
      page.cast.style.transform = `translate(${cqw(-cos * f.mid.x - sin * f.mid.y)},${cqw(sin * f.mid.x - cos * f.mid.y + h / 2)}) rotate(${rad(-f.normal)})`;
      page.cast.style.opacity = height.toFixed(3);
      if (fall === 'both') page.cast.removeAttribute('data-fall');
      else if (page.cast.getAttribute('data-fall') !== fall)
        page.cast.setAttribute('data-fall', fall);
      page.shadow.style.transform = `translate(${cqw(at.x)},${cqw(at.y)}) rotate(${rad(rotation)}) scale(${CAST_STRETCH})`;
    } else {
      page.cast.style.opacity = '0';
    }
  }

  function swing(page: PageElements, t: number, back: boolean, eye: Eye, z: number, lone: boolean) {
    lift(page, 'hard', z);
    const angle = back ? (1 - t) * 180 : -t * 180;
    const seen = `translate(${cqw(eye.x)},0) perspective(${cqw(eye.z)}) translate(${cqw(-eye.x)},0)`;
    page.clip.style.transform = '';
    page.content.style.transform = `translate(0,50cqh) ${seen} rotateY(${angle.toFixed(3)}deg) translate(${back ? '-100cqw' : '0'},-50cqh)`;
    const dark = (0.22 * Math.sin(Math.PI * t)).toFixed(3);
    page.shade.style.transform = '';
    page.shade.style.opacity = dark;
    page.cast.style.opacity = '0';
    swung.add(page);
    page.slot.style.setProperty('--book-swing', `${seen} rotateY(${(-t * 180).toFixed(3)}deg)`);
    page.slot.style.setProperty('--book-swing-shade', dark);
    page.slot.style.setProperty('--book-swing-cast', lone ? '1' : '0');
  }

  function standIn(leaf: number): PageElements | undefined {
    const held = standIns.get(leaf);
    if (held) return held;
    const taken = new Set(standIns.values());
    const spare = options.blanks?.().find((blank) => !taken.has(blank));
    if (spare) standIns.set(leaf, spare);
    return spare;
  }

  const copies = new Map<PageElements, { of: HTMLElement; el: HTMLElement | undefined }>();

  function show(spare: PageElements, page?: PageElements) {
    const held = copies.get(spare);
    if (held?.of === page?.content) return;
    held?.el?.remove();
    copies.delete(spare);
    if (!page) return;
    const through =
      Number.parseFloat(getComputedStyle(spare.slot).getPropertyValue('--book-show-through')) || 0;
    let el: HTMLElement | undefined;
    if (through > 0) {
      el = page.content.cloneNode(true) as HTMLElement;
      el.setAttribute('data-name', 'book-page-copy');
      for (const name of ['data-slot', 'role', 'tabindex', 'aria-label', 'aria-roledescription'])
        el.removeAttribute(name);
      el.style.transform = '';
      el.querySelector(':scope > [data-name="book-page-shade"]')?.remove();
      quieten(el);
      spare.content.insertBefore(el, spare.content.firstChild);
    }
    copies.set(spare, { of: page.content, el });
  }

  function draw(turns: Turns, h: number, ribbon?: Strip) {
    const next = new Set<PageElements>();
    const lone = options.columns?.() === 1;
    const eye = options.eye?.() ?? HOME;
    let over = Infinity;
    const lies = (leaf: number, side: -1 | 1, z: number) => {
      if (ribbon && overRibbon(ribbon, leaf, side)) over = Math.min(over, z);
    };
    const { active, under } = turns;
    const folds = active.map((leaf) =>
      options.hard?.(leaf.index) ? undefined : fold(leaf.point, leaf.corner, h, leaf.from),
    );
    const borne = active.map((leaf) => options.borne?.(leaf.index) === true);
    const kept = keptUnder(active, (leaf) => options.hard?.(leaf) === true, eye);
    // the side a board in the air leans over: its soft edge would let the page under it show
    const hinged = { left: false, right: false };

    const last = turns.leafCount - 1;
    const frontCover =
      last >= 0 && options.hard?.(0) ? options.page(options.faces(0).front) : undefined;
    const end = last >= 0 ? options.faces(last) : undefined;
    const backCover =
      end && options.hard?.(last) ? options.page(end.back >= 0 ? end.back : end.front) : undefined;
    // read while nothing of this frame is written yet: after, it would restyle every page
    looks.clear();
    if (frontCover) lookOf(frontCover);
    if (backCover) lookOf(backCover);

    for (const [leaf, spare] of standIns) {
      if (active.some((item) => item.index === leaf)) continue;
      show(spare);
      standIns.delete(leaf);
    }

    for (let index = 0; index < active.length; index++) {
      const leaf = active[index]!;
      if (borne[index]) continue;
      const f = folds[index];
      const faces = options.faces(leaf.index);
      const front = options.page(faces.front);
      const back = faces.back >= 0 ? options.page(faces.back) : standIn(leaf.index);
      if (back && faces.back < 0) show(back, lone && f ? front : undefined);

      if (!f) {
        // the eye behind its front, the board is seen from its back, lying over to the left
        const turned = leans(leaf.t, eye) === 'left';
        const facing = turned ? back : front;
        const right = leaf.from === 'right';
        const lifted = right === turned;
        const z = right
          ? lifted
            ? 2000 + index
            : 1000 - index
          : lifted
            ? 3000 - index
            : 1000 + index;
        if (facing) {
          const lone = leaf.t > 0.5 ? under.left < 0 : under.right >= turns.leafCount;
          swing(facing, leaf.t, turned, eye, z, lone);
          board(
            facing,
            leaf.index === 0 ? frontCover : leaf.index === last ? backCover : undefined,
            true,
          );
          lies(leaf.index, right === lifted ? -1 : 1, z);
          hinged[turned ? 'left' : 'right'] = true;
          next.add(facing);
        }
        continue;
      }

      const right = f.from === 'right';
      const flat = right ? front : back;
      const flap = right ? back : front;
      const beside = folds[right ? index - 1 : index + 1];
      const ahead = beside?.from === f.from ? beside : undefined;
      if (flat) {
        turn(flat, f, h, false, right ? 1000 - index : 1000 + index, kept[index]);
        lies(leaf.index, right ? 1 : -1, right ? 1000 - index : 1000 + index);
        shadeBeneath(flat, f.flat, ahead);
        next.add(flat);
      }
      if (flap) {
        const across = right ? under.left >= 0 : under.right < turns.leafCount;
        const fall: Fall = ahead ? `air-${f.from}-${leaf.corner}` : across ? 'both' : f.from;
        turn(flap, f, h, true, right ? 2000 + index : 3000 - index, kept[index], fall);
        lies(leaf.index, right ? -1 : 1, right ? 2000 + index : 3000 - index);
        next.add(flap);
      }
    }

    const turned = under.left >= 0 ? options.faces(under.left) : undefined;
    const leftPage =
      turned && !(lone && (options.verso?.() ?? 0) <= 0)
        ? options.page(lone ? turned.front : turned.back)
        : undefined;
    const rightPage =
      under.right < turns.leafCount ? options.page(options.faces(under.right).front) : undefined;
    if (leftPage) {
      rest(
        leftPage,
        'left',
        hinged.left,
        lone ? (options.hard?.(under.left) ? 'board' : 'paper') : undefined,
      );
      board(
        leftPage,
        frontCover ?? (under.left === last ? backCover : undefined),
        !lone && (under.left === 0 || under.left === last),
      );
      const above = folds[0];
      if (above?.from === 'left') shadeBeneath(leftPage, { x: -1, y: 0 }, above);
      next.add(leftPage);
    }
    if (rightPage) {
      rest(rightPage, 'right', hinged.right);
      board(
        rightPage,
        backCover ?? (under.right === 0 ? frontCover : undefined),
        under.right === 0 || under.right === last,
      );
      const above = folds.at(-1);
      if (above?.from === 'right') shadeBeneath(rightPage, { x: 0, y: 0 }, above);
      next.add(rightPage);
    }

    for (const page of drawn) {
      if (!next.has(page)) reset(page);
    }
    drawn = next;

    const shut =
      leftPage && !lone
        ? !rightPage && under.left === last && !!backCover
        : !!rightPage && (under.right === 0 ? !!frontCover : rightPage === backCover);
    const aloft = Number.isFinite(over);
    unlay(ribbon ? lay(ribbon, h, lone, aloft ? over * 2 - 1 : 8000, shut && !aloft) : undefined);
  }

  function clear() {
    for (const page of drawn) reset(page);
    drawn = new Set();
    for (const spare of standIns.values()) show(spare);
    standIns.clear();
    unlay();
  }

  // the pages are a flat picture: what stands higher over them than the eye is lost to it
  const holds = (_leaf: number, t: number, eye: Eye) => eye.z > BOARD * Math.sin(Math.PI * t);

  // folded pages are the browser's to draw
  const ready = () => {};

  return { draw, holds, ready, clear };
}

function curl(progress: number) {
  return Math.sqrt(Math.max(0, Math.sin(Math.PI * progress)));
}

function cqw(value: number) {
  return `${(value * 100).toFixed(3)}cqw`;
}

function rad(value: number) {
  return `${value.toFixed(5)}rad`;
}

type Fall = 'both' | 'left' | 'right' | `air-${'left' | 'right'}-${'top' | 'bottom'}`;

type Renderer = ReturnType<typeof createRenderer>;

export { createRenderer };
export type { PageElements, Renderer, RendererOptions };
