export interface TextureOptions {
  flip?: boolean;
  premultiply?: boolean;
  srgb?: boolean;
}

export class Texture {
  private readonly texture: WebGLTexture;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly options: TextureOptions = {},
  ) {
    this.texture = gl.createTexture();
    this.bind();
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }

  image(source: TexImageSource) {
    const { gl } = this;

    this.unpack();
    gl.texImage2D(gl.TEXTURE_2D, 0, this.format(), gl.RGBA, gl.UNSIGNED_BYTE, source);
  }

  allocate(width: number, height: number) {
    const { gl } = this;

    this.unpack();
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      this.format(),
      width,
      height,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
  }

  private bind() {
    const { gl } = this;

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
  }

  private unpack() {
    const { gl, options } = this;

    this.bind();
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, Boolean(options.flip));
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, Boolean(options.premultiply));
  }

  private format() {
    return this.options.srgb ? this.gl.SRGB8_ALPHA8 : this.gl.RGBA8;
  }
}
