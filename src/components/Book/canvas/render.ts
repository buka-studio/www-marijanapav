import {
  curl,
  HOME,
  keptUnder,
  openness,
  overRibbon,
  type Columns,
  type Curl,
  type Eye,
  type Side,
  type Strip,
  type Turns,
} from '../core';
import boardShadowFragment from '../gl/board-shadow.frag';
import coverFragment from '../gl/cover.frag';
import { faceFragment } from '../gl/face';
import faceVertex from '../gl/face.vert';
import { bands, createMesh, panel, sheet, slab, STRIDE, swing, type Vec3 } from '../gl/mesh';
import { colourOf, LIGHT, link } from '../gl/program';
import { releaseWhenGone } from '../gl/release';
import shadowFragment from '../gl/shadow.frag';
import shadowVertex from '../gl/shadow.vert';
import { createStripPainter } from '../gl/strip';
import type { BookPaper } from '../paper';
import type { BookPagePicture } from '../picture';

interface CanvasRendererOptions {
  canvas: HTMLCanvasElement;
  paper?: BookPaper;
  page: (index: number) => HTMLElement | undefined;
  picture?: (page: HTMLElement) => BookPagePicture | undefined;
  faces: (leaf: number) => { front: number; back: number };
  blanks?: () => readonly HTMLElement[];
  hard?: (leaf: number) => boolean;
  borne?: (leaf: number) => boolean;
  eye?: () => Eye;
  board?: (index: number) => boolean;
  columns: () => Columns;
  drawn?: () => void;
  failed?: () => void;
}

interface DrawableCanvas extends HTMLCanvasElement {
  requestPaint(): void;
  updateElementGeometry(element: Element, options: { canvasTransform: DOMMatrix }): void;
  clearElementGeometry(element: Element): void;
}

interface ElementContext extends WebGL2RenderingContext {
  texElementSubImage2D(
    target: number,
    level: number,
    x: number,
    y: number,
    element: Element,
    config: {
      sx: number;
      sy: number;
      swidth: number;
      sheight: number;
      width: number;
      height: number;
    },
  ): void;
}

interface Picture {
  texture: WebGLTexture;
  width: number;
  height: number;
  stale: boolean;
  taken: boolean;
  drawn?: BookPagePicture;
}

interface Order {
  from: BookPagePicture;
  width: number;
  height: number;
  bitmap?: ImageBitmap;
  came?: boolean;
}

interface Look {
  depth: number;
  reach: number;
  sheen: number;
  foil: number;
  deboss: number;
  bled: number;
  tint: Vec3;
  round: number;
  spine: number;
}

const SHADOW = 0.24;
const NEAR = { shade: 0.07, comes: 0.2 };
const DARK = 0.56;
const BRIGHT = 1.15;
const LAMP = 0.7;
const GLIDE = 70;
const ROAM = 1.5;
const TOOTH = 1.5;
const RAISED = 1.6;
const TABLE = 0.09;
const PASTED = 0.07;
const GREY: Vec3 = [0.2, 0.2, 0.2];
const GUTTER = { shade: 0.22, width: 0.07 };
const CURVE = { shade: 0.3, width: 0.16, lit: 0.6 };
const VERSO = "[data-face='back'], [data-name='book-blank']";
const PAPER: Vec3 = [0.99, 0.99, 0.98];
const WHOLE = [1, 1] as const;

