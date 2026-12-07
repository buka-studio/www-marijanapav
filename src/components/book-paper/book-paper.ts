import type { BookPaper } from '~/src/components/page-turner';

import { lookOf, tileAtRest, type StockName } from './look';
import PageSheet from './PageSheet';
import PaperTile from './PaperTile';
import { SHEET_OVER } from './shader';

export function bookPaper(stock: StockName = 'natural'): BookPaper {
  const look = lookOf(stock);

  return {
    shader: SHEET_OVER,

    press: (gl, changed) => new PageSheet(gl, look, changed),

    tile: (laid) => {
      const loan = PaperTile.borrow({
        look,
        sheen: tileAtRest.sheen,
        density: window.devicePixelRatio || 1,
      });
      const tell = () => {
        const tile = loan.tile.getTile();
        laid(tile ? { image: tile.url, size: tile.size, ground: tile.ground } : undefined);
      };
      const unwatch = loan.tile.subscribe(tell);
      tell();
      return () => {
        unwatch();
        loan.giveBack();
      };
    },
  };
}
