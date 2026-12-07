'use client';

import { DialRoot, useDialKit } from 'dialkit';
import Link from 'next/link';
import { useState, useSyncExternalStore, type ReactNode } from 'react';

import { curl } from '~/src/components/page-turner/curl';

import RibbonBook from './RibbonBook';

import '~/src/components/page-turner/styles.css';
import '~/src/components/page-turner/controls.css';
import './ribbon-texture.css';

const never = () => () => {};
const onServer = () => true;

function Side({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section className="ribbon-texture-side">
      <header>
        <h2 className="font-mono text-xs tracking-[0.2em] uppercase">{title}</h2>
        <p className="text-text-secondary text-sm">{note}</p>
      </header>
      {children}
    </section>
  );
}

export default function RibbonTexture({ close = 1 }: { close?: number }) {
  const { colour, leaves, closeness } = useDialKit('Ribbon', {
    colour: { type: 'color', default: '#b23a2e' },
    leaves: [8, 2, 24, 1],
    closeness: [Math.min(4, Math.max(1, close)), 1, 4, 0.05],
  });
  const [page, setPage] = useState(5);
  const [bookmark, setBookmark] = useState(5);
  const curls = useSyncExternalStore(never, curl.can, onServer);
  const shared = {
    leaves,
    colour,
    closeness,
    page,
    onPageChange: setPage,
    bookmark,
    onBookmarkChange: setBookmark,
  };

  return (
    <main className="ribbon-texture bg-main-background text-text-primary">
      <DialRoot position="top-right" defaultOpen productionEnabled />
      <Link
        href="/book-texture"
        className="ribbon-texture-back text-text-secondary font-mono text-xs"
      >
        ← Cover
      </Link>
      <Side
        title="WebGL"
        note={
          curls
            ? 'Woven and lit, in the canvas the pages curl in.'
            : 'This browser cannot curl pages, so this is the fallback too.'
        }
      >
        <RibbonBook key={leaves} renderer={curl} {...shared} />
      </Side>
      <Side title="Fallback" note="The same cloth, on a canvas of its own over the folding pages.">
        <RibbonBook key={leaves} {...shared} />
      </Side>
    </main>
  );
}
