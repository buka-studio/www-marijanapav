import type { BookPaper } from '../paper';

const LAID = ['--book-paper', '--book-paper-tile', '--book-paper-tile-size'] as const;

function layPaper(pages: HTMLElement, paper: BookPaper) {
  let late = false;
  const lift = () => {
    pages.removeAttribute('data-paper');
    for (const name of LAID) pages.style.removeProperty(name);
  };
  const stop = paper.tile((tile) => {
    if (!tile) return lift();
    pages.style.setProperty('--book-paper', tile.ground);
    pages.style.setProperty('--book-paper-tile', `url("${tile.image}")`);
    pages.style.setProperty('--book-paper-tile-size', `${tile.size}px`);
    pages.setAttribute('data-paper', late ? 'late' : '');
  });
  late = true;
  return () => {
    stop();
    lift();
  };
}

export { layPaper };
