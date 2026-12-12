'use client';

import { useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react';

import {
  Book,
  BookBlock,
  BookCase,
  BookOverlay,
  BookPage,
  BookRibbon,
  BookStage,
  type BookPose,
  type BookProps,
} from '~/src/components/Book';
import { curl } from '~/src/components/Book/curl';
import { cn } from '~/src/util';

import { bare, Cover, inkOf, sheetOf, srgb, type CoverLabel, type CoverLook } from './cover';
import { ShutContext } from './page/SketchbookPage';
import { paperOf } from './paper';

import '~/src/components/Book/styles.css';
import './sketchbook.css';

const paper = paperOf('natural');

// a look's covers before they are painted: its sheet's flat colour, and that before its pigment has come
function unpainted(look: CoverLook) {
  const board = sheetOf(look);
  const ink = inkOf(look);

  return { board, unwashed: bare(srgb(board)), ink, unwashedInk: bare(srgb(ink)) };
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

// a cover's label in type, until its sheet is painted
function Lettered({ label, className }: { label: CoverLabel; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('sketchbook-lettered', className)}
      style={
        {
          '--size': label.size,
          '--across': label.across ?? 0.5,
          '--down': label.height,
        } as CSSProperties
      }
    >
      {label.text}
    </span>
  );
}

type SketchbookCover = Omit<ComponentProps<'canvas'>, 'ref'> & { label?: CoverLabel };

type SketchbookProps = Omit<BookProps, 'children' | 'renderer' | 'paper'> & {
  front?: SketchbookCover;
  back?: SketchbookCover;
  // what its covers are made of: bare until it is given, and a new one is washed in over the last
  look?: CoverLook;
  // arrives finished: its covers are not washed in
  dry?: boolean;
  // lies shut for show and is never opened: a picture of its front, with an outline to light
  shut?: boolean;
  // held turned in the air
  pose?: BookPose;
  // none, or one that falls into place as it appears
  ribbon?: boolean | 'drops';
  // the pages between the covers
  children?: ReactNode;
};

export default function Sketchbook({
  front,
  back,
  look,
  dry,
  shut,
  pose,
  ribbon = true,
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
      renderer={curl}
      paper={paper}
      className={(state) =>
        cn('sketchbook', typeof className === 'function' ? className(state) : className)
      }
      style={(state) => ({
        ...(typeof style === 'function' ? style(state) : style),
        ...(flat && {
          '--sketchbook-board': flat.board,
          '--sketchbook-unwashed': flat.unwashed,
          '--sketchbook-ink': flat.ink,
          '--sketchbook-unwashed-ink': flat.unwashedInk,
        }),
      })}
      data-dry={dry ? '' : undefined}
      data-shut={shut ? '' : undefined}
    >
      <BookStage>
        <BookCase
          className="sketchbook-case"
          pose={pose}
          front={!shut && <Cover look={look} late {...front} />}
          back={!shut && <Cover look={look} late {...back} />}
        >
          <ShutContext value={!!shut}>
            <BookBlock className="sketchbook-block">
              <BookPage hard className="sketchbook-cover">
                {front?.label && <Lettered label={front.label} className={front.className} />}
                <Cover {...cover} {...front} />
              </BookPage>
              {children}
              <BookPage hard className="sketchbook-cover">
                <Cover {...cover} late={shut} {...back} />
              </BookPage>
            </BookBlock>
          </ShutContext>
          {shut && (
            <BookOverlay>
              <span className="sketchbook-ring">
                <span className="sketchbook-ring-bend" />
              </span>
            </BookOverlay>
          )}
        </BookCase>
        {/* a new look comes with new colours: the ribbon takes its own again */}
        {ribbon && (
          <BookRibbon key={changes} className="sketchbook-ribbon" drops={ribbon === 'drops'} />
        )}
      </BookStage>
    </Book>
  );
}

export { unpainted };
export type { SketchbookCover, SketchbookProps };
