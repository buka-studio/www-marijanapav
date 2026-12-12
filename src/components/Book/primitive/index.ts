import {
  announce,
  createChange,
  createController,
  css,
  definePrimitive,
  direct,
  live,
  prepareAnnouncements,
} from '@ui-sdk/core';

import {
  createTurns,
  facesOf,
  leafCount,
  pageFor,
  sideOf,
  turnedFor,
  turnLimit,
  type Columns,
  type Ribbon,
} from '../core';
import type { BookPagePicture } from '../picture';
import type { BookRenderer } from '../renderer';
import { createCase, poseStyle, type BookPose } from './case';
import { createEngine } from './engine';
import { createGestures } from './gestures';
import { createHost } from './host';
import { createLamp } from './lamp';
import { createRibbonKeeper } from './ribbon';
import { createScene, development, locate, reducedMotion } from './scene';
import { createScroller } from './scroller';
import {
  canTurn,
  closedOf,
  describe,
  labelsOf,
  pagesAt,
  pagesInView,
  placeAt,
  ribbonAt,
  ribbonHere,
  within,
  type BookActions,
  type BookBlockState,
  type BookController,
  type BookOptions,
  type BookPageState,
  type BookReason,
  type BookRibbonMarkState,
  type BookRibbonState,
  type BookRootState,
  type BookState,
  type BookStepState,
  type MarkDetails,
  type StepDetails,
} from './state';
import { createTextures } from './textures';
import { createWheel } from './wheel';

const listening = new WeakMap<object, Set<() => void>>();

function tell(controller: unknown) {
  const listeners =
    typeof controller === 'object' && controller !== null ? listening.get(controller) : undefined;
  for (const listener of Array.from(listeners ?? [])) listener();
}

function createBookController(): BookController {
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  const controller = new Proxy(createController<BookController>(), {
    get: (target, key) => (key === 'subscribe' ? subscribe : Reflect.get(target, key)),
  });
  listening.set(controller, listeners);
  return controller;
}

const stepAttrs = (disabled: boolean, id: string) => ({
  type: 'button',
  'aria-controls': `${id}-block`,
  'aria-disabled': disabled ? 'true' : undefined,
  'data-disabled': disabled ? '' : undefined,
});

const LEAVES = 12;
const NEAR = 6;
const LEFT = 1e-3;

type Kept = { live: boolean; peeking: boolean; letDown: readonly BookRenderer[] };

