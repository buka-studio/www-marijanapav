import type { Light } from './light';
import { seeded, type CoverLook } from './look';
import { revealPass, type Reveal } from './reveal';
import { lightPass, reliefPass, type Pass } from './shader';

type Vec3 = [number, number, number];

type Relief = { frame: WebGLFramebuffer; layers: WebGLTexture[]; width: number; height: number };

export type Order = {
  look: CoverLook;
  width: number;
  height: number;
  light: Light;
  stamp?: HTMLCanvasElement;
  lettered: number;
  turn: number;
};

export type Coat = { to: WebGLTexture; progress: number };

// the coats come in one over another, oldest first, over what was there or over the bare sheet
export type Showing = {
  coats: Coat[];
  under?: WebGLTexture;
  width: number;
  height: number;
  reveal: Reveal;
};

const HOME: Light = { x: -0.5, y: -0.65 };
const LAYERS = ['uLeaned', 'uMarked', 'uToned'];
const IDLE = 6000;

let swatch: CanvasRenderingContext2D | undefined;

export function srgb(colour: string): Vec3 {
  swatch ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  swatch.fillStyle = '#000';
  swatch.fillRect(0, 0, 1, 1);
  swatch.fillStyle = colour;
  swatch.fillRect(0, 0, 1, 1);
  const [red, green, blue] = swatch.getImageData(0, 0, 1, 1).data;
  return [red! / 255, green! / 255, blue! / 255];
}

