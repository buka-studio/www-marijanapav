import type { Laid, Strip } from '../core';
import type { Vec3 } from '../gl/mesh';
import { releaseWhenGone } from '../gl/release';
import { createStripPainter, layStrip, reachOf, type StripPainter } from '../gl/strip';

interface Lie {
  strip: Strip;
  h: number;
  lone: boolean;
}

// its buffer grows a step at a time and is let go once it is this much too big
const ROOM = { step: 64, loose: 0.4 };

const number = (style: CSSStyleDeclaration, name: string) =>
  Number.parseFloat(style.getPropertyValue(name)) || 0;

// the ribbon over folding pages: the cloth a page canvas draws, on a canvas of its own
// no bigger than the ribbon, which it follows about. it is laid out against the right page
function createStripCanvas(canvas: HTMLCanvasElement) {
  const page = canvas.parentElement;
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    depth: true,
    stencil: false,
    premultipliedAlpha: true,
    // a renderer taking over copies what is drawn here
    preserveDrawingBuffer: true,
  });
  if (!context || !page) return undefined;
  const gl = context;

  let painter: StripPainter | undefined;
  let buffer: WebGLBuffer | null = null;
  const lain: Laid = { places: new Float64Array(0), runs: [], width: 0 };
  let size = 0;
  let verso = 0;
  let shade: Vec3 = [0, 0, 0];
  let lie: Lie | undefined;
  let painted = '';
  let placed = '';

  const ready = () => {
    painter = createStripPainter(gl);
    buffer = gl.createBuffer();
  };
  ready();

  const room = (needed: number, has: number) =>
    needed > has || needed < has * ROOM.loose ? Math.ceil(needed / ROOM.step) * ROOM.step : has;

  function paint() {
    if (!painter || !lie || size <= 0) return;
    const { strip, h, lone } = lie;
    const reach = reachOf(layStrip(strip, lain), h);
    if (!reach) return;
    const left = Math.floor(reach.left * size);
    const top = Math.floor(reach.top * size);
    const width = room(Math.ceil(reach.right * size) - left, canvas.width);
    const height = room(Math.ceil(reach.bottom * size) - top, canvas.height);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const share = (pixels: number, of: number) => `${((pixels / of) * 100).toFixed(4)}%`;
    const tall = h * size;
    const box = [share(left, size), share(top, tall), share(width, size), share(height, tall)];
    if (box.join() !== placed) {
      placed = box.join();
      [canvas.style.left, canvas.style.top, canvas.style.width, canvas.style.height] = box;
    }

    const beside = lone ? verso : 1;
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    painter.paint(
      strip,
      {
        origin: [(-left / width) * 2 - 1, 1 + (top / height) * 2],
        unit: [(2 * size) / width, (-2 * size) / height],
        h,
      },
      shade,
      // its shadow falls on the pages and no further
      [
        Math.round(-beside * size) - left,
        height + top - Math.round(tall),
        Math.round((1 + beside) * size),
        Math.round(tall),
      ],
      lain,
    );
  }

  const resize = new ResizeObserver(([entry]) => {
    if (!entry) return;
    const style = getComputedStyle(canvas);
    const pixels = canvas.ownerDocument.defaultView?.devicePixelRatio ?? 1;
    const small = number(style, '--book-canvas-scale');
    const most = number(style, '--book-canvas-max-density');
    const density =
      (small > 0 && small < 1 ? small : 1) * (most > 0 ? Math.min(1, most / pixels) : 1);
    size = entry.contentBoxSize[0]!.inlineSize * pixels * density;
    verso = Math.min(1, Math.max(0, number(style, '--book-verso')));
    const channels = style
      .getPropertyValue('--book-shade')
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    shade = [(channels[0] ?? 0) / 255, (channels[1] ?? 0) / 255, (channels[2] ?? 0) / 255];
    painted = '';
    paint();
  });
  try {
    // this box changes with the zoom too
    resize.observe(page, { box: 'device-pixel-content-box' });
  } catch {
    resize.observe(page);
  }

  const onLost = (event: Event) => {
    event.preventDefault();
    painter = undefined;
  };
  const onRestored = () => {
    ready();
    painted = '';
    paint();
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  return {
    lay(strip: Strip, h: number, lone: boolean) {
      lie = { strip, h, lone };
      const { points, count } = strip;
      let shape = `${count} ${h} ${lone} ${strip.colour} ${strip.opacity} ${strip.width} ${strip.side} ${strip.gap} ${strip.held} ${strip.lift} ${strip.from} ${strip.joint}`;
      for (let at = 0; at < count * 2; at++) shape += ` ${points[at]}`;
      if (shape === painted) return;
      painted = shape;
      paint();
    },

    release() {
      resize.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      painter?.release();
      gl.deleteBuffer(buffer);
      lie = painter = undefined;
      for (const side of ['left', 'top', 'width', 'height'] as const) canvas.style[side] = '';
      releaseWhenGone(canvas, gl);
    },
  };
}

type StripCanvas = NonNullable<ReturnType<typeof createStripCanvas>>;

export { createStripCanvas };
export type { StripCanvas };
