'use client';

import { useState, type CSSProperties, type ReactNode } from 'react';

import {
  Book,
  BookBody,
  BookOverlay,
  BookPage,
  BookPages,
  BookRibbon,
  BookStage,
  type BookPose,
  type BookProps,
} from '~/src/components/Book';
import { curl as curled } from '~/src/components/Book/curl';
import { cn } from '~/src/util';

import { bare, Cover, sheetOf, srgb, type CoverLabel, type CoverLook } from './cover';
import { paperOf } from './paper';

import '~/src/components/Book/styles.css';
import './sketchbook.css';

const paper = paperOf('natural');

// a look's covers before they are painted: its sheet's flat colour, and that before its pigment has come
function unpainted(look: CoverLook) {
  const board = sheetOf(look);

  return { board, unwashed: bare(srgb(board)) };
}

// how many times its look has been changed for another
function useChanges(look: CoverLook | undefined) {
  const key = look?.key;
  const [seen, setSeen] = useState({ key, changes: 0 });
  if (key !== seen.key) {
    setSeen({ key, changes: seen.changes + (seen.key ? 1 : 0) });
  }

  return seen.changes;
}

type SketchbookCover = { label?: CoverLabel; className?: string };

type SketchbookProps = Omit<BookProps, 'children' | 'renderer' | 'paper'> & {
  front?: SketchbookCover;
  back?: SketchbookCover;
  // what its covers are made of: bare until it is given, and a new one is washed in over the last
  look?: CoverLook;
  // false: plain folding pages
  curl?: boolean;
  // arrives finished: its covers are not washed in
  dry?: boolean;
  // lies shut for show and is never opened: a picture of its front, with an outline to light
  shut?: boolean;
  // held turned in the air
  pose?: BookPose;
  // the pages between the covers
  children?: ReactNode;
};

export default function Sketchbook({
  front,
  back,
  look,
  curl = true,
  dry,
  shut,
  pose,
  drag,
  className,
  style,
  children,
  ...props
}: SketchbookProps) {
  const changes = useChanges(look);
  const flat = look && unpainted(look);
  const cover = { look, wash: look?.key, dry };

  return (
    <Book
      aria-label="Sketchbook"
      {...props}
      drag={shut ? false : drag}
      inert={shut}
      aria-hidden={shut}
      renderer={curl ? curled : undefined}
      paper={paper}
      className={cn('sketchbook', className)}
      style={
        flat
          ? ({
              ...style,
              '--sketchbook-board': flat.board,
              '--sketchbook-unwashed': flat.unwashed,
            } as CSSProperties)
          : style
      }
      data-dry={dry ? '' : undefined}
      data-shut={shut ? '' : undefined}
    >
      <BookStage>
        <BookBody
          className="sketchbook-body"
          pose={pose}
          front={!shut && <Cover look={look} late {...front} />}
          back={!shut && <Cover look={look} late {...back} />}
        >
          <BookPages className="sketchbook-pages">
            <BookPage hard className="sketchbook-cover">
              <Cover {...cover} {...front} />
            </BookPage>
            {children}
            <BookPage hard className="sketchbook-cover">
              <Cover {...cover} late={shut} {...back} />
            </BookPage>
          </BookPages>
          {shut && (
            <BookOverlay>
              <span className="sketchbook-ring">
                <span className="sketchbook-ring-bend" />
              </span>
            </BookOverlay>
          )}
        </BookBody>
        {/* a new look comes with new colours: the ribbon takes its own again */}
        <BookRibbon key={changes} className="sketchbook-ribbon" />
      </BookStage>
    </Book>
  );
}

export { unpainted };
export type { SketchbookCover, SketchbookProps };
