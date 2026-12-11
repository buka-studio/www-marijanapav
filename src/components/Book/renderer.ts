import type { Columns, Eye, Strip, Turns } from './core';
import type { BookPaper } from './paper';

// draws the pages in a canvas of its own, laid around them
interface BookRenderer {
  readonly name: string;
  can(): boolean;
  create(host: BookRendererHost): BookDrawer | undefined;
}

interface BookDrawer {
  draw(turns: Turns, h: number, ribbon?: Strip): void;
  // whether its picture can hold a board swung this far, as it looks from there
  holds(leaf: number, t: number, eye: Eye): boolean;
  // has at hand what it needs to draw these pages, before a turn lifts them
  ready(pages: readonly number[]): void;
  clear(): void;
}

interface BookRendererHost {
  canvas: HTMLCanvasElement;
  paper?: BookPaper;
  page(index: number): HTMLElement | undefined;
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