const book = /* @__PURE__ */ definePrimitive({
  name: 'book',
  options: {
    page: 'number',
    defaultPage: 'number',
    onPageChange: 'callback',
    onPageChangeComplete: 'callback',
    pageCount: 'number',
    layout: 'string',
    drag: 'boolean',
    wheel: 'boolean',
    maxLeaves: 'number',
    turnBack: 'string',
    renderer: 'value',
    paper: 'value',
    labels: 'value',
    bookmark: 'number',
    defaultBookmark: 'number',
    onBookmarkChange: 'callback',
    controller: 'value',
  },
  state: (options: BookOptions): BookState & Kept => ({
    page: within(options.defaultPage ?? 1, options.pageCount ?? null),
    pageCount: options.pageCount ?? null,
    layout: options.layout ?? 'auto',
    columns: options.layout === 'single' ? 1 : 2,
    drag: options.drag ?? true,
    renderer: options.renderer,
    paper: options.paper,
    labels: labelsOf(options),
    bookmark: options.defaultBookmark ?? null,
    turning: false,
    dragging: false,
    live: false,
    peeking: false,
    letDown: [],
  }),
  live: ['turning', 'dragging', 'live', 'peeking'],
  controlled: ['page', 'bookmark'],
  sync: (options) => ({
    layout: options.layout ?? 'auto',
    drag: options.drag ?? true,
    renderer: options.renderer,
    paper: options.paper,
    labels: labelsOf(options),
    ...(options.page === undefined
      ? {}
      : { page: within(options.page, options.pageCount ?? null) }),
    ...(options.bookmark === undefined ? {} : { bookmark: options.bookmark }),
  }),
  api: (context) => {
    const { store } = context;
    const change = createChange(context);
    const scene = createScene();
    const textures = createTextures();
    const state = () => store.get();
    let landed = state().page;
    let atOnce = false;
    let hurry: number | undefined;

    const hard = (leaf: number) => {
      const { columns, pageCount } = state();
      const faces = facesOf(leaf, columns, pageCount ?? 0);
      return (
        scene.papers.get(faces.front)?.hasAttribute('data-hard') === true ||
        scene.papers.get(faces.back)?.hasAttribute('data-hard') === true
      );
    };

    const turnBack = () => (context.options().turnBack === 'reverse' ? 'reverse' : 'mirror');
    const maxLeaves = () => {
      const asked = context.options().maxLeaves;
      return typeof asked === 'number' && Number.isFinite(asked)
        ? Math.min(LEAVES, Math.max(2, Math.round(asked)))
        : LEAVES;
    };

    const boards = createCase({
      hard,
      held: (leaf, t, eye) => host.holds(leaf, t, eye),
      redraw: () => draw(),
      turning: () => engine.running,
      paper: () => state().paper,
    });

    const draw = () => {
      const { turns } = scene;
      if (!turns) return;
      boards.draw(turns, state().columns);
      if (!host.drawer) return;
      if (turns.active.length > 0) host.uncover();
      host.drawer.draw(turns, scene.aspect, ribbon.strip);
      ribbon.place();
      lamp.follow(turns.active.length > 0);
    };

    const complete = () => {
      const { page } = state();
      if (page === landed) return;
      landed = page;
      context.options().onPageChangeComplete?.(page);
    };

    const engine = createEngine({
      step: (time) => {
        const { turns } = scene;
        if (!turns) return undefined;
        const lifting = gestures.peek.lift(time);
        gestures.follow(time);
        const moving = turns.step(time);
        const swaying = ribbon.sway(time);
        draw();
        const turning = moving || lifting || gestures.held;
        return { turning, moving: turning || swaying };
      },
      rouse: () => ribbon.rouse(),
      turning: (is) => {
        if (state().turning !== is) store.set({ turning: is });
      },
      landed: () => complete(),
    });
    const { wake } = engine;

    const sew = () => {
      const { pageCount, columns } = state();
      const leaves = leafCount(pageCount ?? 0, columns);
      let first = 0;
      let last = leaves - 1;
      while (first < last && hard(first)) first++;
      while (last > first && hard(last)) last--;
      const middle = (first + last + 1) / 2;
      for (const [index, paper] of scene.papers) {
        const leaf = index >> 1;
        const atTheMiddle = index % 2 === 1 ? leaf === middle - 1 : leaf === middle;
        paper.toggleAttribute('data-sewn', columns === 2 && atTheMiddle);
      }
    };

    const arrange = () => {
      const { turns } = scene;
      if (!turns) return;
      gestures.peek.take();
      sew();
      const { page, pageCount, columns } = state();
      const count = pageCount ?? 0;
      turns.setLeaves(
        leafCount(count, columns),
        turnLimit(count, columns),
        turnedFor(page, columns),
      );
      turns.setAspect(scene.aspect);
      draw();
      ribbon.settle();
    };

    const follow = () => {
      const { turns } = scene;
      if (!turns) return;
      const { page, columns } = state();
      const turned = turnedFor(page, columns);
      if (turned === turns.turned) return;
      if (atOnce || reducedMotion()) {
        gestures.peek.take();
        turns.jump(turned);
        draw();
        ribbon.settle();
        complete();
        return;
      }
      gestures.peek.drop();
      turns.setTurnBack(turnBack());
      turns.setMaxActive(maxLeaves());
      turns.turnTo(turned, performance.now(), gestures.heading, hurry);
      wake();
    };

    const keepFocus = () => {
      const el = scene.el;
      const focused = el?.ownerDocument.activeElement;
      if (!el || !focused || focused === el || !el.contains(focused)) return;
      const { page, columns } = state();
      for (const [index, paper] of scene.papers) {
        if (paper.contains(focused) && sideOf(index, page, columns) === undefined) {
          el.focus({ preventScroll: true });
          return;
        }
      }
    };

    let showing = pagesInView(state());
    const inView = () => {
      const now = pagesInView(state());
      if (now.join() !== showing.join()) showing = now;
      return showing;
    };

    let held = context.options().controller;
    const later = (controller: unknown) => {
      if (controller) queueMicrotask(() => tell(controller));
    };
    later(held);
    context.onOptions(({ controller }) => {
      if (controller === held) return;
      later(held);
      later(controller);
      held = controller;
    });
    context.onDestroy(() => later(held));

    const watching = new Set<() => void>();
    const changed = () => {
      for (const listener of Array.from(watching)) listener();
      tell(held);
    };

    let counting = false;
    let seen = state();
    context.onDestroy(
      store.subscribe(() => {
        if (counting) return;
        const now = state();
        const previous = seen;
        seen = now;
        const doc = scene.el?.ownerDocument;
        if (
          now.page !== previous.page ||
          now.pageCount !== previous.pageCount ||
          now.columns !== previous.columns
        ) {
          scroller.settle(atOnce);
        }
        if (now.pageCount !== previous.pageCount || now.columns !== previous.columns) {
          arrange();
        } else if (now.page !== previous.page) {
          keepFocus();
          follow();
          if (doc) announce(describe(now), { doc });
        }
        if (now.bookmark !== previous.bookmark) {
          const gap = ribbonAt(now);
          ribbon.moved();
          if (doc && gap !== null) announce(now.labels.ribbonMoved(placeAt(gap, now)), { doc });
        }
        if (
          now.page !== previous.page ||
          now.pageCount !== previous.pageCount ||
          now.columns !== previous.columns ||
          now.bookmark !== previous.bookmark
        ) {
          changed();
        }
      }),
    );

    const go = (turned: number, { reason = 'imperative', event, ...pace }: StepDetails = {}) => {
      const { page, pageCount, columns } = state();
      const limit = pageCount === null ? Infinity : turnLimit(pageCount, columns);
      const target = pageFor(Math.min(limit, Math.max(0, Math.round(turned))), columns);
      if (turnedFor(target, columns) === turnedFor(page, columns)) {
        queueMicrotask(follow);
        return false;
      }
      atOnce = pace.instant === true;
      hurry = pace.within;
      let changed = false;
      try {
        changed = change('page', target, { reason, event });
      } finally {
        atOnce = false;
        hurry = undefined;
      }
      if (!changed || state().page !== target) queueMicrotask(follow);
      return changed;
    };

    const step = (by: number, details?: StepDetails) => {
      const { page, columns } = state();
      return go(turnedFor(page, columns) + by, details);
    };

    const last = (details?: StepDetails) => {
      const { pageCount, columns } = state();
      return go(turnLimit(pageCount ?? 0, columns), details);
    };

    const setBookmark = (page: number, { reason = 'imperative', event }: MarkDetails = {}) => {
      const now = state();
      const target = pageFor(turnedFor(Math.max(1, Math.floor(page)), now.columns), now.columns);
      if (target === now.bookmark) return false;
      const gap = ribbonAt({ ...now, bookmark: target });
      const plain = (page: number) =>
        scene.papers.get(page - 1)?.hasAttribute('data-unmarkable') === true;
      if (gap !== null && pagesAt(gap, now).some(plain)) return false;
      return change('bookmark', target, { reason, event });
    };

    const goToBookmark = (details?: StepDetails) => {
      const gap = ribbonAt(state());
      return gap === null ? false : go(gap, details);
    };

    const readyBookmark = () => {
      const { turns } = scene;
      const gap = ribbonAt(state());
      if (!turns || gap === null) return;
      const { columns, pageCount } = state();
      const faces = (leaf: number) => facesOf(leaf, columns, pageCount ?? 0);
      host.drawer?.ready([
        ...turns.lifts(gap).flatMap((leaf) => [faces(leaf).front, faces(leaf).back]),
        faces(gap - 1).back,
        faces(gap).front,
      ]);
    };

    const lie = (live = false) => {
      const { turns } = scene;
      const now = state();
      if (!turns) {
        const shut = closedOf(now);
        return shut === 'front' ? 0 : shut === 'back' ? 2 : 1;
      }
      const last = turns.leafCount - 1;
      const gone = (index: number) => {
        const leaf = turns.active.find((leaf) => leaf.index === index);
        if (!leaf || leaf.held) return index < turns.turned ? 1 : 0;
        if (!live) return Math.abs(leaf.t + leaf.target - 1) > LEFT ? leaf.target : 1 - leaf.target;
        const leans = Math.cos(Math.PI * leaf.t);
        return index === 0 ? Math.max(0, -leans) : 1 - Math.max(0, leans);
      };
      return last < 0 ? 0 : gone(0) + (now.columns === 2 && last > 0 ? gone(last) : 0);
    };

    const where = (event: PointerEvent) => locate(scene, state().columns, event);

    const ribbon = createRibbonKeeper({
      scene,
      state,
      locate: where,
      wake,
      peeking: () => gestures.peeking,
      seen: () => host.presents,
      onDestroy: context.onDestroy,
    });

    const scroller = createScroller({ state });

    const gestures = createGestures({
      scene,
      scroller,
      state,
      turnBack,
      hard,
      locate: where,
      wake,
      say: (what, is) => {
        if (state()[what] !== is) store.set({ [what]: is });
      },
      land: (turned, event) => go(turned, { reason: 'drag', event }),
      restore: () => queueMicrotask(follow),
      onDestroy: context.onDestroy,
    });

    const wheel = createWheel({
      takes: () => context.options().wheel === true && scene.turns !== undefined,
      busy: () => gestures.held || boards.aloft,
      scrolls: scroller.reaches,
      turn: (side, event) => {
        if (scroller.reaches(side)) scroller.show(side);
        else step(side === 'right' ? 1 : -1, { reason: 'wheel', event });
      },
    });

    const host = createHost({
      scene,
      state,
      hard,
      borne: boards.bears,
      eye: boards.eye,
      picture: (page) => pictured.get(page)?.(),
      refresh: () => {
        ribbon.dress();
        draw();
        ribbon.settle();
      },
      still: () => {
        ribbon.sway(performance.now());
        draw();
      },
      showing: () => ribbon.settle(),
      letDown: (renderer) => {
        const { letDown } = state();
        if (!letDown.includes(renderer)) store.set({ letDown: [...letDown, renderer] });
      },
    });

    const lamp = createLamp({ scene, state, folding: () => host.folding });

    const measure = () => {
      const { el, turns } = scene;
      if (!el || el.getClientRects().length === 0) return;
      const style = getComputedStyle(el);
      const columns: Columns = style.getPropertyValue('--book-columns').trim() === '1' ? 1 : 2;
      scene.verso = Math.min(
        1,
        Math.max(0, Number.parseFloat(style.getPropertyValue('--book-verso')) || 0),
      );
      const width = Number.parseFloat(style.width) || el.offsetWidth;
      const height = Number.parseFloat(style.height) || el.offsetHeight;
      if (width > 0) scene.aspect = height / (width / columns);
      scene.across = el.clientWidth;
      textures.bake(el, width / columns);
      lamp.resize();
      ribbon.dress();
      if (columns !== state().columns) {
        store.set({ columns });
      } else {
        turns?.setAspect(scene.aspect);
        draw();
        ribbon.settle();
      }
    };

    const bindBlock = (el: HTMLElement) => {
      scene.el = el;
      scene.turns = createTurns({ leafCount: 0, stiff: hard, maxActive: maxLeaves() });
      host.arrived();

      const resize = new ResizeObserver(measure);
      resize.observe(el);
      const unlit = lamp.bind(el);
      measure();
      arrange();
      const unscrolled = scroller.bind(el);
      el.addEventListener('touchstart', gestures.touch, { passive: true });
      el.addEventListener('touchmove', gestures.swipe, { passive: false });
      const rolled = scroller.el ?? el;
      rolled.addEventListener('wheel', wheel.roll, { passive: false });
      store.set({ live: true });

      return () => {
        resize.disconnect();
        unlit();
        unscrolled?.();
        el.removeEventListener('touchstart', gestures.touch);
        el.removeEventListener('touchmove', gestures.swipe);
        rolled.removeEventListener('wheel', wheel.roll);
        wheel.reset();
        textures.clear();
        host.left();
        gestures.reset();
        engine.stop();
        store.set({ live: false, dragging: false, turning: false });
        scene.el = scene.turns = undefined;
        complete();
      };
    };

    const bound = new Map<HTMLElement, () => number>();
    const pictured = new Map<HTMLElement, () => BookPagePicture | undefined>();

    const bindPage = (
      el: HTMLElement,
      place: () => number,
      picture: () => BookPagePicture | undefined,
    ) => {
      bound.set(el, place);
      pictured.set(el, picture);
      const index = place();
      if (!scene.papers.has(index)) {
        scene.papers.set(index, el);
        sew();
        draw();
      }
      return () => {
        bound.delete(el);
        pictured.delete(el);
        for (const [at, paper] of scene.papers) {
          if (paper === el) scene.papers.delete(at);
        }
      };
    };

    let miscounted: string | undefined;
    let doubled: number | undefined;

    const shelve = () => {
      const next = new Map<number, HTMLElement>();
      let twice: number | undefined;
      for (const [el, place] of bound) {
        const index = place();
        if (next.has(index)) twice ??= index;
        next.set(index, el);
      }
      if (development() && twice !== undefined && twice !== doubled) {
        console.error(
          `book: two pages have the same place, page ${twice + 1}. Each <BookPage> must be a child of <BookBlock> in its own right: a component that renders several gives them all one place.`,
        );
      }
      doubled = twice;
      let moved = next.size !== scene.papers.size;
      for (const [index, el] of next) moved ||= scene.papers.get(index) !== el;
      if (!moved) return false;
      scene.papers.clear();
      for (const [index, el] of next) scene.papers.set(index, el);
      return true;
    };

    context.onDestroy(() => {
      if (engine.running) engine.stop();
    });

    return {
      setPage: (page: number, details?: StepDetails) =>
        go(turnedFor(Math.max(1, Math.floor(page)), state().columns), details),
      next: (details?: StepDetails) => step(1, details),
      previous: (details?: StepDetails) => step(-1, details),
      first: (details?: StepDetails) => go(0, details),
      last,
      getElement: () => scene.el,
      getPage: () => state().page,
      getPages: inView,
      getPageCount: () => state().pageCount,
      getColumns: () => state().columns,
      getBookmark: () => state().bookmark,
      getLie: lie,
      isTurning: () => state().turning,
      readyBookmark,
      setPose: boards.pose,
      canGoPrevious: () => canTurn(state(), -1),
      canGoNext: () => canTurn(state(), 1),
      subscribe: (listener: () => void) => {
        watching.add(listener);
        return () => {
          watching.delete(listener);
        };
      },
      setBookmark,
      goToBookmark,
      internal: {
        bindBlock,
        bindPage,
        bindCase: (el: HTMLElement) => {
          const unbound = boards.bind(el);
          draw();
          return unbound;
        },
        bindCanvas: host.bindCanvas,
        keep: host.keep,
        bindRibbon: ribbon.bind,
        tug: ribbon.tug,
        press: gestures.press,
        hover: gestures.hover,
        leave: gestures.leave,
        key: (event: KeyboardEvent, el: HTMLElement | undefined) => {
          if (event.target !== el || event.defaultPrevented) return;
          if (event.altKey || event.ctrlKey || event.metaKey) return;
          const details = { reason: 'step-key' as const, event };
          const arrow = (side: 'left' | 'right') => () => {
            if (scroller.reaches(side)) scroller.show(side);
            else step(side === 'right' ? 1 : -1, details);
          };
          const turn =
            event.key === 'ArrowRight'
              ? arrow('right')
              : event.key === 'ArrowLeft'
                ? arrow('left')
                : event.key === 'PageDown'
                  ? () => step(1, details)
                  : event.key === 'PageUp'
                    ? () => step(-1, details)
                    : event.key === 'Home'
                      ? () => go(0, details)
                      : event.key === 'End'
                        ? () => last(details)
                        : undefined;
          if (!turn) return;
          turn();
          event.preventDefault();
        },
        setPageCount: (pageCount: number) => {
          const said = context.options().pageCount;
          const wrong =
            said !== undefined && said !== pageCount ? `${said}/${pageCount}` : undefined;
          if (development() && wrong !== undefined && wrong !== miscounted) {
            console.error(
              `book: pageCount is ${said}, but <BookBlock> holds ${pageCount} pages. The server's HTML was made for ${said}.`,
            );
          }
          miscounted = wrong;
          const moved = shelve();
          if (moved) {
            host.forget();
            lamp.resize();
          }
          if (pageCount === state().pageCount) {
            if (moved) {
              arrange();
              keepFocus();
            }
            return;
          }
          const page = within(state().page, pageCount);
          const past = page !== state().page;
          if (past) {
            counting = true;
            try {
              change('page', page, { reason: 'imperative' });
            } finally {
              counting = false;
            }
          }
          store.set({ pageCount });
          if (moved) keepFocus();
          if (past && state().page === page) complete();
        },
      },
    };
  },
  slots: (slot) => ({
    root: slot<{}, BookRootState>({
      role: 'group',
      state: (state) => ({
        page: state.page,
        pages: pagesInView(state),
        pageCount: state.pageCount,
        columns: state.columns,
      }),
      attrs: (state) => ({
        'aria-roledescription': state.labels.book,
        'data-layout': state.layout,
      }),
      live: live((state) => ({
        'data-turning': state.turning ? '' : undefined,
      })),
      bind: (el) => prepareAnnouncements(el.ownerDocument),
    }),
    stage: slot({}),
    case: slot<{ pose?: BookPose }>({
      props: { pose: 'value' },
      attrs: (_state, { props }) => ({
        'data-aloft': props.pose ? '' : undefined,
        style: props.pose ? css(poseStyle(props.pose)) : undefined,
      }),
      bind: (el, { api }) => api.internal.bindCase(el),
    }),
    block: slot<{}, BookBlockState>({
      role: 'group',
      keys: ['ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End'],
      state: (state) => ({
        columns: state.columns,
        renderer: state.renderer,
      }),
      direct: direct(['data-columns']),
      attrs: (state, { id }) => ({
        id: `${id}-block`,
        tabindex: '0',
        'data-columns': String(state.columns),
      }),
      live: live((state) => ({
        'data-live': state.live ? '' : undefined,
        'data-dragging': state.dragging ? '' : undefined,
        'data-peeking': state.peeking ? '' : undefined,
      })),
      on: {
        keydown: (event, { api, el }) => api.internal.key(event as KeyboardEvent, el),
        pointerdown: (event, { api, el }) => api.internal.press(event as PointerEvent, el),
        pointermove: (event, { api }) => api.internal.hover(event as PointerEvent),
        pointerleave: (event, { api }) => api.internal.leave(event as PointerEvent),
      },
      bind: (el, { api }) => api.internal.bindBlock(el),
    }),
    canvas: slot<{ renderer?: BookRenderer }>({
      props: { renderer: 'value' },
      attrs: (_state, { props }) => ({
        'data-renderer': props.renderer?.name,
      }),
      bind: (el, { api, props }) => api.internal.bindCanvas(el, props.renderer),
    }),
    page: slot<
      { index: number; id?: string; hard?: boolean; markable?: boolean; picture?: BookPagePicture },
      BookPageState
    >({
      role: 'group',
      props: {
        index: 'number',
        id: 'id',
        hard: 'boolean',
        markable: 'boolean',
        picture: 'value',
      },
      state: (state, { props }) => ({
        index: props.index,
        side: sideOf(props.index, state.page, state.columns),
        current: props.index === state.page - 1,
        far: Math.abs(props.index - (state.page - 1)) > NEAR,
        hard: props.hard === true,
        markable: props.markable !== false,
      }),
      attrs: (state, { props }) => {
        const shown = sideOf(props.index, state.page, state.columns) !== undefined;
        return {
          'aria-roledescription': state.labels.page,
          'aria-label': state.labels.pageName(props.index + 1),
          'data-hard': props.hard ? '' : undefined,
          'data-unmarkable': props.markable === false ? '' : undefined,
          'data-face': state.columns === 2 && props.index % 2 === 1 ? 'back' : 'front',
          inert: shown ? undefined : '',
          'aria-hidden': shown ? undefined : 'true',
        };
      },
      bind: (el, part) =>
        part.api.internal.bindPage(
          el,
          () => part.props.index,
          () => part.props.picture,
        ),
    }),
    previous: slot<{}, BookStepState>({
      state: (state) => ({ disabled: !canTurn(state, -1), label: state.labels.previous }),
      attrs: (state, { id }) => stepAttrs(!canTurn(state, -1), id),
      press: ({ api }, event) => {
        api.previous({ reason: 'previous-press', event });
      },
    }),
    next: slot<{}, BookStepState>({
      state: (state) => ({ disabled: !canTurn(state, 1), label: state.labels.next }),
      attrs: (state, { id }) => stepAttrs(!canTurn(state, 1), id),
      press: ({ api }, event) => {
        api.next({ reason: 'next-press', event });
      },
    }),
    ribbon: slot<{ make?: () => Ribbon; drops?: boolean }, BookRibbonState>({
      props: { make: 'value', drops: 'value' },
      state: (state) => {
        const gap = ribbonAt(state);
        return { page: gap === null ? null : pageFor(gap, state.columns), here: ribbonHere(state) };
      },
      attrs: (state, { id }) => {
        const gap = ribbonAt(state);
        const here = ribbonHere(state);
        return {
          type: 'button',
          'aria-label': state.labels.ribbon(gap === null ? undefined : placeAt(gap, state)),
          'aria-controls': `${id}-block`,
          'aria-disabled': here || gap === null ? 'true' : undefined,
          'data-here': here ? '' : undefined,
          'data-side':
            state.columns === 2 && gap !== null && turnedFor(state.page, state.columns) >= gap
              ? 'left'
              : 'right',
        };
      },
      press: ({ api }, event) => {
        api.goToBookmark({ reason: 'item-press', event });
      },
      on: {
        pointerdown: (event, { api, el }) => api.internal.tug(event as PointerEvent, el),
      },
      bind: (el, { api, props }) => api.internal.bindRibbon(el, props.make, props.drops),
    }),
    'ribbon-mark': slot<{}, BookRibbonMarkState>({
      state: (state) => ({ marked: ribbonHere(state) }),
      attrs: (state, { id }) => {
        const marked = ribbonHere(state);
        const closed = closedOf(state) !== undefined;
        return {
          type: 'button',
          'aria-controls': `${id}-block`,
          'aria-disabled': marked || closed ? 'true' : undefined,
          'data-disabled': marked || closed ? '' : undefined,
          'data-marked': marked ? '' : undefined,
          'data-closed': closed ? '' : undefined,
        };
      },
      press: ({ api, store }, event) => {
        if (closedOf(store.get()) === undefined)
          api.setBookmark(store.get().page, { reason: 'press', event });
      },
    }),
  }),
  agent: {
    actions: ['setPage', 'next', 'previous', 'first', 'last', 'setBookmark', 'goToBookmark'],
  },
});

export { book, createBookController, LEAVES };
export type {
  BookActions,
  BookController,
  BookLabels,
  BookLayout,
  BookmarkReason,
  BookOptions,
  BookPageState,
  BookBlockState,
  BookReason,
  BookRibbonMarkState,
  BookRibbonState,
  BookRootState,
  BookState,
  BookStepState,
  MarkDetails,
  StepDetails,
} from './state';
export type { BookPose } from './case';
export type { Columns, TurnBack } from '../core';
export type { BookRenderer } from '../renderer';
