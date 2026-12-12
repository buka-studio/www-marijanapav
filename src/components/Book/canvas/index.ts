'use client';

import type { BookRenderer } from '../renderer';
import { createCanvasRenderer } from './render';
import { canCurl } from './support';

const curl: BookRenderer = {
  name: 'curl',
  can: canCurl,
  create: ({
    canvas,
    paper,
    page,
    picture,
    faces,
    hard,
    borne,
    eye,
    board,
    columns,
    blanks,
    drawn,
    failed,
  }) =>
    createCanvasRenderer({
      canvas,
      paper,
      page,
      picture,
      faces,
      hard,
      borne,
      eye,
      board,
      columns,
      blanks,
      drawn,
      failed,
    }),
};

export { curl };
export type { BookRenderer };
