interface BookPaper {
  // glsl for the page shader: vec3 paperOver(vec3 page, vec2 at), at in css px
  readonly shader: string;
  press(gl: WebGL2RenderingContext, changed: () => void): BookPaperSheet;
  tile(laid: (tile: BookPaperTile | undefined) => void): () => void;
}

interface BookPaperSheet {
  lay(program: WebGLProgram, density: number): void;
  release(): void;
}

interface BookPaperTile {
  image: string;
  size: number;
  ground: string;
}

export type { BookPaper, BookPaperSheet, BookPaperTile };
