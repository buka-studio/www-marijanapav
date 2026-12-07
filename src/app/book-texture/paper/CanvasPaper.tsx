'use client';

import { useDialKit } from 'dialkit';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { pageDials, type PaperLook } from '~/src/components/book-paper';

import PaperPage from './PaperPage';
import PaperSheet from './PaperSheet';

const DRAWABLE: object = { drawable: '' };

export default function CanvasPaper({ look }: { look: PaperLook }) {
  const dials = useDialKit('Canvas page', pageDials);
  const [sheet] = useState(() => new PaperSheet());
  const inking = useSyncExternalStore(sheet.watch, sheet.inking, () => 'html' as const);

  useEffect(() => {
    sheet.dress({ ...look, ...dials });
  }, [sheet, look, dials]);

  if (inking === 'none') {
    return (
      <div className="paper-texture-plain" style={{ background: look.stock.sheet }}>
        <PaperPage ink={look.stock.ink} />
        <p className="paper-texture-note">
          html-in-canvas is not available here, so this browser gets the baked tile
        </p>
      </div>
    );
  }

  return (
    <div className="paper-texture-canvas">
      <canvas ref={sheet.bind} content="drawable">
        <div {...DRAWABLE} className="paper-texture-drawn">
          <PaperPage ink={look.stock.ink} />
        </div>
      </canvas>
    </div>
  );
}
