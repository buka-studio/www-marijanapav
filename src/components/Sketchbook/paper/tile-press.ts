import { groundOf, lightOf, type PaperLook } from './look';
import PaperBake from './PaperBake';
import { OVERLAY_FRAGMENT } from './shader';

export type TileRecipe = { look: PaperLook; sheen: number; density: number };
export type PressedTile = { blob: Blob; size: number; ground: string };

const MOST_DENSE = 3;

export async function pressTile({ look, sheen, density }: TileRecipe): Promise<PressedTile | null> {
  const canvas =
    typeof OffscreenCanvas === 'undefined'
      ? document.createElement('canvas')
      : new OffscreenCanvas(1, 1);
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: true,
  }) as WebGL2RenderingContext | null;
  if (!gl) return null;

  const dense = Math.min(density, MOST_DENSE);
  const ground = groundOf(look.stock);
  const bake = new PaperBake(gl);
  const overlay = bake.program(OVERLAY_FRAGMENT);
  try {
    await bake.compiled();
    if (gl.isContextLost()) return null;

    bake.press(look, dense);
    canvas.width = canvas.height = bake.across;
    gl.viewport(0, 0, bake.across, bake.across);
    gl.useProgram(overlay);
    bake.surface(overlay, 0);
    gl.uniform2f(bake.at(overlay, 'uLight'), ...lightOf(look));
    gl.uniform3fv(bake.at(overlay, 'uGround'), ground);
    gl.uniform1f(bake.at(overlay, 'uSheen'), look.stock.inkCovers ? 0 : sheen);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    await bake.finished();

    const blob =
      'convertToBlob' in canvas
        ? await canvas.convertToBlob()
        : await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
    if (!blob) return null;
    return {
      blob,
      size: bake.across / dense,
      ground: `rgb(${ground.map((channel) => Math.round(channel * 255)).join(' ')})`,
    };
  } finally {
    bake.release();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
