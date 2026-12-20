const ATTRIBUTES: WebGLContextAttributes = {
  alpha: true,
  antialias: false,
  depth: false,
  stencil: false,
  premultipliedAlpha: true,
};

const MAX_RATIO = 2;

export interface SurfaceEvents {
  lost?: () => void;
  restored?: () => void;
}

export class Surface {
  private constructor(
    readonly canvas: HTMLCanvasElement,
    readonly gl: WebGL2RenderingContext,
    private readonly events: SurfaceEvents,
  ) {
    canvas.addEventListener('webglcontextlost', this.onLost);
    canvas.addEventListener('webglcontextrestored', this.onRestored);
  }

  static on(
    canvas: HTMLCanvasElement,
    attributes: WebGLContextAttributes = {},
    events: SurfaceEvents = {},
  ) {
    const gl = canvas.getContext('webgl2', { ...ATTRIBUTES, ...attributes });

    return gl ? new Surface(canvas, gl, events) : undefined;
  }

  static ratio() {
    return Math.min(Math.max(window.devicePixelRatio || 1, 1), MAX_RATIO);
  }

  get lost() {
    return this.gl.isContextLost();
  }

  resize(width: number, height: number) {
    const { canvas } = this;
    if (canvas.width === width && canvas.height === height) {
      return false;
    }

    canvas.width = width;
    canvas.height = height;

    return true;
  }

  clear() {
    const { gl } = this;

    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  dispose() {
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored);
    if (!this.lost) {
      this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  }

  private onLost = (event: Event) => {
    if (this.events.restored) {
      event.preventDefault();
    }
    this.events.lost?.();
  };

  private onRestored = () => {
    this.events.restored?.();
  };
}
