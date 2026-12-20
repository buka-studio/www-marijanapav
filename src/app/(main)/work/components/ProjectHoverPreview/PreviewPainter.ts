import { AtlasGrid } from '~/src/lib/gl/AtlasGrid';
import { AtlasStage, type AtlasStageEvents } from '~/src/lib/gl/AtlasStage';
import plane from '~/src/lib/gl/shaders/plane.vert';
import srgb from '~/src/lib/gl/shaders/srgb.frag';
import { glsl } from '~/src/lib/glsl';

import type { StaticProject } from '../../constants';
import { previewAtlas } from './atlas';
import { gridMetrics, projectAt } from './grid';
import fragment from './HoverPreview.frag';
import vertex from './HoverPreview.vert';
import { PREVIEW_CELL_WIDTH, PREVIEW_GAP } from './params';

const UNIFORMS = [
  'uScale',
  'uPlane',
  'uOffset',
  'uHasTexture',
  'uHasTexturePrev',
  'uHasTextureNext',
  'uAtlasRect',
  'uAtlasRectPrev',
  'uAtlasRectNext',
  'uBlur',
  'uGap',
] as const;

type Uniform = (typeof UNIFORMS)[number];

const SHADER = { vertex: glsl(vertex, { plane }), fragment: glsl(fragment, { srgb }) };
const SLOTS = [-1, 0, 1];
const CELL = gridMetrics(PREVIEW_CELL_WIDTH, PREVIEW_GAP);
const CELL_BY_SLUG = new Map<string, number>(
  previewAtlas.cells.map((cell, index) => [cell.slug, index]),
);

export interface PreviewView {
  projects: StaticProject[];
  center: number;
  blur: number;
}

export class PreviewPainter {
  private readonly grid = new AtlasGrid(previewAtlas);
  private readonly stage: AtlasStage<Uniform>;

  constructor(events: AtlasStageEvents) {
    this.stage = new AtlasStage(
      { src: previewAtlas.src, shader: SHADER, uniforms: UNIFORMS },
      events,
    );
    this.stage.resize(CELL.cellWidth, CELL.cellHeight);
  }

  mount(host: HTMLElement) {
    this.stage.mount(host);
  }

  unmount() {
    this.stage.unmount();
  }

  paint({ projects, center, blur }: PreviewView) {
    const { cellWidth, cellHeight, strideY, gap } = CELL;
    const origin = Math.round(center);

    return this.stage.draw((gl, uniforms) => {
      gl.uniform2f(uniforms.uScale, 2 * (1 / cellWidth), 2 * (1 / cellHeight));
      gl.uniform2f(uniforms.uPlane, cellWidth, cellHeight);
      gl.uniform1f(uniforms.uBlur, blur);
      gl.uniform1f(uniforms.uGap, gap / cellHeight);

      for (const slot of SLOTS) {
        const index = origin + slot;
        if (!projectAt(projects, index)) {
          continue;
        }

        gl.uniform1f(uniforms.uOffset, -index * strideY + center * strideY);
        this.bind(gl, uniforms.uHasTexture, uniforms.uAtlasRect, projects, index);
        this.bind(gl, uniforms.uHasTexturePrev, uniforms.uAtlasRectPrev, projects, index - 1);
        this.bind(gl, uniforms.uHasTextureNext, uniforms.uAtlasRectNext, projects, index + 1);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
    });
  }

  private bind(
    gl: WebGL2RenderingContext,
    has: WebGLUniformLocation | null,
    rect: WebGLUniformLocation | null,
    projects: StaticProject[],
    index: number,
  ) {
    const slug = projectAt(projects, index)?.slug;
    const cell = slug === undefined ? undefined : CELL_BY_SLUG.get(slug);

    gl.uniform1f(has, cell === undefined ? 0 : 1);
    if (cell !== undefined) {
      gl.uniform4fv(rect, this.grid.rect(cell));
    }
  }
}
