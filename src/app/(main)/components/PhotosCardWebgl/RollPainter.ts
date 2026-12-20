import { AtlasGrid } from '~/src/lib/gl/AtlasGrid';
import { AtlasStage, type AtlasStageEvents } from '~/src/lib/gl/AtlasStage';
import plane from '~/src/lib/gl/shaders/plane.vert';
import srgb from '~/src/lib/gl/shaders/srgb.frag';
import { glsl } from '~/src/lib/glsl';

import { photosAtlas } from './atlas';
import fragment from './PhotoDistort.frag';
import vertex from './PhotoDistort.vert';
import { PHOTO_GAP_PX, wrapPhoto } from './strip';

const UNIFORMS = [
  'uColumns',
  'uScale',
  'uPlane',
  'uOffset',
  'uSquash',
  'uEnvelope',
  'uAtlasRect',
  'uAtlasRectPrev',
  'uAtlasRectNext',
  'uPlaneSize',
  'uBlur',
  'uGap',
  'uRadius',
  'uOverlay',
] as const;

const SHADER = { vertex: glsl(vertex, { plane }), fragment: glsl(fragment, { srgb }) };
const SLOTS = [-1, 0, 1];
const COLUMNS = 64;
const RADIUS_PX = 0;

export type Rgba = readonly [number, number, number, number];

export interface RollView {
  scroll: number;
  squash: number;
  blur: number;
  envelope: number;
  overlay: Rgba;
}

export class RollPainter {
  private readonly grid = new AtlasGrid(photosAtlas);
  private readonly stage: AtlasStage<(typeof UNIFORMS)[number]>;
  private width = 0;
  private height = 0;

  constructor(events: AtlasStageEvents) {
    this.stage = new AtlasStage(
      { src: photosAtlas.src, shader: SHADER, uniforms: UNIFORMS },
      events,
    );
  }

  get spacing() {
    return this.width + PHOTO_GAP_PX;
  }

  mount(host: HTMLElement) {
    this.stage.mount(host);
  }

  unmount() {
    this.stage.unmount();
  }

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.stage.resize(width, height);
  }

  paint(view: RollView) {
    const { grid, width, height, spacing } = this;
    const origin = Math.round(view.scroll / spacing);

    return this.stage.draw((gl, uniforms) => {
      gl.uniform1i(uniforms.uColumns, COLUMNS);
      gl.uniform2f(uniforms.uScale, 2 * (1 / width), 2 * (1 / height));
      gl.uniform2f(uniforms.uPlane, spacing, height);
      gl.uniform2f(uniforms.uPlaneSize, width, height);
      gl.uniform1f(uniforms.uGap, PHOTO_GAP_PX / width);
      gl.uniform1f(uniforms.uRadius, RADIUS_PX);
      gl.uniform1f(uniforms.uSquash, view.squash);
      gl.uniform1f(uniforms.uEnvelope, view.envelope);
      gl.uniform1f(uniforms.uBlur, view.blur);
      gl.uniform4f(uniforms.uOverlay, ...view.overlay);

      for (const slot of SLOTS) {
        const place = origin + slot;

        gl.uniform1f(uniforms.uOffset, place * spacing - view.scroll);
        gl.uniform4fv(uniforms.uAtlasRect, grid.rect(wrapPhoto(place)));
        gl.uniform4fv(uniforms.uAtlasRectPrev, grid.rect(wrapPhoto(place - 1)));
        gl.uniform4fv(uniforms.uAtlasRectNext, grid.rect(wrapPhoto(place + 1)));
        gl.drawArrays(gl.TRIANGLES, 0, COLUMNS * 6);
      }
    });
  }
}
