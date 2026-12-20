export interface AtlasSheet {
  src: string;
  cellWidth: number;
  cellHeight: number;
  columns: number;
  cells: { length: number };
}

export class AtlasGrid {
  readonly count: number;

  private readonly rects: Float32Array[];

  constructor(sheet: AtlasSheet) {
    const { columns, cellWidth, cellHeight } = sheet;
    const rows = Math.ceil(sheet.cells.length / columns);
    const insetU = 1 / (columns * cellWidth);
    const insetV = 1 / (rows * cellHeight);

    this.count = sheet.cells.length;
    this.rects = Array.from({ length: this.count }, (_, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);

      return new Float32Array([
        1 / columns - 2 * insetU,
        1 / rows - 2 * insetV,
        column / columns + insetU,
        1 - (row + 1) / rows + insetV,
      ]);
    });
  }

  rect(index: number) {
    return this.rects[index];
  }
}
