'use client';

import { DialRoot, useDialKit } from 'dialkit';
import { useMemo, type ReactNode } from 'react';

import { paperDials, stocks, type StockName } from '~/src/components/book-paper';

import CanvasPaper from './CanvasPaper';
import TiledPaper from './TiledPaper';

import './paper-texture.css';

function Side({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section className="paper-texture-side">
      <header>
        <h2 className="font-mono text-xs tracking-[0.2em] uppercase">{title}</h2>
        <p className="text-text-secondary text-sm">{note}</p>
      </header>
      <div className="paper-texture-sheet">{children}</div>
    </section>
  );
}

type Props = { stock?: string; only?: string };

export default function PaperTexture({ stock: firstStock, only }: Props) {
  const { stock, htmlInCanvas, bakedTile } = useDialKit('Paper', {
    stock: {
      type: 'select',
      options: Object.keys(stocks),
      default: firstStock && firstStock in stocks ? firstStock : 'natural',
    },
    htmlInCanvas: only !== 'tile',
    bakedTile: only !== 'canvas',
  });
  const pulp = useDialKit('Pulp', paperDials);
  const look = useMemo(
    () => ({ ...pulp, stock: stocks[stock as StockName] ?? stocks.natural }),
    [pulp, stock],
  );

  return (
    <main className="paper-texture bg-main-background text-text-primary">
      <DialRoot position="top-right" defaultOpen productionEnabled />
      <Side title="html-in-canvas" note="The page's html drawn into the paper shader.">
        {htmlInCanvas && <CanvasPaper look={look} />}
      </Side>
      <Side title="Fallback" note="The same bake as a tile laid over plain html.">
        {bakedTile && <TiledPaper look={look} />}
      </Side>
    </main>
  );
}
