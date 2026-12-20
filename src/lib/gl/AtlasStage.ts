import { loadImage } from './loadImage';
import { Program, type ShaderSource, type Uniforms } from './Program';
import { Surface } from './Surface';
import { Texture } from './Texture';

export interface AtlasStageLook<Name extends string> {
  src: string;
  shader: ShaderSource;
  uniforms: readonly Name[];
}

export interface AtlasStageEvents {
  ready: () => void;
  failed: (error: unknown) => void;
}

export type AtlasPaint<Name extends string> = (
  gl: WebGL2RenderingContext,
  uniforms: Uniforms<Name>,
) => void;

export class AtlasStage<Name extends string> {
  private surface: Surface | undefined;
  private program: Program<Name> | undefined;
  private texture: Texture | undefined;
  private picture: HTMLImageElement | undefined;
  private pictured = false;
  private failed = false;
  private width = 0;
  private height = 0;

  constructor(
    private readonly look: AtlasStageLook<Name>,
    private readonly events: AtlasStageEvents,
  ) {}

  mount(host: HTMLElement) {
    const canvas = document.createElement('canvas');
    const pixels = this.pixels();

    canvas.width = pixels.width;
    canvas.height = pixels.height;

    const surface = Surface.on(
      canvas,
      { powerPreference: 'high-performance' },
      { restored: this.build },
    );
    if (!surface) {
      this.fail(new Error('WebGL 2 is not available.'));
      return;
    }

    canvas.className = 'block size-full';
    host.appendChild(canvas);
    this.surface = surface;
    this.build();

    loadImage(this.look.src).then(
      (picture) => {
        if (this.surface === surface) {
          this.picture = picture;
          this.show();
        }
      },
      (error: unknown) => {
        if (this.surface === surface) {
          this.fail(error);
        }
      },
    );
  }

  unmount() {
    const { surface } = this;
    if (!surface) {
      return;
    }

    this.surface = undefined;
    this.program = undefined;
    this.texture = undefined;
    this.picture = undefined;
    this.pictured = false;
    surface.canvas.remove();
    surface.dispose();
  }

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
  }

  draw(paint: AtlasPaint<Name>) {
    const { surface, program } = this;
    const pixels = this.pixels();
    if (!surface || !program || surface.lost || !pixels.width || !pixels.height) {
      return false;
    }

    surface.resize(pixels.width, pixels.height);
    surface.clear();

    const uniforms = this.pictured ? program.use() : undefined;
    if (program.failure !== undefined) {
      this.fail(new Error(program.failure));
    }
    if (!uniforms) {
      return false;
    }

    paint(surface.gl, uniforms);

    return true;
  }

  private pixels() {
    const ratio = Surface.ratio();

    return { width: Math.floor(this.width * ratio), height: Math.floor(this.height * ratio) };
  }

  private build = () => {
    const { surface, look } = this;
    if (!surface) {
      return;
    }

    const { gl } = surface;

    this.program = new Program(gl, look.shader, look.uniforms);
    this.texture = new Texture(gl, { flip: true, srgb: true });
    this.pictured = false;
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    this.show();
  };

  private show() {
    const { texture, picture } = this;
    if (!texture || !picture) {
      return;
    }

    texture.image(picture);
    this.pictured = true;
    this.events.ready();
  }

  private fail(error: unknown) {
    if (this.failed) {
      return;
    }

    this.failed = true;
    this.events.failed(error);
  }
}