function createCanvasRenderer(options: CanvasRendererOptions) {
  const canvas = options.canvas as DrawableCanvas;
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    depth: true,
    stencil: false,
    premultipliedAlpha: true,
  }) as ElementContext | null;
  if (!context || typeof context.texElementSubImage2D !== 'function') return undefined;
  const gl = context;

  const mesh = createMesh();
  const pictures = new Map<HTMLElement, Picture>();
  const orders = new Map<HTMLElement, Order>();
  let cleared = false;
  const placed = new Map<HTMLElement, string>();
  const standIns = new Map<number, HTMLElement>();
  const seeds = new WeakMap<HTMLElement, number>();
  let sheets = 0;

  let scene: { turns: Turns; h: number; ribbon: Strip | undefined } | undefined;
  let lost = false;
  let told = false;
  // a page stands in for its own picture
  let awaited = false;
  let box = { width: 0, height: 0 };
  let grid = { width: 0, height: 0 };
  let bleed = { x: 0, y: 0 };
  let density = 1;
  let verso = 0;
  let shade_: [number, number, number] = [0, 0, 0];

  let placing = { x: 0, y: 0, width: 1 };
  let lamp: [number, number, number] | undefined;
  let aim: [number, number, number] | undefined;
  let shiny = false;
  let gliding = 0;
  let glided = 0;
  let coming: readonly number[] = [];
  let comingAt: number | undefined;

  const face = createFaceProgram(gl, options.paper?.shader);
  const stock = options.paper?.press(gl, () => canvas.requestPaint());
  const cover = createCoverProgram(gl);
  const shadow = createShadowProgram(gl);
  const boardShadow = createBoardShadowProgram(gl);
  const strip = createStripPainter(gl);
  const buffer = gl.createBuffer();

  const resize = new ResizeObserver(([entry]) => {
    if (!entry) return;
    const content = entry.contentBoxSize[0]!;
    const device = entry.devicePixelContentBoxSize?.[0];
    box = { width: content.inlineSize, height: content.blockSize };
    const style = getComputedStyle(canvas);
    const pixels = canvas.ownerDocument.defaultView?.devicePixelRatio ?? 1;
    const small = Number.parseFloat(style.getPropertyValue('--book-canvas-scale'));
    const most = Number.parseFloat(style.getPropertyValue('--book-canvas-max-density'));
    density = (small > 0 && small < 1 ? small : 1) * (most > 0 ? Math.min(1, most / pixels) : 1);
    const ratio = pixels * density;
    const exact = device !== undefined && Math.abs(device.inlineSize - box.width * ratio) <= 1;
    grid = {
      width: exact ? device.inlineSize : Math.round(box.width * ratio),
      height: exact ? device.blockSize : Math.round(box.height * ratio),
    };
    bleed = {
      x: Number.parseFloat(style.getPropertyValue('--book-bleed-inline')) || 0,
      y: Number.parseFloat(style.getPropertyValue('--book-bleed-block')) || 0,
    };
    verso = Math.min(
      1,
      Math.max(0, Number.parseFloat(style.getPropertyValue('--book-verso')) || 0),
    );
    const channels = style
      .getPropertyValue('--book-shade')
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    shade_ = [0, 1, 2].map((index) => (channels[index] ?? 0) / 255) as [number, number, number];
    if (canvas.width !== grid.width) canvas.width = grid.width;
    if (canvas.height !== grid.height) canvas.height = grid.height;
    if (grid.width === 0 || grid.height === 0) forget();
    canvas.requestPaint();
  });
  try {
    resize.observe(canvas, { box: 'device-pixel-content-box' });
  } catch {
    resize.observe(canvas);
  }

  function forget() {
    for (const held of pictures.values()) gl.deleteTexture(held.texture);
    pictures.clear();
    for (const made of orders.values()) made.bitmap?.close();
    orders.clear();
    placed.clear();
    coming = [];
  }

  function textured(el: HTMLElement) {
    let held = pictures.get(el);
    if (!held) {
      held = { texture: gl.createTexture(), width: 0, height: 0, stale: true, taken: false };
      pictures.set(el, held);
      gl.bindTexture(gl.TEXTURE_2D, held.texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    gl.bindTexture(gl.TEXTURE_2D, held.texture);
    return held;
  }

  function order(el: HTMLElement, from: BookPagePicture, width: number, height: number) {
    const asked = orders.get(el);
    if (asked?.from === from && asked.width === width && asked.height === height) return asked;
    asked?.bitmap?.close();
    const made: Order = { from, width, height };
    orders.set(el, made);
    void from({ width, height })
      .catch(() => undefined)
      .then((bitmap) => {
        if (cleared || orders.get(el) !== made) return bitmap?.close();
        made.bitmap = bitmap;
        made.came = true;
        canvas.requestPaint();
      });
    return made;
  }

  function lay(el: HTMLElement, made: Order) {
    const held = textured(el);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, made.bitmap!);
    gl.generateMipmap(gl.TEXTURE_2D);
    made.bitmap!.close();
    made.bitmap = undefined;
    held.width = made.width;
    held.height = made.height;
    held.stale = false;
    held.taken = true;
    held.drawn = made.from;
    return held;
  }

  // ahead of its turn a page drawn for us is only asked for: nothing is made of it as it is laid out
  function picture(
    el: HTMLElement,
    width: number,
    height: number,
    scale: number,
    ahead = false,
  ): Picture | undefined {
    const from = options.picture?.(el);
    if (from) {
      const ours = pictures.get(el);
      if (ours?.drawn === from && ours.width === width && ours.height === height) return ours;
      const made = order(el, from, width, height);
      if (made.bitmap) return lay(el, made);
      if (ours?.drawn) return ours;
      if (ahead) return undefined;
      if (!made.came) awaited = true;
    }
    const kept = pictures.get(el);
    if (kept?.drawn) {
      kept.drawn = undefined;
      kept.stale = true;
      kept.width = 0;
    }
    if (kept && !kept.stale && kept.width === width && kept.height === height) return kept;
    const held = textured(el);
    if (held.width !== width || held.height !== height) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      held.width = width;
      held.height = height;
      held.taken = false;
    }
    try {
      gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, el, {
        sx: 0,
        sy: 0,
        swidth: width / scale,
        sheight: height / scale,
        width,
        height,
      });
      gl.generateMipmap(gl.TEXTURE_2D);
      held.stale = false;
      held.taken = true;
    } catch {}
    return held.taken ? held : undefined;
  }

  function standIn(leaf: number): HTMLElement | undefined {
    const held = standIns.get(leaf);
    if (held) return held;
    const taken = new Set(standIns.values());
    const spare = options.blanks?.().find((blank) => !taken.has(blank));
    if (spare) standIns.set(leaf, spare);
    return spare;
  }

  function page(index: number): HTMLElement | undefined {
    const el = index >= 0 ? options.page(index) : undefined;
    return el && canvas.contains(el) ? el : undefined;
  }

  const looks = new Map<number, Look>();

  function boardOf(leaf: number): Look {
    const sides = options.faces(leaf);
    const outside = [sides.front, sides.back].find((index) => index >= 0 && options.board?.(index));
    return readLook(page(outside ?? sides.front) ?? page(sides.back), bleed);
  }

  function holds(leaf: number, t: number, eye: Eye) {
    if (!scene) return true;
    const { h } = scene;
    const { reach } = looks.get(leaf) ?? boardOf(leaf);
    const long = 1 + reach;
    const x = long * Math.cos(Math.PI * t);
    const z = long * Math.sin(Math.PI * t);
    if (eye.z <= z) return false;
    const nearer = eye.z / (eye.z - z);
    const across = eye.x + (x - eye.x) * nearer;
    const beside = options.columns() === 1 ? verso : 1;
    return (
      across >= -beside - bleed.x &&
      across <= 1 + bleed.x &&
      (h / 2 + reach) * nearer - h / 2 <= bleed.y
    );
  }

  function render(wholly = false) {
    if (!scene || lost || grid.width === 0 || grid.height === 0) return true;
    const { turns, h, ribbon } = scene;
    const { active, under } = turns;
    const columns = options.columns();

    const lone = columns === 1;
    const beside = lone ? verso : 1;
    const width = box.width / (1 + beside + 2 * bleed.x);
    const scale = grid.width / box.width;
    const size = width * scale;
    const spine = {
      x: Math.round((bleed.x + beside) * size),
      y: Math.round(bleed.y * size),
    };
    const seen = options.eye?.() ?? HOME;
    const view = {
      origin: [(spine.x / grid.width) * 2 - 1, 1 - (spine.y / grid.height) * 2] as const,
      unit: [(2 * size) / grid.width, (-2 * size) / grid.height] as const,
      h,
    };
    placing = { x: spine.x / scale, y: spine.y / scale, width };
    const edges = [
      -spine.x / size,
      -spine.y / size,
      (grid.width - spine.x) / size,
      (grid.height - spine.y) / size,
    ] as const;
    const eye: Vec3 = [seen.x, h / 2, seen.z];
    const light = lamp ?? home();
    const styled = getComputedStyle(canvas);
    const grain = Math.min(
      1,
      Math.max(0, Number.parseFloat(styled.getPropertyValue('--book-paper-grain')) || 0),
    );
    const round = Math.min(
      0.25,
      Math.max(0, Number.parseFloat(styled.getPropertyValue('--book-page-radius')) || 0),
    );
    const through = Math.min(
      1,
      Math.max(0, Number.parseFloat(styled.getPropertyValue('--book-show-through')) || 0),
    );
    const paper = colourOf(styled.getPropertyValue('--book-paper').trim()) ?? PAPER;
    const curve = Math.min(
      1,
      Math.max(0, Number.parseFloat(styled.getPropertyValue('--book-page-curve')) || 0),
    );
    const dips = {
      verso: { shade: CURVE.shade * curve, width: CURVE.width },
      recto: { shade: CURVE.shade * CURVE.lit * curve, width: CURVE.width * CURVE.lit },
    };
    const thread = colourOf(styled.getPropertyValue('--book-thread').trim());
    const corner = Math.max(
      0,
      Number.parseFloat(styled.getPropertyValue('--book-page-radius')) || 0,
    );
    const texels = { width: Math.ceil(size), height: Math.ceil(size * h) };
    const fit = [size / texels.width, (size * h) / texels.height] as const;
    const used = new Set<HTMLElement>();
    let missing = false;
    awaited = false;
    const take = (el: HTMLElement) => {
      used.add(el);
      const held = picture(el, texels.width, texels.height, scale);
      if (!held) missing = true;
      return held;
    };
    const keep = (el: HTMLElement) => {
      if (pictures.has(el)) used.add(el);
    };
    const foresee = (el: HTMLElement) => {
      used.add(el);
      const held = picture(el, texels.width, texels.height, scale, true);
      if (!held && !options.picture?.(el)) missing = true;
    };

    const paint = (
      el: HTMLElement,
      look: {
        mirror?: boolean;
        dim?: number;
        curl?: Curl;
        side?: 1 | 2;
        veil?: number;
        gutter?: boolean;
        hard?: boolean;
      },
    ) => {
      const held = take(el);
      if (!held || mesh.count === 0) return;
      const whole = held.drawn !== undefined;
      let seed = seeds.get(el);
      if (seed === undefined) {
        seed = (sheets++ * 37.31) % 997;
        seeds.set(el, seed);
      }
      gl.useProgram(face.program);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform2fv(face.origin, view.origin);
      gl.uniform2fv(face.unit, view.unit);
      gl.uniform2f(face.centre, seen.x, h / 2);
      gl.uniform1f(face.eye, seen.z);
      gl.uniform2fv(face.fit, whole ? WHOLE : fit);
      gl.uniform1f(face.round, whole ? corner : 0);
      gl.uniform1f(face.mirror, look.mirror ? 1 : 0);
      gl.uniform1f(face.dim, look.dim ?? 0);
      gl.uniform1f(face.veil, look.veil ?? 0);
      const verso = el.matches(VERSO);
      const dip = look.gutter ? GUTTER : verso ? dips.verso : dips.recto;
      gl.uniform3f(face.gutter, dip.shade, dip.width, verso ? 1 : 0);
      // the browser lays a page on whole css pixels: its picture may miss the texels at the fold
      gl.uniform1f(face.fold, look.hard || whole ? 0 : scale / 2 + 1);
      gl.uniform4f(
        face.thread,
        ...(thread ?? PAPER),
        thread && el.hasAttribute('data-sewn') ? 1 : 0,
      );
      gl.uniform3fv(face.shade, shade_);
      gl.uniform3fv(face.paper, paper);
      gl.uniform1i(face.side, look.side ?? 0);
      gl.uniform1f(face.radius, look.curl?.radius ?? 0);
      gl.uniform2f(face.across, look.curl?.across.x ?? 0, look.curl?.across.y ?? 0);
      gl.uniform3fv(face.light, LIGHT);
      gl.uniform1f(face.height, h);
      gl.uniform1f(face.grain, grain);
      gl.uniform1f(face.tooth, width / TOOTH);
      gl.uniform1f(face.seed, seed);
      gl.uniform3f(face.sheetAt, Math.round(seed * 7.3), Math.round(seed * 3.7), width);
      gl.bindTexture(gl.TEXTURE_2D, held.texture);
      triangles();
    };

    const hinged = 1 - openness(turns, (leaf) => options.hard?.(leaf) === true);
    const dress = (
      el: HTMLElement | undefined,
      look: Look,
      at: { right: Vec3; out: Vec3; shape: 0 | 1 | 2; mirror?: boolean; stack?: number },
    ) => {
      const held = el ? take(el) : undefined;
      if ((el && !held) || mesh.count === 0) return;
      if (held && (look.sheen > 0 || look.foil > 0)) shiny = true;
      gl.useProgram(cover.program);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform2fv(cover.origin, view.origin);
      gl.uniform2fv(cover.unit, view.unit);
      gl.uniform2f(cover.centre, seen.x, h / 2);
      gl.uniform1f(cover.eye, seen.z);
      gl.uniform2fv(cover.fit, fit);
      gl.uniform2f(cover.texel, 1 / texels.width, 1 / texels.height);
      gl.uniform1f(cover.density, density);
      gl.uniform1f(cover.mirror, at.mirror ? 1 : 0);
      gl.uniform1f(cover.picture, held ? 1 : 0);
      gl.uniform3fv(cover.tint, look.tint);
      gl.uniform1f(cover.height, h);
      gl.uniform3fv(cover.right, at.right);
      gl.uniform3fv(cover.out, at.out);
      gl.uniform3fv(cover.room, LIGHT);
      gl.uniform3fv(cover.lamp, light);
      gl.uniform3fv(cover.eyeAt, eye);
      gl.uniform1f(cover.sheen, look.sheen);
      gl.uniform1f(cover.foil, held ? look.foil : 0);
      gl.uniform1f(cover.deboss, held ? look.deboss : 0);
      gl.uniform1f(cover.bled, held ? look.bled : 0);
      gl.uniform1i(cover.shape, at.shape);
      gl.uniform1f(cover.reach, look.reach);
      gl.uniform1f(cover.deep, Math.min(1, look.depth / 0.02));
      gl.uniform1f(cover.stack, at.stack ?? 0);
      gl.uniform1f(cover.round, look.round);
      gl.uniform1f(cover.spine, look.spine * hinged);
      if (held) gl.bindTexture(gl.TEXTURE_2D, held.texture);
      triangles();
    };

    const triangles = () => {
      gl.bufferData(gl.ARRAY_BUFFER, mesh.data.subarray(0, mesh.count * STRIDE), gl.DYNAMIC_DRAW);
      const bytes = STRIDE * 4;
      gl.enableVertexAttribArray(0);
      gl.enableVertexAttribArray(1);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, bytes, 0);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, bytes, 12);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, bytes, 20);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    };

    const cast = (c: Curl) => {
      const lifted = Math.max(0, Math.sin(Math.PI * c.fold.progress));
      if (lifted <= 0) return;
      gl.useProgram(shadow.program);
      gl.blendFuncSeparate(gl.DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.uniform2fv(shadow.origin, view.origin);
      gl.uniform2fv(shadow.unit, view.unit);
      gl.uniform2f(shadow.line, c.line.x, c.line.y);
      gl.uniform2f(shadow.across, c.across.x, c.across.y);
      gl.uniform1f(shadow.radius, c.radius);
      gl.uniform2f(shadow.leaf, c.fold.flat.x, h);
      gl.uniform1f(shadow.round, round);
      gl.uniform2f(shadow.lean, LIGHT[0], LIGHT[1]);
      gl.uniform2f(shadow.centre, seen.x, h / 2);
      gl.uniform1f(shadow.eye, seen.z);
      gl.uniform3fv(shadow.shade, shade_);
      gl.uniform1f(shadow.strength, SHADOW * Math.sqrt(lifted));
      gl.uniform1f(shadow.near, NEAR.shade * Math.min(1, lifted / NEAR.comes));
      everywhere();
    };

    const shade = (look: Look, run: Vec3) => {
      gl.useProgram(boardShadow.program);
      gl.uniform2fv(boardShadow.origin, view.origin);
      gl.uniform2fv(boardShadow.unit, view.unit);
      gl.uniform2f(boardShadow.run, run[0], Math.max(0, run[2] - 0.002));
      gl.uniform2f(boardShadow.size, 1 + look.reach, h);
      gl.uniform1f(boardShadow.reach, look.reach);
      gl.uniform1f(boardShadow.round, look.round > 0 ? look.round + look.reach : 0);
      gl.uniform1f(boardShadow.raised, RAISED * look.depth);
      gl.uniform2f(boardShadow.lean, -LIGHT[0] / LIGHT[2], -LIGHT[1] / LIGHT[2]);
      const room = look.reach + TABLE;
      gl.uniform4f(
        boardShadow.bounds,
        Math.max(edges[0], -1 - room),
        Math.max(edges[1], -room),
        Math.min(edges[2], 1 + room),
        Math.min(edges[3], h + room),
      );
      gl.uniform3fv(boardShadow.shade, shade_);
      gl.uniform1f(boardShadow.strength, SHADOW * (1 - 0.45 * Math.abs(run[2])));
      gl.blendFuncSeparate(gl.DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      everywhere();
      gl.blendEquationSeparate(gl.FUNC_ADD, gl.MAX);
      gl.blendFuncSeparate(gl.ONE_MINUS_DST_ALPHA, gl.ONE, gl.ONE, gl.ONE);
      everywhere();
      gl.blendEquation(gl.FUNC_ADD);
    };

    const everywhere = () => {
      gl.bufferData(gl.ARRAY_BUFFER, COVER, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.disableVertexAttribArray(1);
      gl.disableVertexAttribArray(2);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const lay = (cloth_: Strip) => strip.paint(cloth_, view, shade_);

    looks.clear();
    const lookOf = (leaf: number): Look => {
      let held = looks.get(leaf);
      if (!held) {
        held = boardOf(leaf);
        looks.set(leaf, held);
      }
      return held;
    };

    const side = (
      el: HTMLElement | undefined,
      index: number,
      look: Look,
      at: {
        right: Vec3;
        out: Vec3;
        back: boolean;
        lift?: number;
        sink?: number;
        stack?: number;
      },
    ) => {
      const origin: Vec3 = [
        at.out[0] * (at.lift ?? 0),
        0,
        at.out[2] * (at.lift ?? 0) - (at.sink ?? 0),
      ];
      const whole = () =>
        panel(mesh, origin, at.right, [0, 1 + look.reach], [-look.reach, h + look.reach], h);
      if (el && options.board?.(index)) {
        whole();
        dress(el, look, { right: at.right, out: at.out, shape: 1, mirror: at.back });
        return;
      }
      whole();
      dress(undefined, look, { right: at.right, out: at.out, shape: 2, stack: at.stack });
      if (!el) return;
      panel(mesh, origin, at.right, [0, 1], [0, h], h);
      paint(el, { mirror: at.back, dim: 1 - lit(at.out), hard: true });
    };

    for (const leaf of standIns.keys()) {
      if (!active.some((item) => item.index === leaf)) standIns.delete(leaf);
    }

    const resting = new Map<HTMLElement, number>();
    const last = turns.leafCount - 1;
    const piles = [
      { left: true, top: under.left, lies: under.left >= 0, bottom: 0, count: under.left },
      {
        left: false,
        top: under.right,
        lies: under.right <= last,
        bottom: last,
        count: last - under.right,
      },
    ]
      .filter((pile) => pile.lies && (!lone || !pile.left || verso > 0))
      .map((pile) => {
        const sides = options.faces(pile.top);
        const turned = lone && pile.left;
        const index = pile.left && !lone ? sides.back : sides.front;
        return {
          ...pile,
          turned,
          index,
          el: page(index),
          right: (pile.left ? [-1, 0, 0] : [1, 0, 0]) as Vec3,
          board: options.hard?.(pile.bottom) ? lookOf(pile.bottom) : undefined,
        };
      });
    const top = { left: -Infinity, right: Infinity };
    for (const leaf of active) {
      if (leaf.held) continue;
      if (leaf.t === 0) top.right = Math.min(top.right, leaf.index);
      if (leaf.t === 1) top.left = Math.max(top.left, leaf.index);
    }
    const turning = active.map((leaf) => {
      const sides = options.faces(leaf.index);
      const front = page(sides.front);
      const hard = options.hard?.(leaf.index) === true;
      const borne = options.borne?.(leaf.index) === true;
      const far = lone && sides.back < 0 && !hard ? front : undefined;
      const back =
        sides.back >= 0 ? page(sides.back) : far || borne ? undefined : standIn(leaf.index);
      const covered =
        !hard &&
        !leaf.held &&
        ((leaf.t === 0 && leaf.index > top.right) || (leaf.t === 1 && leaf.index < top.left));
      return { leaf, sides, front, back, far, hard, borne, covered };
    });

    for (const { el } of piles) if (el) take(el);
    for (const { front, back, covered } of turning) {
      for (const el of [front, back]) if (el) (covered ? keep : take)(el);
    }
    if (missing && wholly) return false;

    shiny = false;
    stock?.lay(face.program, scale);
    gl.viewport(0, 0, grid.width, grid.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);

    for (const pile of piles) {
      if (pile.board) shade(pile.board, pile.right);
    }
    let laid = ribbon === undefined;
    for (const pile of piles) {
      const { el, index } = pile;
      if (el && !pile.turned && options.hard?.(pile.top) && options.board?.(index)) {
        if (!laid && overRibbon(ribbon!, pile.top, pile.left ? -1 : 1)) {
          lay(ribbon!);
          laid = true;
        }
        shade(lookOf(pile.top), pile.right);
        side(el, index, lookOf(pile.top), { right: pile.right, out: UP, back: pile.left });
      } else {
        if (pile.board) {
          const stack = pile.count > 0 ? Math.min(0.28, 0.14 + 0.02 * pile.count) : PASTED;
          side(undefined, -1, pile.board, { right: pile.right, out: UP, back: pile.left, stack });
        }
        if (el) {
          sheet(mesh, pile.left ? -1 : 0, h);
          paint(
            el,
            pile.turned
              ? { mirror: true, veil: options.hard?.(pile.top) ? 1 : 1 - through, gutter: true }
              : lone && verso > 0
                ? { gutter: true }
                : {},
          );
        }
      }
      if (el && !pile.turned) resting.set(el, pile.left ? -1 : 0);
    }

    const kept = keptUnder(active, (leaf) => options.hard?.(leaf) === true, seen);
    const steps: { layer: number; leaf: number; lies: -1 | 1; kept?: Side; run: () => void }[] = [];
    turning.forEach(({ leaf, sides, front, back, far, hard, borne, covered }, index) => {
      if (covered || (borne && !hard)) return;

      if (hard) {
        const look = lookOf(leaf.index);
        const { run, out } = swing(leaf.t);
        const inward: Vec3 = [-out[0], 0, -out[2]];
        const half = look.depth / 2;
        const sink = half * Math.abs(out[2]);
        const faced = out[0] * eye[0] + out[2] * eye[2];
        const lifted = (leaf.from === 'right') === faced <= 0;
        const layer =
          leaf.from === 'right'
            ? lifted
              ? 2000 + index
              : 1000 - index
            : lifted
              ? 3000 - index
              : 1000 + index;
        steps.push({
          layer,
          leaf: leaf.index,
          lies: (leaf.from === 'right') === lifted ? -1 : 1,
          run: () => {
            shade(look, run);
            if (borne) return;
            if (faced > half) {
              side(front, sides.front, look, { right: run, out, back: false, lift: half, sink });
            }
            if (-faced > half) {
              side(back, sides.back, look, {
                right: run,
                out: inward,
                back: true,
                lift: half,
                sink,
                stack: PASTED,
              });
            }
            if (half > 0) {
              const outline = edgeOf(look, h);
              for (let index = 0; index + 1 < outline.length; index++) {
                const a = outline[index]!;
                const b = outline[index + 1]!;
                const nu = (a.nu + b.nu) / 2;
                const nv = (a.nv + b.nv) / 2;
                const faces: Vec3 = [run[0] * nu, nv, run[2] * nu];
                const u = (a.u + b.u) / 2;
                const toEye: Vec3 = [
                  eye[0] - run[0] * u,
                  eye[1] - (a.v + b.v) / 2,
                  eye[2] - run[2] * u,
                ];
                if (faces[0] * toEye[0] + faces[1] * toEye[1] + faces[2] * toEye[2] <= 0) continue;
                slab(
                  mesh,
                  [run[0] * a.u, a.v, run[2] * a.u - sink],
                  [run[0] * b.u, b.v, run[2] * b.u - sink],
                  out,
                  [-half, half],
                  [a.along / h, b.along / h],
                );
                dress(undefined, look, { right: out, out: faces, shape: 0 });
              }
            }
          },
        });
        return;
      }

      const c = curl(leaf.point, leaf.corner, h, leaf.from, { eye: seen });
      const fromRight = leaf.from === 'right';
      const lower = fromRight ? front : (back ?? far);
      const upper = fromRight ? (back ?? far) : front;
      const veil = far ? 1 - through : 0;
      if (lower) {
        steps.push({
          layer: fromRight ? 1000 - index : 1000 + index,
          leaf: leaf.index,
          lies: fromRight ? 1 : -1,
          kept: kept[index],
          run: () => {
            bands(mesh, c, h, 'under');
            paint(
              lower,
              far && !fromRight ? { mirror: true, curl: c, side: 1, veil } : { curl: c, side: 1 },
            );
          },
        });
      }
      steps.push({
        layer: fromRight ? 2000 + index : 3000 - index,
        leaf: leaf.index,
        lies: fromRight ? -1 : 1,
        kept: kept[index],
        run: () => {
          cast(c);
          if (!upper) return;
          bands(mesh, c, h, 'over');
          paint(
            upper,
            far && fromRight ? { curl: c, side: 2, veil } : { mirror: true, curl: c, side: 2 },
          );
        },
      });
    });
    steps.sort((a, b) => a.layer - b.layer);
    for (const step of steps) {
      if (!laid && overRibbon(ribbon!, step.leaf, step.lies)) {
        lay(ribbon!);
        laid = true;
      }
      if (step.kept) {
        gl.enable(gl.SCISSOR_TEST);
        if (step.kept === 'left') gl.scissor(0, 0, spine.x, grid.height);
        else gl.scissor(spine.x, 0, grid.width - spine.x, grid.height);
      }
      step.run();
      if (step.kept) gl.disable(gl.SCISSOR_TEST);
    }
    if (!laid) lay(ribbon!);

    for (const [el, x] of resting) {
      const at = `${(spine.x / scale + x * width).toFixed(3)},${(spine.y / scale).toFixed(3)}`;
      if (placed.get(el) === at) continue;
      placed.set(el, at);
      const [dx, dy] = at.split(',').map(Number) as [number, number];
      canvas.updateElementGeometry(el, { canvasTransform: new DOMMatrix([1, 0, 0, 1, dx, dy]) });
    }
    for (const el of placed.keys()) {
      if (resting.has(el)) continue;
      placed.delete(el);
      canvas.clearElementGeometry(el);
    }
    if (!missing && !awaited && !told) {
      told = true;
      options.drawn?.();
    }

    if (active.length === 0) {
      const next = [
        options.faces(under.right).back,
        options.faces(under.right + 1).front,
        options.faces(under.left).front,
        options.faces(under.left - 1).back,
      ];
      for (const index of next) {
        const el = index < turns.leafCount * 2 ? page(index) : undefined;
        if (el) foresee(el);
      }
    }
    comingAt ??= turns.turned;
    if (active.length > 0 || turns.turned !== comingAt) coming = [];
    let pictured = wholly;
    let wanting = false;
    for (const index of coming) {
      const el = page(index);
      if (!el) continue;
      used.add(el);
      if (options.picture?.(el)) {
        picture(el, texels.width, texels.height, scale, true);
        continue;
      }
      const held = pictures.get(el);
      if (held && !held.stale && held.width === texels.width && held.height === texels.height) {
        continue;
      }
      if (pictured || !picture(el, texels.width, texels.height, scale)) wanting = true;
      else pictured = true;
    }
    if (wanting) canvas.requestPaint();
    for (const [el, held] of pictures) {
      if (used.has(el)) continue;
      gl.deleteTexture(held.texture);
      pictures.delete(el);
    }
    for (const [el, made] of orders) {
      if (used.has(el)) continue;
      made.bitmap?.close();
      orders.delete(el);
    }
    return !missing;
  }

  const still = () =>
    canvas.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const home = (): [number, number, number] => [-0.35, 0.3 * (scene?.h ?? 1.4), 1.1];

  const glide = (time: number) => {
    gliding = 0;
    const to = aim ?? home();
    const from = lamp ?? home();
    const step = 1 - Math.exp(-Math.min(64, time - glided) / GLIDE);
    glided = time;
    if (Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) < 2e-3) {
      lamp = aim;
    } else {
      lamp = [0, 1, 2].map((axis) => from[axis]! + (to[axis]! - from[axis]!) * step) as typeof lamp;
      gliding = requestAnimationFrame(glide);
    }
    canvas.requestPaint();
  };

  const point = (to: [number, number, number] | undefined) => {
    aim = to;
    if (!shiny) {
      lamp = aim;
    } else if (gliding === 0) {
      glided = performance.now();
      gliding = requestAnimationFrame(glide);
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch' || still() || grid.width === 0) return;
    const rect = canvas.getBoundingClientRect();
    const h = scene?.h ?? 1;
    const zoom = box.width > 0 && rect.width > 0 ? rect.width / box.width : 1;
    const x = ((event.clientX - rect.left) / zoom - placing.x) / placing.width;
    const y = ((event.clientY - rect.top) / zoom - placing.y) / placing.width;
    point([
      Math.min(1 + ROAM, Math.max(-1 - ROAM, x)),
      Math.min(h + ROAM, Math.max(-ROAM, y)),
      LAMP,
    ]);
  };

  const onPointerGone = () => point(undefined);

  const root = canvas.ownerDocument.documentElement;
  root.addEventListener('pointermove', onPointerMove, { passive: true });
  root.addEventListener('pointerleave', onPointerGone);

  const onPaint = (event: Event) => {
    const changed = (event as Event & { changedElements?: readonly Element[] }).changedElements;
    for (const el of changed ?? []) {
      const held = pictures.get(el as HTMLElement);
      if (held && !held.drawn) held.stale = true;
    }
    render();
  };

  const onLost = () => {
    lost = true;
    options.failed?.();
  };

  canvas.addEventListener('paint', onPaint);
  canvas.addEventListener('webglcontextlost', onLost);

  function draw(turns: Turns, h: number, ribbon?: Strip) {
    scene = { turns, h, ribbon };
    // drawn at once: what is drawn while painting is seen a frame later
    if (!render(true)) canvas.requestPaint();
  }

  function ready(pages: readonly number[]) {
    coming = pages;
    comingAt = scene?.turns.turned;
    canvas.requestPaint();
  }

  function clear() {
    cleared = true;
    resize.disconnect();
    canvas.removeEventListener('paint', onPaint);
    canvas.removeEventListener('webglcontextlost', onLost);
    root.removeEventListener('pointermove', onPointerMove);
    root.removeEventListener('pointerleave', onPointerGone);
    cancelAnimationFrame(gliding);
    for (const el of placed.keys()) canvas.clearElementGeometry(el);
    forget();
    standIns.clear();
    stock?.release();
    gl.deleteProgram(face.program);
    gl.deleteProgram(cover.program);
    gl.deleteProgram(shadow.program);
    gl.deleteProgram(boardShadow.program);
    strip.release();
    gl.deleteBuffer(buffer);
    scene = undefined;
    releaseWhenGone(canvas, gl);
  }

  return { draw, holds, ready, clear };
}

const COVER = new Float32Array([-1, -1, 3, -1, -1, 3]);

function createFaceProgram(gl: WebGL2RenderingContext, paper?: string) {
  const program = link(gl, faceVertex, faceFragment(paper), ['aPlace', 'aPaper', 'aAlong']);
  const at = (name: string) => gl.getUniformLocation(program, name);
  return {
    program,
    origin: at('uOrigin'),
    unit: at('uUnit'),
    centre: at('uCentre'),
    eye: at('uEye'),
    fit: at('uFit'),
    mirror: at('uMirror'),
    dim: at('uDim'),
    veil: at('uVeil'),
    gutter: at('uGutter'),
    fold: at('uFold'),
    round: at('uRound'),
    thread: at('uThread'),
    shade: at('uShade'),
    paper: at('uPaper'),
    side: at('uSide'),
    radius: at('uRadius'),
    across: at('uAcross'),
    light: at('uLight'),
    height: at('uHeight'),
    grain: at('uGrain'),
    tooth: at('uTooth'),
    seed: at('uSeed'),
    sheetAt: at('uSheetAt'),
  };
}

function createCoverProgram(gl: WebGL2RenderingContext) {
  const program = link(gl, faceVertex, coverFragment, ['aPlace', 'aPaper', 'aAlong']);
  const at = (name: string) => gl.getUniformLocation(program, name);
  return {
    program,
    origin: at('uOrigin'),
    unit: at('uUnit'),
    centre: at('uCentre'),
    eye: at('uEye'),
    fit: at('uFit'),
    texel: at('uTexel'),
    density: at('uDensity'),
    mirror: at('uMirror'),
    picture: at('uPicture'),
    tint: at('uTint'),
    height: at('uHeight'),
    right: at('uRight'),
    out: at('uOut'),
    room: at('uRoom'),
    lamp: at('uLamp'),
    eyeAt: at('uEyeAt'),
    sheen: at('uSheen'),
    foil: at('uFoil'),
    deboss: at('uDeboss'),
    bled: at('uBled'),
    shape: at('uShape'),
    reach: at('uReach'),
    deep: at('uDeep'),
    stack: at('uStack'),
    round: at('uRound'),
    spine: at('uSpine'),
  };
}

function createBoardShadowProgram(gl: WebGL2RenderingContext) {
  const program = link(gl, shadowVertex, boardShadowFragment, ['aCorner']);
  const at = (name: string) => gl.getUniformLocation(program, name);
  return {
    program,
    origin: at('uOrigin'),
    unit: at('uUnit'),
    run: at('uRun'),
    size: at('uSize'),
    reach: at('uReach'),
    round: at('uRound'),
    raised: at('uRaised'),
    lean: at('uLean'),
    bounds: at('uBounds'),
    shade: at('uShade'),
    strength: at('uStrength'),
  };
}

function createShadowProgram(gl: WebGL2RenderingContext) {
  const program = link(gl, shadowVertex, shadowFragment, ['aCorner']);
  const at = (name: string) => gl.getUniformLocation(program, name);
  return {
    program,
    origin: at('uOrigin'),
    unit: at('uUnit'),
    line: at('uLine'),
    across: at('uAcross'),
    radius: at('uRadius'),
    leaf: at('uLeaf'),
    round: at('uRound'),
    lean: at('uLean'),
    centre: at('uCentre'),
    eye: at('uEye'),
    shade: at('uShade'),
    strength: at('uStrength'),
    near: at('uNear'),
  };
}

const TURNS = 6;

function edgeOf(look: Look, h: number) {
  const corner = look.round > 0 ? look.round + look.reach : 0;
  const far = 1 + look.reach;
  const outline: { u: number; v: number; nu: number; nv: number; along: number }[] = [];
  let along = 0;
  const add = (u: number, v: number, nu: number, nv: number) => {
    const last = outline.at(-1);
    if (last) along += Math.hypot(u - last.u, v - last.v);
    outline.push({ u, v, nu, nv, along });
  };
  for (const [middle, from] of [
    [-look.reach + corner, -Math.PI / 2],
    [h + look.reach - corner, 0],
  ] as const) {
    if (corner === 0) {
      add(far, middle, 1, 0);
      continue;
    }
    for (let step = 0; step <= TURNS; step++) {
      const angle = from + (Math.PI / 2) * (step / TURNS);
      add(
        far - corner + corner * Math.cos(angle),
        middle + corner * Math.sin(angle),
        Math.cos(angle),
        Math.sin(angle),
      );
    }
  }
  return outline;
}

const UP: Vec3 = [0, 0, 1];

function lit(out: Vec3) {
  const square = Math.max(0, out[0] * LIGHT[0] + out[1] * LIGHT[1] + out[2] * LIGHT[2]) / LIGHT[2];
  return DARK + (1 - DARK) * Math.min(square, BRIGHT);
}

function readLook(el: HTMLElement | undefined, bleed: { x: number; y: number }): Look {
  if (!el)
    return {
      depth: 0,
      reach: 0,
      sheen: 0,
      foil: 0,
      deboss: 0,
      bled: 0,
      tint: GREY,
      round: 0,
      spine: 0,
    };
  const style = getComputedStyle(el);
  const read = (name: string, most: number) => {
    const value = Number.parseFloat(style.getPropertyValue(name));
    return Number.isFinite(value) ? Math.min(most, Math.max(0, value)) : 0;
  };
  return {
    depth: read('--book-cover-depth', 0.1),
    reach: read('--book-cover-overhang', Math.min(bleed.x, bleed.y) * 0.6),
    sheen: read('--book-cover-sheen', 1),
    foil: read('--book-cover-foil', 1),
    deboss: read('--book-cover-deboss', 1),
    bled: read('--book-cover-bled', 1),
    tint: colourOf(style.getPropertyValue('--book-board')) ?? GREY,
    round: read('--book-page-radius', 0.25),
    spine: read('--book-spine-radius', 0.25),
  };
}

type CanvasRenderer = NonNullable<ReturnType<typeof createCanvasRenderer>>;

export { createCanvasRenderer };
export type { CanvasRenderer, CanvasRendererOptions };
