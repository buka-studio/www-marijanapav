import type { BookPaper } from '../paper';

// its ground, its tile and the tile's size, under --book-paper or another name
function layPaper(el: HTMLElement, paper: BookPaper, as = '--book-paper') {
  const ground = as;
  const image = `${as}-tile`;
  const size = `${as}-tile-size`;
  let late = false;
  const lift = () => {
    el.removeAttribute('data-paper');
    for (const name of [ground, image, size]) el.style.removeProperty(name);
  };
  const stop = paper.tile((tile) => {
    if (!tile) return lift();
    el.style.setProperty(ground, tile.ground);
    el.style.setProperty(image, `url("${tile.image}")`);
    el.style.setProperty(size, `${tile.size}px`);
    el.setAttribute('data-paper', late ? 'late' : '');
  });
  late = true;
  return () => {
    stop();
    lift();
  };
}

export { layPaper };
