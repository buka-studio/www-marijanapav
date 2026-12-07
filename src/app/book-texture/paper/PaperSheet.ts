import {
  LAMP,
  lightOf,
  PAGE_FRAGMENT,
  PaperBake,
  RESTING,
  type Light,
  type PageDials,
  type PaperLook,
} from '~/src/components/book-paper';

import { watchLight } from '../cover';

interface DrawableCanvas extends HTMLCanvasElement {
  requestPaint(): void;
  updateElementGeometry(element: Element, options: { canvasTransform: DOMMatrix }): void;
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

export type Inking = 'html' | 'none';
export type PageLook = PaperLook & PageDials;

const MOST_DENSE = 2;
const GUTTER = 0.12;

function canDrawHtml() {
  return (
    'requestPaint' in HTMLCanvasElement.prototype &&
    typeof WebGL2RenderingContext !== 'undefined' &&
    'texElementSubImage2D' in WebGL2RenderingContext.prototype
  );
}

export default class PaperSheet {
  private canvas?: DrawableCanvas;
  private gl?: ElementContext;
  private bake?: PaperBake;
  private page?: WebGLProgram;
  private ink?: WebGLTexture;
  private ready = false;

  private look?: PageLook;
  private light: Light = RESTING;
  private box = { width: 0, height: 0 };
  private grid = { width: 0, height: 0 };
  private inkStale = true;
  private frame = 0;
  private listeners = new Set<() => void>();
  private inking_: Inking = 'html';

  public bind = (canvas: HTMLCanvasElement | null) => {
    if (!canvas) return;
    const gl = canDrawHtml()
      ? (canvas.getContext('webgl2', {
          alpha: false,
          antialias: false,
          depth: false,
          stencil: false,
        }) as ElementContext | null)
      : null;
    if (!gl) {
      this.tell('none');
      return;
    }
    this.canvas = canvas as DrawableCanvas;
    this.gl = gl;
    this.build();

    const resize = new ResizeObserver(([entry]) => this.fit(entry!));
    try {
      resize.observe(canvas, { box: 'device-pixel-content-box' });
    } catch {
      resize.observe(canvas);
    }

    const onPaint = (event: Event) => {
      const changed = (event as Event & { changedElements?: readonly Element[] }).changedElements;
      if (changed?.length) this.inkStale = true;
      this.draw();
    };
    const onLost = (event: Event) => {
      event.preventDefault();
      this.forget();
    };
    const onRestored = () => {
      this.build();
    };
    const reink = () => {
      this.inkStale = true;
      this.ask();
    };
    canvas.addEventListener('paint', onPaint);
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    document.fonts.addEventListener('loadingdone', reink);
    const unwatch = watchLight((light) => {
      this.light = light;
      if (this.look?.follow) this.ask();
    });

    return () => {
      resize.disconnect();
      unwatch();
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      canvas.removeEventListener('paint', onPaint);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      document.fonts.removeEventListener('loadingdone', reink);
      this.bake?.release();
      gl.deleteTexture(this.ink ?? null);
      this.forget();
      this.gl = undefined;
      this.canvas = undefined;
      setTimeout(() => {
        if (!canvas.isConnected && !gl.isContextLost()) {
          gl.getExtension('WEBGL_lose_context')?.loseContext();
        }
      });
    };
  };

  public watch = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public inking = () => this.inking_;

  public dress(look: PageLook) {
    this.look = look;
    this.ask();
  }

  private tell(inking: Inking) {
    if (inking === this.inking_) return;
    this.inking_ = inking;
    for (const listener of this.listeners) listener();
  }

  private forget() {
    this.bake = undefined;
    this.page = undefined;
    this.ink = undefined;
    this.ready = false;
  }

  private build() {
    const gl = this.gl!;
    const bake = new PaperBake(gl);
    this.bake = bake;
    this.page = bake.program(PAGE_FRAGMENT);
    this.ink = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.ink);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.inkStale = true;
    this.ready = false;
    void bake.compiled().then(() => {
      if (this.bake !== bake) return;
      this.ready = true;
      this.ask();
    });
  }

  private fit(entry: ResizeObserverEntry) {
    const canvas = this.canvas;
    if (!canvas) return;
    const content = entry.contentBoxSize[0]!;
    const device = entry.devicePixelContentBoxSize?.[0];
    const ratio = Math.min(window.devicePixelRatio || 1, MOST_DENSE);
    this.box = { width: content.inlineSize, height: content.blockSize };
    const exact = device !== undefined && Math.abs(device.inlineSize - this.box.width * ratio) <= 1;
    this.grid = {
      width: Math.max(1, exact ? device.inlineSize : Math.round(this.box.width * ratio)),
      height: Math.max(1, exact ? device.blockSize : Math.round(this.box.height * ratio)),
    };
    if (canvas.width !== this.grid.width) canvas.width = this.grid.width;
    if (canvas.height !== this.grid.height) canvas.height = this.grid.height;
    this.inkStale = true;
    this.place();
    this.ask();
  }

  private place() {
    const content = this.content();
    if (!content) return;
    try {
      this.canvas!.updateElementGeometry(content, { canvasTransform: new DOMMatrix() });
    } catch {}
  }

  private ask() {
    const canvas = this.canvas;
    if (!canvas || !this.ready) return;
    if (this.inkStale) {
      canvas.requestPaint();
    } else if (this.frame === 0) {
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this.draw();
      });
    }
  }

  private content() {
    return this.canvas?.firstElementChild ?? undefined;
  }

  private takeInk() {
    const gl = this.gl!;
    const { width, height } = this.grid;
    const content = this.content();
    if (!content || this.box.width === 0) return;
    gl.bindTexture(gl.TEXTURE_2D, this.ink!);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    try {
      gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, content, {
        sx: 0,
        sy: 0,
        swidth: this.box.width,
        sheight: this.box.height,
        width,
        height,
      });
      this.inkStale = false;
    } catch {
      this.inkStale = true;
    }
  }

  private draw() {
    const { gl, look, bake, page } = this;
    if (!gl || !look || !bake || !page || !this.ready || gl.isContextLost()) return;
    if (this.grid.width === 0) return;
    if (this.inkStale) this.takeInk();
    const density = this.grid.width / this.box.width;
    bake.press(look, density);

    const follow = look.follow;
    const [lightX, lightY] = lightOf(look, {
      x: LAMP.x + follow * (this.light.x - RESTING.x),
      y: LAMP.y + follow * (this.light.y - RESTING.y),
    });
    gl.viewport(0, 0, this.grid.width, this.grid.height);
    gl.useProgram(page);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.ink!);
    gl.uniform1i(bake.at(page, 'uInk'), 0);
    bake.surface(page, 1);
    gl.uniform2f(bake.at(page, 'uGrid'), this.grid.width, this.grid.height);
    gl.uniform2f(bake.at(page, 'uLight'), lightX, lightY);
    gl.uniform1f(bake.at(page, 'uBite'), look.inkBite * Math.min(1, density / 2));
    gl.uniform1f(bake.at(page, 'uCovers'), look.stock.inkCovers ? 1 : 0);
    gl.uniform1f(bake.at(page, 'uGutter'), GUTTER * look.gutter);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
