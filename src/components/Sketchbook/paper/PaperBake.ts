import { pulpOf, SWATCH, type PaperLook } from './look';
import { PAPER_VERTEX, PULP_FRAGMENT, RELIEF_FRAGMENT } from './shader';

const POLL = 4;

export default class PaperBake {
  public readonly relief: WebGLTexture;
  public readonly sheet: WebGLTexture;
  public across = 0;

  private felt: WebGLTexture;
  private frame: WebGLFramebuffer;
  private corners: WebGLVertexArrayObject;
  private pulp: WebGLProgram;
  private emboss: WebGLProgram;
  private programs: WebGLProgram[] = [];
  private uniforms = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  private pressed = '';

  constructor(
    private gl: WebGL2RenderingContext,
    private smooth = false,
  ) {
    this.pulp = this.program(PULP_FRAGMENT);
    this.emboss = this.program(RELIEF_FRAGMENT);
    this.felt = this.blank();
    this.relief = this.blank(smooth);
    this.sheet = this.blank(smooth);
    this.frame = gl.createFramebuffer();
    this.corners = gl.createVertexArray();
  }

  public program(fragment: string) {
    const gl = this.gl;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, PAPER_VERTEX],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    this.programs.push(program);
    return program;
  }

  public at(program: WebGLProgram, name: string) {
    let known = this.uniforms.get(program);
    if (!known) {
      known = new Map();
      this.uniforms.set(program, known);
    }
    let location = known.get(name);
    if (location === undefined) {
      location = this.gl.getUniformLocation(program, name);
      known.set(name, location);
    }
    return location;
  }

  public compiled() {
    const gl = this.gl;
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    return new Promise<void>((resolve) => {
      const check = () => {
        const done =
          !parallel ||
          gl.isContextLost() ||
          this.programs.every((program) =>
            gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR),
          );
        if (!done) return void setTimeout(check, POLL);
        for (const program of this.programs) {
          if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
            console.error(gl.getProgramInfoLog(program));
          }
        }
        resolve();
      };
      check();
    });
  }

  public finished() {
    const gl = this.gl;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    return new Promise<void>((resolve) => {
      const check = () => {
        if (!sync || gl.isContextLost()) return resolve();
        if (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED)
          return void setTimeout(check, POLL);
        gl.deleteSync(sync);
        resolve();
      };
      setTimeout(check, 0);
    });
  }

  public press(look: PaperLook, density: number) {
    const gl = this.gl;
    const across = Math.max(1, Math.round(SWATCH * density));
    const recipe = pulpOf(look);
    const key = JSON.stringify([recipe, across]);
    if (key === this.pressed) return;
    this.pressed = key;
    this.across = across;

    const view = gl.getParameter(gl.VIEWPORT) as Int32Array;
    const blending = gl.isEnabled(gl.BLEND);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.corners);
    for (const texture of [this.felt, this.relief, this.sheet]) this.sized(texture, across);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.viewport(0, 0, across, across);

    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.felt, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, this.sheet, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.useProgram(this.pulp);
    gl.uniform1f(this.at(this.pulp, 'uGrid'), across);
    for (const [name, value] of Object.entries(recipe)) {
      if (typeof value === 'number') gl.uniform1f(this.at(this.pulp, name), value);
      else gl.uniform3fv(this.at(this.pulp, name), value);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.relief, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, null, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
    gl.useProgram(this.emboss);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.felt);
    gl.uniform1i(this.at(this.emboss, 'uFelt'), 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null);
    gl.viewport(view[0]!, view[1]!, view[2]!, view[3]!);
    if (blending) gl.enable(gl.BLEND);
    this.sized(this.felt, 1);
    if (!this.smooth) return;
    for (const texture of [this.relief, this.sheet]) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
  }

  public surface(program: WebGLProgram, firstUnit: number, relief = 'uRelief', sheet = 'uSheet') {
    const gl = this.gl;
    [this.relief, this.sheet].forEach((texture, n) => {
      gl.activeTexture(gl.TEXTURE0 + firstUnit + n);
      gl.bindTexture(gl.TEXTURE_2D, texture);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(this.at(program, relief), firstUnit);
    gl.uniform1i(this.at(program, sheet), firstUnit + 1);
  }

  public release() {
    const gl = this.gl;
    this.programs.forEach((program) => gl.deleteProgram(program));
    this.programs = [];
    [this.felt, this.relief, this.sheet].forEach((texture) => gl.deleteTexture(texture));
    gl.deleteFramebuffer(this.frame);
    gl.deleteVertexArray(this.corners);
    this.uniforms.clear();
  }

  private blank(smooth = false) {
    const gl = this.gl;
    const texture = gl.createTexture();
    const wrap = smooth ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      smooth ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    this.sized(texture, 1);
    return texture;
  }

  private sized(texture: WebGLTexture, across: number) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, across, across, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  }
}
