import type { Columns, Eye, Strip, Turns } from './core';
import type { BookPaper } from './paper';
import type { BookPagePicture } from './picture';

interface BookRenderer {
  readonly name: string;
  can(): boolean;
  create(host: BookRendererHost): BookDrawer | undefined;
}

interface BookDrawer {
  draw(turns: Turns, h: number, ribbon?: Strip): void;
  holds(leaf: number, t: number, eye: Eye): boolean;
  ready(pages: readonly number[]): void;
  clear(): void;
}

interface BookRendererHost {
  canvas: HTMLCanvasElement;
  paper?: BookPaper;
  page(index: number): HTMLElement | undefined;
  picture(page: HTMLElement): BookPagePicture | undefined;
  faces(leaf: number): { front: number; back: number };
  hard(leaf: number): boolean;
  borne(leaf: number): boolean;
  eye(): Eye;
  board(index: number): boolean;
  columns(): Columns;
  blanks(): HTMLElement[];
  drawn(): void;
  failed(): void;
}

function usableRenderer(renderer: BookRenderer | undefined, letDown: readonly BookRenderer[] = []) {
  return renderer && !letDown.includes(renderer) && renderer.can() ? renderer : undefined;
}

export { usableRenderer };
export type { BookDrawer, BookRenderer, BookRendererHost };
