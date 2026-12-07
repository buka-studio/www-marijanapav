'use client';

import type { CSSProperties } from 'react';

import {
  Book,
  BookNext,
  BookPage,
  BookPages,
  BookPrevious,
  BookRibbon,
  BookRibbonMark,
  BookStage,
  type BookProps,
} from '~/src/components/page-turner';

type Props = Pick<
  BookProps,
  'renderer' | 'page' | 'onPageChange' | 'bookmark' | 'onBookmarkChange'
> & {
  leaves: number;
  colour: string;
  closeness: number;
};

export default function RibbonBook({ leaves, colour, closeness, ...book }: Props) {
  const pages = Array.from({ length: leaves * 2 }, (_, index) => index + 1);

  return (
    <Book aria-label="Ribbon book" layout="spread" className="ribbon-texture-book" {...book}>
      <div className="ribbon-texture-window" style={{ '--closeness': closeness } as CSSProperties}>
        <BookStage className="ribbon-texture-stage">
          <BookPages>
            <BookPage hard className="ribbon-texture-board" />
            {pages.map((number) => (
              <BookPage key={number} className="ribbon-texture-page">
                <span>{number}</span>
              </BookPage>
            ))}
            <BookPage hard className="ribbon-texture-board" />
          </BookPages>
          <BookRibbon key={colour} style={{ color: colour }} />
          <BookRibbonMark style={{ color: colour }} />
        </BookStage>
      </div>
      <div className="ribbon-texture-steps font-mono text-xs">
        <BookPrevious>← Back</BookPrevious>
        <BookNext>On →</BookNext>
      </div>
    </Book>
  );
}
