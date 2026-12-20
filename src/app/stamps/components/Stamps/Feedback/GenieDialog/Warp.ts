import { Program, type Uniforms } from '~/src/lib/gl/Program';
import { Surface } from '~/src/lib/gl/Surface';
import { Texture } from '~/src/lib/gl/Texture';

import fragment from './Warp.frag';
import vertex from './Warp.vert';

export interface Place {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WarpLook {
  range: { left: number; right: number };
  motionBlur: number;
  easing: number;
}

export type WarpSide = 'top' | 'bottom';

const UNIFORMS = [
  'uTexture',
  'uPlace',
  'uSize',
  'uRangeLeft',
  'uRangeRight',
  'uMotionBlur',
  'uEasingFunction',
  'uIsReversed',
  'uProgress',
  'uSide',
] as const;

type Uniform = (typeof UNIFORMS)[number];

export class Warp {
  lost = false;

  private readonly texture: Texture;
  private size = { width: 0, height: 0 };
  private box = { width: 1, height: 1 };
  private held = false;
  private allocated = false;
  private progress = 0;
  private reversed = false;
  private side: WarpSide = 'bottom';
  private frame = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private finish: (() => void) | undefined;

  private constructor(
    private readonly surface: Surface,
    private readonly uniforms: Uniforms<Uniform>,
    look: WarpLook,
  ) {
    const { gl } = surface;

    gl.uniform1i(uniforms.uTexture, 0);
    gl.uniform1f(uniforms.uRangeLeft, look.range.left / 100);
    gl.uniform1f(uniforms.uRangeRight, look.range.right / 100);
    gl.uniform1f(uniforms.uMotionBlur, look.motionBlur / 100);
    gl.uniform1i(uniforms.uEasingFunction, look.easing);
    gl.uniform4f(uniforms.uPlace, 0, 0, 1, 1);
    gl.clearColor(0, 0, 0, 0);
    this.texture = new Texture(gl, { flip: true, premultiply: true });
  }

  static on(canvas: HTMLCanvasElement, look: WarpLook) {
    let warp: Warp | undefined;
    const surface = Surface.on(
      canvas,
      { powerPreference: 'high-performance' },
      { lost: () => warp?.onLost() },
    );
    const uniforms = surface && new Program(surface.gl, { vertex, fragment }, UNIFORMS).use();

    if (surface && uniforms) {
      warp = new Warp(surface, uniforms, look);
    } else {
      surface?.dispose();
    }

    return warp;
  }

  get canvas() {
    return this.surface.canvas;
  }

  fit(box: { width: number; height: number }, ratio: number, exact?: ResizeObserverSize) {
    const width = Math.round(box.width * ratio);
    const height = Math.round(box.height * ratio);
    const snapped = exact && Math.abs(exact.inlineSize - width) <= 1;

    this.box = { width: box.width || 1, height: box.height || 1 };
    this.resize(snapped ? exact.inlineSize : width, snapped ? exact.blockSize : height);
  }

  image(source: TexImageSource, width: number, height: number) {
    this.texture.image(source);
    this.allocated = false;
    this.keep(width, height);
  }

  element(element: Element, cssWidth: number, cssHeight: number) {
    const { gl } = this.surface;
    const scale = this.canvas.width / this.box.width;
    const width = Math.max(1, Math.round(cssWidth * scale));
    const height = Math.max(1, Math.round(cssHeight * scale));

    if (!this.allocated || this.size.width !== width || this.size.height !== height) {
      this.texture.allocate(width, height);
      this.size = { width, height };
      this.allocated = true;
      this.held = false;
    }

    try {
      gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, element, {
        sx: 0,
        sy: 0,
        swidth: cssWidth,
        sheight: cssHeight,
        width,
        height,
      });
    } catch {
      return false;
    }

    this.keep(width, height);

    return true;
  }

  place(place: Place) {
    const { width, height } = this.box;

    this.surface.gl.uniform4f(
      this.uniforms.uPlace,
      place.x / width,
      1 - (place.y + place.height) / height,
      place.width / width,
      place.height / height,
    );
  }

  play(reversed: boolean, side: WarpSide, duration: number) {
    this.stop();
    this.reversed = reversed;
    this.side = side;

    const start = performance.now();

    return new Promise<void>((resolve) => {
      const end = () => {
        this.stop();
        this.draw(1);
      };
      const step = () => {
        const progress = duration > 0 ? (performance.now() - start) / duration : 1;

        if (progress >= 1) {
          end();
          return;
        }

        this.draw(progress);
        this.frame = requestAnimationFrame(step);
      };

      this.finish = resolve;
      this.draw(0);
      this.frame = requestAnimationFrame(step);
      this.timer = setTimeout(end, duration + 200);
    });
  }

  draw(progress = this.progress) {
    const { uniforms } = this;
    const { gl } = this.surface;

    this.progress = progress;
    this.surface.clear();

    if (!this.held) {
      return;
    }

    gl.uniform1f(uniforms.uProgress, progress);
    gl.uniform1i(uniforms.uIsReversed, this.reversed ? 1 : 0);
    gl.uniform1i(uniforms.uSide, this.side === 'top' ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  clear() {
    this.stop();
    this.held = false;
    this.draw(0);
  }

  dispose() {
    this.stop();
    this.surface.dispose();
    this.lost = true;
  }

  private resize(width: number, height: number) {
    if (this.surface.resize(width, height)) {
      this.draw();
    }
  }

  private keep(width: number, height: number) {
    this.size = { width, height };
    this.held = true;
    this.surface.gl.uniform2f(this.uniforms.uSize, width, height);
  }

  private stop() {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timer);
    this.finish?.();
    this.finish = undefined;
  }

  private onLost() {
    this.lost = true;
    this.stop();
  }
}
