'use client';

import { DialRoot } from 'dialkit';
import Link from 'next/link';

import CoverBench, { type CoverStart } from './CoverBench';

import './book-texture.css';

export default function BookTexture(start: CoverStart) {
  return (
    <main className="book-texture bg-main-background text-text-primary">
      <DialRoot position="top-right" defaultOpen productionEnabled />
      <nav className="book-texture-more text-text-secondary font-mono text-xs">
        <Link href="/book-texture/paper">Paper →</Link>
        <Link href="/book-texture/ribbon">Ribbon →</Link>
      </nav>
      <div className="book-texture-cover">
        <CoverBench {...start} />
      </div>
    </main>
  );
}