function compiled(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

// one webgl context for every cover on the page: it paints, the cover copies, and it lets go when idle
export default class CoverPress {
  public epoch = 0;

  private canvas?: HTMLCanvasElement;
  private gl?: WebGL2RenderingContext | null;
  private programs = new Map<string, WebGLProgram | undefined>();
  private uniforms = new WeakMap<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  private stamp?: WebGLTexture;
  private relief?: Relief;
  private easel?: WebGLFramebuffer;
  private scratch?: { sheet: WebGLTexture; width: number; height: number };
  private baked?: Order;
  private lent = 0;
  private idle = 0;

  public sheet(width: number, height: number, from?: TexImageSource) {
    const gl = this.ready();
    if (!gl) return undefined;
    const sheet = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sheet);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
      gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (from) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, from);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    this.lent++;
    return sheet;
  }

  public drop(sheet: WebGLTexture | undefined, epoch: number) {
    if (!sheet || epoch !== this.epoch) return;
    this.gl?.deleteTexture(sheet);
    this.lent--;
    this.rest();
  }

  // onto a sheet of the caller's, or onto the press's own when the picture is shown at once
  public paint(order: Order, onto?: WebGLTexture) {
    const gl = this.ready();
    if (!gl) return undefined;
    const { width, height } = order;
    const sheet = onto ?? this.own(gl, width, height);
    const known = this.baked;
    const same =
      known?.look === order.look &&
      known.stamp === order.stamp &&
      known.lettered === order.lettered &&
      known.width === width &&
      known.height === height &&
      known.turn === order.turn;
    if (!same && !this.bake(gl, order)) return undefined;

    const program = this.linked(lightPass(order.look.material));
    if (!program) return undefined;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.easel!);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sheet, 0);
    this.use(gl, program, order);
    this.relief!.layers.forEach((layer, index) => {
      gl.activeTexture(gl.TEXTURE1 + index);
      gl.bindTexture(gl.TEXTURE_2D, layer);
      gl.uniform1i(this.at(program, LAYERS[index]!), 1 + index);
    });
    gl.uniform3fv(this.at(program, 'uLight'), this.lit(order));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.rest();
    return sheet;
  }

  public show(pen: CanvasRenderingContext2D, showing: Showing) {
    const gl = this.ready();
    const program = gl && this.linked(revealPass);
    if (!gl || !program) return;
    const { width, height, reveal } = showing;
    const canvas = this.canvas!;
    if (canvas.width < width || canvas.height < height) {
      canvas.width = Math.max(canvas.width, width);
      canvas.height = Math.max(canvas.height, height);
    }
    gl.viewport(0, 0, width, height);
    gl.useProgram(program);
    const { coats, under } = showing;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, under ?? coats[0]!.to);
    gl.uniform1i(this.at(program, 'uFrom'), 0);
    coats.forEach((coat, index) => {
      gl.activeTexture(gl.TEXTURE1 + index);
      gl.bindTexture(gl.TEXTURE_2D, coat.to);
      gl.uniform1i(this.at(program, `uTo${index}`), 1 + index);
    });
    gl.uniform2f(this.at(program, 'uGrid'), width, height);
    gl.uniform1f(this.at(program, 'uBare'), under ? 0 : 1);
    gl.uniform1i(this.at(program, 'uCount'), coats.length);
    gl.uniform1fv(
      this.at(program, 'uProgress'),
      coats.map((coat) => coat.progress),
    );
    for (const name of [
      'angle',
      'soft',
      'bleed',
      'turbulence',
      'scale',
      'edge',
      'grain',
    ] as const) {
      gl.uniform1f(this.at(program, `u${name[0]!.toUpperCase()}${name.slice(1)}`), reveal[name]);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    pen.drawImage(canvas, 0, canvas.height - height, width, height, 0, 0, width, height);
    this.rest();
  }

  private ready() {
    if (this.gl !== undefined) return this.gl?.isContextLost() ? null : this.gl;
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
    this.canvas = canvas;
    this.gl = gl;
    if (!gl) return null;
    canvas.addEventListener('webglcontextlost', () => {
      if (this.canvas === canvas) this.forget();
    });
    gl.disable(gl.DITHER);

    this.stamp = this.blank(gl, true);
    this.easel = gl.createFramebuffer();
    const frame = gl.createFramebuffer();
    const layers = LAYERS.map(() => this.blank(gl, false));
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    layers.forEach((layer, index) => {
      const point = gl.COLOR_ATTACHMENT0 + index;
      gl.framebufferTexture2D(gl.FRAMEBUFFER, point, gl.TEXTURE_2D, layer, 0);
    });
    gl.drawBuffers(layers.map((_, index) => gl.COLOR_ATTACHMENT0 + index));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.relief = { frame, layers, width: 1, height: 1 };
    return gl;
  }

  private forget() {
    clearTimeout(this.idle);
    this.epoch++;
    this.lent = 0;
    this.programs.clear();
    this.gl = undefined;
    this.canvas = undefined;
    this.stamp = undefined;
    this.relief = undefined;
    this.easel = undefined;
    this.scratch = undefined;
    this.baked = undefined;
  }

  private rest() {
    clearTimeout(this.idle);
    this.idle = window.setTimeout(() => {
      if (this.lent > 0) return;
      const gl = this.gl;
      this.forget();
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    }, IDLE);
  }

  private blank(gl: WebGL2RenderingContext, smooth: boolean) {
    const texture = gl.createTexture();
    const sharp = smooth ? gl.LINEAR : gl.NEAREST;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      smooth ? gl.LINEAR_MIPMAP_LINEAR : sharp,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, sharp);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA8,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array(4),
    );
    return texture;
  }

  private own(gl: WebGL2RenderingContext, width: number, height: number) {
    const held = this.scratch;
    if (held?.width === width && held.height === height) return held.sheet;
    if (held) gl.deleteTexture(held.sheet);
    const sheet = this.sheet(width, height)!;
    this.scratch = { sheet, width, height };
    this.lent--;
    return sheet;
  }

  private lit({ look, light }: Order): Vec3 {
    const { lightAngle, lightHeight, follow } = look.dials;
    const turn = (lightAngle * Math.PI) / 180;
    const low = 1 / Math.tan((lightHeight * Math.PI) / 180);
    const x = low * Math.cos(turn) + follow * (light.x - HOME.x);
    const y = -low * Math.sin(turn) + follow * (light.y - HOME.y);
    const long = Math.hypot(x, y, 1);
    return [x / long, y / long, 1 / long];
  }

  private linked({ name, vertex, fragment }: Pass) {
    if (this.programs.has(name)) return this.programs.get(name);
    const gl = this.gl!;
    const program = gl.createProgram();
    const shaders = [
      compiled(gl, gl.VERTEX_SHADER, vertex),
      compiled(gl, gl.FRAGMENT_SHADER, fragment),
    ];
    for (const shader of shaders) gl.attachShader(program, shader);
    gl.linkProgram(program);
    const linked = gl.getProgramParameter(program, gl.LINK_STATUS) as boolean;
    if (!linked && !gl.isContextLost()) {
      console.error(name, ...shaders.map((shader) => gl.getShaderInfoLog(shader)));
    }
    for (const shader of shaders) gl.deleteShader(shader);
    this.programs.set(name, linked ? program : undefined);
    return this.programs.get(name);
  }

  private at(program: WebGLProgram, name: string) {
    let known = this.uniforms.get(program);
    if (!known) this.uniforms.set(program, (known = new Map()));
    let location = known.get(name);
    if (location === undefined) {
      location = this.gl!.getUniformLocation(program, name);
      known.set(name, location);
    }
    return location;
  }

  private use(gl: WebGL2RenderingContext, program: WebGLProgram, order: Order) {
    const { width, height } = order;
    gl.viewport(0, 0, width, height);
    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.stamp!);
    gl.uniform1i(this.at(program, 'uStamp'), 0);
    gl.uniform2f(this.at(program, 'uGrid'), width, height);
    gl.uniform1f(this.at(program, 'uTall'), height / width);
    gl.uniform1f(this.at(program, 'uTurn'), order.turn);
    for (const [name, value] of Object.entries(seeded(order.look.dials))) {
      const dial = this.at(program, `u${name[0]!.toUpperCase()}${name.slice(1)}`);
      if (!dial) continue;
      if (typeof value === 'number') gl.uniform1f(dial, value);
      else gl.uniform3fv(dial, srgb(value));
    }
  }

  private bake(gl: WebGL2RenderingContext, order: Order) {
    const relief = this.relief!;
    const program = this.linked(reliefPass(order.look.material));
    if (!program) return false;
    const { width, height, stamp } = order;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.stamp!);
    if (stamp) gl.texImage2D(gl.TEXTURE_2D, 0, gl.ALPHA, gl.ALPHA, gl.UNSIGNED_BYTE, stamp);
    else
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.ALPHA,
        1,
        1,
        0,
        gl.ALPHA,
        gl.UNSIGNED_BYTE,
        new Uint8Array(1),
      );
    gl.generateMipmap(gl.TEXTURE_2D);
    if (relief.width !== width || relief.height !== height) {
      for (const layer of relief.layers) {
        gl.bindTexture(gl.TEXTURE_2D, layer);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          width,
          height,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          null,
        );
      }
      relief.width = width;
      relief.height = height;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, relief.frame);
    this.use(gl, program, order);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.baked = order;
    return true;
  }
}

export const press = new CoverPress();
