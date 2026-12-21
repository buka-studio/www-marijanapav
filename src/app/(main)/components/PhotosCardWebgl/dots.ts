import { PHOTO_COUNT } from './strip';

export const DOT_PX = 10;
const DOT_ACTIVE_WIDTH_PX = 30;
const DOT_ACTIVE_HEIGHT_PX = 6;
export const DOT_GAP_PX = 6;
export const DOT_HIT_HEIGHT_PX = 24;
export const INDICATORS_WIDTH =
  PHOTO_COUNT * DOT_PX + (DOT_ACTIVE_WIDTH_PX - DOT_PX) + (PHOTO_COUNT - 1) * DOT_GAP_PX;

export type DotLayout = { x: number; y: number; width: number; height: number; active: number };

export function layoutDots(position: number): DotLayout[] {
  const wrapped = ((position % PHOTO_COUNT) + PHOTO_COUNT) % PHOTO_COUNT;
  const dots: DotLayout[] = [];
  let x = 0;
  for (let index = 0; index < PHOTO_COUNT; index += 1) {
    const offset = Math.abs(wrapped - index);
    const active = Math.max(0, 1 - Math.min(offset, PHOTO_COUNT - offset));
    const width = DOT_PX + (DOT_ACTIVE_WIDTH_PX - DOT_PX) * active;
    const height = DOT_PX - (DOT_PX - DOT_ACTIVE_HEIGHT_PX) * active;
    dots.push({ x, y: (DOT_PX - height) / 2, width, height, active });
    x += width + DOT_GAP_PX;
  }
  return dots;
}

export const INITIAL_DOTS = layoutDots(0);

export function applyDotRect(rect: SVGRectElement, dot: DotLayout) {
  rect.setAttribute('x', String(dot.x));
  rect.setAttribute('y', String(dot.y));
  rect.setAttribute('width', String(dot.width));
  rect.setAttribute('height', String(dot.height));
  rect.setAttribute('rx', String(dot.height / 2));
}
