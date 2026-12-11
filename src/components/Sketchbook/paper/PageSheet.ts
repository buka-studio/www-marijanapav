import type { BookPaperSheet } from '~/src/components/Book';

import { lightOf, pageAtRest, srgb, SWATCH, type PaperLook } from './look';
import PaperBake from './PaperBake';

const UNIT = 1;
const FADE = 240;
// the book's canvas rarely lands on whole device pixels, which softens the relief
const KEEN = 1.2;

export default class PageSheet implements BookPaperSheet {
  private bake: PaperBake;
  private ready = false;
  private gone = false;
  private drawnBare = false;
  private since = 0;
  private frame = 0;

  constructor(
    private gl: WebGL2RenderingContext,
    private look: PaperLook,
    private changed: () => void,
  ) {
    this.bake = new PaperBake(gl, true);
    void this.bake.compiled().then(() => {
      if (this.gone) return;
      this.ready = true;
      if (this.drawnBare) this.changed();
    });
  }

  public lay(program: WebGLProgram, density: number) {
    const { gl, bake, look } = this;
    gl.useProgram(program);
    if (!this.ready) {
      this.drawnBare = true;
      gl.uniform1f(bake.at(program, 'uPaperShown'), 0);
      return;
    }

    const dense = density >= 1.5 ? 2 : 1;
    bake.press(look, dense);
    gl.useProgram(program);
    bake.surface(program, UNIT, 'uPaperRelief', 'uPaperSheet');
    const [x, y] = lightOf(look);
    gl.uniform2f(bake.at(program, 'uPaperLight'), KEEN * x, KEEN * y);
    gl.uniform3fv(
      bake.at(program, 'uPaperTone'),
      srgb(look.stock.sheet).map((channel) => 1 / channel),
    );
    gl.uniform1f(bake.at(program, 'uPaperBite'), pageAtRest.inkBite * (dense / 2));
    gl.uniform1f(bake.at(program, 'uPaperSwatch'), SWATCH);
    gl.uniform1f(bake.at(program, 'uPaperShown'), this.shown());
  }

  public release() {
    this.gone = true;
    cancelAnimationFrame(this.frame);
    this.bake.release();
  }

  private shown() {
    if (!this.drawnBare) return 1;
    const now = performance.now();
    this.since ||= now;
    const shown = Math.min(1, (now - this.since) / FADE);
    if (shown < 1 && this.frame === 0) {
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this.changed();
      });
    }
    return shown;
  }
}
