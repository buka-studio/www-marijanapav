export interface ShaderSource {
  vertex: string;
  fragment: string;
}

export type Uniforms<Name extends string> = Record<Name, WebGLUniformLocation | null>;

export type LinkProgress = 'linking' | 'linked' | 'unknown';

export class Program<Name extends string> {
  failure: string | undefined;

  private readonly program: WebGLProgram | null;
  private readonly shaders: WebGLShader[] = [];
  private uniforms: Uniforms<Name> | undefined;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    source: ShaderSource,
    private readonly names: readonly Name[],
  ) {
    this.program = gl.createProgram();
    if (!this.program) {
      return;
    }

    this.attach(this.program, gl.VERTEX_SHADER, source.vertex);
    this.attach(this.program, gl.FRAGMENT_SHADER, source.fragment);
    gl.linkProgram(this.program);
    gl.flush();
  }

  get progress(): LinkProgress {
    const { gl, program } = this;
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    if (!parallel || !program) {
      return 'unknown';
    }

    return gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR) ? 'linked' : 'linking';
  }

  use() {
    this.uniforms ??= this.locate();
    if (this.uniforms) {
      this.gl.useProgram(this.program);
    }

    return this.uniforms;
  }

  private attach(program: WebGLProgram, type: number, source: string) {
    const { gl } = this;
    const shader = gl.createShader(type);
    if (!shader) {
      return;
    }

    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    this.shaders.push(shader);
  }

  private locate() {
    const { gl, program } = this;
    if (!program || this.failure !== undefined || gl.isContextLost()) {
      return undefined;
    }

    const linked = gl.getProgramParameter(program, gl.LINK_STATUS);
    if (!linked && gl.isContextLost()) {
      return undefined;
    }

    if (!linked) {
      this.failure = this.report(program);
    }
    for (const shader of this.shaders.splice(0)) {
      gl.deleteShader(shader);
    }
    if (!linked) {
      return undefined;
    }

    return Object.fromEntries(
      this.names.map((name) => [name, gl.getUniformLocation(program, name)]),
    ) as Uniforms<Name>;
  }

  private report(program: WebGLProgram) {
    const { gl } = this;
    const logs = [
      gl.getProgramInfoLog(program),
      ...this.shaders.map((shader) => gl.getShaderInfoLog(shader)),
    ];

    return logs.filter(Boolean).join('\n') || 'The shader program did not link.';
  }
}
