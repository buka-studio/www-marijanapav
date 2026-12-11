import type { Columns, Strip, Turns } from './core';
import type { BookPaper } from './paper';

// draws the pages in a canvas of its own, laid around them
interface BookRenderer {
  readonly name: string;
  can(): boolean;
  create(host: BookRendererHost): BookDrawer | undefined;
}

interface BookDrawer {
  draw(turns: Turns, h: number, ribbon?: Strip): void;
  clear(): void;
}

interface BookRendererHost {
  canvas: HTMLCanvasElement;
  paper?: BookPaper;
  page(index: number): HTMLElement | undefined;
  faces(leaf: number): { front: number; back: number };
  hard(leaf: number): boolean;
  borne(leaf: number): boolean;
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
