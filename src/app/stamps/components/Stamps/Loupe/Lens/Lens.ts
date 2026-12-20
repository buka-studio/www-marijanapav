import { Program, type Uniforms } from '~/src/lib/gl/Program';
import { Surface } from '~/src/lib/gl/Surface';
import { Texture } from '~/src/lib/gl/Texture';
import { whenIdle } from '~/src/util';

import type LoupeSource from '../LoupeSource';
import fragment from './Lens.frag';
import vertex from './Lens.vert';

export interface LensLook {
  ior: number;
  chromaticAberration: number;
  thickness: number;
  bevelStart: number;
  oblateness: number;
  refraction: number;
}

export interface LensView {
  x: number;
  y: number;
  scale: number;
}

const UNIFORMS = [
  'uSourceTex',
  'uSourceSizePx',
  'uLensCenterPx',
  'uLensMagnification',
  'uLensIOR',
  'uAberrationAmount',
  'uLensThickness',
  'uBevelStartR',
  'uLensRadiusPx',
  'uLensOblateness',
  'uRefractionDisplacementScale',
] as const;

type Uniform = (typeof UNIFORMS)[number];

const DAMPING = 35;
const SETTLE_FRAMES = 2;

export default class Lens {
  private surface: Surface | undefined;
  private program: Program<Uniform> | undefined;
  private texture: Texture | undefined;
  private uniforms: Uniforms<Uniform> | undefined;
  private host: HTMLElement | undefined;
  private shown: LoupeSource | undefined;
  private magnification = 1;
  private watching = false;
  private settling = 0;
  private settled: ((shown: boolean) => void)[] = [];
  private frame = 0;
  private last = 0;
  private cancelFinish: (() => void) | undefined;

  constructor(
    private readonly look: LensLook,
    private size: number,
    private readonly view: () => LensView,
  ) {}

  warm() {
    if (this.surface || typeof document === 'undefined') {
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = this.pixels();

    const surface = Surface.on(canvas, {}, { lost: this.onLost });
    if (!surface) {
      return;
    }

    canvas.className = 'block size-full';
    this.surface = surface;
    this.program = new Program(surface.gl, { vertex, fragment }, UNIFORMS);
    this.finish();
  }

  mount(host: HTMLElement, size: number) {
    this.host = host;
    this.size = size;
    this.place();
  }

  unmount() {
    this.rest();
    this.watching = false;
    this.host = undefined;
    this.surface?.canvas.remove();
  }

  show(source: LoupeSource) {
    this.place();

    const { surface, texture, uniforms } = this;
    if (!surface || !texture || !uniforms) {
      return Promise.resolve(false);
    }

    if (this.shown !== source) {
      try {
        texture.image(source.bitmap);
      } catch {
        return Promise.resolve(false);
      }

      surface.gl.uniform2f(uniforms.uSourceSizePx, source.cssWidth, source.cssHeight);
      this.shown = source;
      this.magnification = 1;
      this.settling = SETTLE_FRAMES;
      this.last = performance.now();
      this.draw(this.view());
    }

    if (this.settling === 0) {
      return Promise.resolve(true);
    }

    return new Promise<boolean>((resolve) => {
      this.settled.push(resolve);
      this.run();
    });
  }

  watch(watching: boolean) {
    this.watching = watching;
    if (watching) {
      this.run();
    }
  }

  dispose() {
    this.unmount();
    this.surface?.dispose();
    this.forget();
  }

  private finish = () => {
    if (this.uniforms) {
      return;
    }

    const progress = this.program?.progress;

    if (progress === 'linked') {
      this.ready();
    } else if (progress === 'linking') {
      this.cancelFinish = whenIdle(this.finish);
    }
  };

  private ready() {
    this.warm();
    if (this.uniforms) {
      return;
    }

    const { surface, look } = this;
    const uniforms = this.program?.use();
    if (!surface || !uniforms) {
      return;
    }

    const { gl } = surface;

    gl.uniform1i(uniforms.uSourceTex, 0);
    gl.uniform1f(uniforms.uLensIOR, look.ior);
    gl.uniform1f(uniforms.uAberrationAmount, Math.max(0, look.chromaticAberration));
    gl.uniform1f(uniforms.uLensThickness, look.thickness);
    gl.uniform1f(uniforms.uBevelStartR, look.bevelStart);
    gl.uniform1f(uniforms.uLensOblateness, look.oblateness);
    gl.uniform1f(uniforms.uRefractionDisplacementScale, look.refraction);

    gl.clearColor(245 / 255, 245 / 255, 244 / 255, 1);
    this.texture = new Texture(gl);
    this.uniforms = uniforms;
  }

  private place() {
    this.ready();

    const { surface, uniforms, host, size } = this;
    if (!surface || !uniforms || !host) {
      return;
    }

    const pixels = this.pixels();

    surface.gl.uniform1f(uniforms.uLensRadiusPx, size / 2);
    if (surface.resize(pixels, pixels)) {
      this.draw(this.view());
    }

    if (surface.canvas.parentElement !== host) {
      host.appendChild(surface.canvas);
    }
  }

  private pixels() {
    return Math.floor(this.size * Surface.ratio());
  }

  private run() {
    if (this.frame === 0 && this.shown) {
      this.frame = requestAnimationFrame(this.step);
    }
  }

  private step = (now: number) => {
    this.frame = 0;

    const view = this.view();
    const elapsed = Math.max(0, now - this.last) / 1000;

    this.last = now;
    this.magnification += (view.scale - this.magnification) * (1 - Math.exp(-DAMPING * elapsed));
    this.draw(view);

    if (this.settling > 0) {
      this.settling -= 1;
      if (this.settling === 0) {
        this.settle(true);
      }
    }

    if (this.watching || this.settling > 0) {
      this.run();
    }
  };

  private draw(view: LensView) {
    const { surface, uniforms } = this;
    if (!surface || !uniforms || !this.shown) {
      return;
    }

    const { gl } = surface;

    surface.clear();
    gl.uniform2f(uniforms.uLensCenterPx, view.x, view.y);
    gl.uniform1f(uniforms.uLensMagnification, this.magnification);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private rest() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.settle(this.settling === 0);
  }

  private settle(shown: boolean) {
    const settled = this.settled;

    this.settled = [];
    for (const resolve of settled) {
      resolve(shown);
    }
  }

  private forget() {
    this.cancelFinish?.();
    this.surface = undefined;
    this.program = undefined;
    this.texture = undefined;
    this.uniforms = undefined;
    this.shown = undefined;
    this.settling = 0;
  }

  private onLost = () => {
    this.rest();
    this.surface?.canvas.remove();
    this.surface?.dispose();
    this.forget();
  };
}
