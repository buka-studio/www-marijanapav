'use client';

import { useDialKit } from 'dialkit';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { PaperTile, tileDials, type PaperLook } from '~/src/components/book-paper';

import PaperPage from './PaperPage';

function watchDensity(onChange: () => void) {
  window.addEventListener('resize', onChange);
  return () => window.removeEventListener('resize', onChange);
}

const density = () => window.devicePixelRatio;
const noDensity = () => null;
const noTile = () => null;

export default function TiledPaper({ look }: { look: PaperLook }) {
  const { sheen, gutter } = useDialKit('Fallback', tileDials);
  const pixels = useSyncExternalStore(watchDensity, density, noDensity);
  const [paper] = useState(() => new PaperTile());
  const tile = useSyncExternalStore(paper.subscribe, paper.getTile, noTile);

  useEffect(() => {
    if (pixels !== null) paper.press({ look, sheen, density: pixels });
  }, [paper, look, sheen, pixels]);

  useEffect(() => () => paper.release(), [paper]);

  return (
    <div className="paper-texture-tiled" style={{ background: tile?.ground ?? look.stock.sheet }}>
      <PaperPage ink={look.stock.ink} />
      {tile && (
        <div
          className="paper-texture-grain"
          style={{ backgroundImage: `url(${tile.url})`, backgroundSize: `${tile.size}px` }}
        />
      )}
      <div className="paper-texture-gutter" style={{ opacity: gutter }} />
    </div>
  );
}
