'use client';

import Image from 'next/image';
import {
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';

import { BookCover, useThemedPulp } from '~/src/components/book-cover';
import { bookPaper } from '~/src/components/book-paper';
import {
  Book,
  BookBody,
  BookOverlay,
  BookPage,
  BookPages,
  BookRibbon,
  BookStage,
  type BookProps,
} from '~/src/components/page-turner';
import { curl } from '~/src/components/page-turner/curl';
import useThemeKey from '~/src/hooks/useThemeKey';

import { sketches } from './pages';
import SketchbookOwner from './SketchbookOwner';
import SketchbookPocket from './SketchbookPocket';

import '~/src/components/page-turner/styles.css';
import '~/src/components/page-turner/controls.css';

const coverClassName = 'sketchbook-cover bg-(--sketchbook-board)';
const sheetClassName = 'sketchbook-cover-sheet';
const frontClassName = `${sheetClassName} font-libertinus tracking-[0.18em] uppercase`;
const backClassName = `${sheetClassName} font-sans font-medium tracking-[0.02em]`;
const frontLabel = { text: 'Sketchbook', size: 0.045, height: 0.5 };
const backLabel = { text: 'basenotes', size: 0.036, height: 0.95, across: 0.088, climbs: true };

const spineEdge = { left: 'object-right', right: 'object-left' };

const paper = bookPaper('natural');

const never = () => () => {};

// ?curl=false: plain folding pages, for testing
function useCurls() {
  return useSyncExternalStore(
    never,
    () => new URLSearchParams(window.location.search).get('curl') !== 'false',
    () => true,
  );
}

type SketchbookProps = Omit<BookProps, 'children' | 'className'> & {
  blank?: boolean;
  aloft?: boolean;
  overlay?: ReactNode;
};

export default function Sketchbook({ blank, aloft, overlay, ...props }: SketchbookProps) {
  const themeKey = useThemeKey();
  const pulp = useThemedPulp();
  // the full book only arrives in the resting one's place: no wash-in
  const dry = !blank;
  const curls = useCurls();

  return (
    <Book
      aria-label="Sketchbook"
      renderer={curls ? curl : undefined}
      paper={paper}
      className="[--book-page-curve:1] [--book-page-radius:0.032] [--book-paper-grain-image:none] [--book-paper:#f3f1e8] [--book-thread:#ebe5d4]"
      {...props}
    >
      <BookStage>
        <BookBody
          className="sketchbook-body"
          data-aloft={aloft ? '' : undefined}
          // the one on the card never shows its back
          front={
            !blank && (
              <BookCover look={pulp.look} late label={frontLabel} className={frontClassName} />
            )
          }
          back={
            !blank && (
              <BookCover look={pulp.look} late label={backLabel} className={backClassName} />
            )
          }
        >
          <BookPages>
            <BookPage hard className={coverClassName} data-theme={themeKey}>
              <BookCover
                look={pulp.look}
                wash={pulp.wash}
                dry={dry}
                label={frontLabel}
                className={frontClassName}
              />
            </BookPage>
            <BookPage />
            <BookPage>{!blank && <SketchbookOwner />}</BookPage>
            {sketches.map((sketch) => (
              <BookPage key={sketch.image.src}>
                {!blank && (
                  <Image
                    src={sketch.image}
                    alt={sketch.alt}
                    fill
                    unoptimized
                    loading="eager"
                    draggable={false}
                    className={`pointer-events-none object-cover select-none ${spineEdge[sketch.side]}`}
                  />
                )}
              </BookPage>
            ))}
            <BookPage />
            <BookPage markable={false}>{!blank && <SketchbookPocket />}</BookPage>
            <BookPage
              hard
              className={`${coverClassName} sketchbook-cover-back`}
              data-theme={themeKey}
            >
              <BookCover
                look={pulp.look}
                wash={pulp.wash}
                dry={dry}
                late={blank}
                label={backLabel}
                className={backClassName}
              />
            </BookPage>
          </BookPages>
          {overlay && <BookOverlay>{overlay}</BookOverlay>}
        </BookBody>
        <BookRibbon key={themeKey} className="sketchbook-ribbon" />
      </BookStage>
    </Book>
  );
}

// measured in js: safari 26 miscomputes tan(atan2()) of two lengths
function useRestScale(bookRef: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const rest = bookRef.current?.closest<HTMLElement>('.sketchbook-rest');
    if (!rest) {
      return;
    }

    const measure = () => {
      const style = getComputedStyle(rest);
      const coverWidth = parseFloat(style.width);
      const pageWidth = parseFloat(style.getPropertyValue('--sketchbook-page'));
      if (coverWidth > 0 && pageWidth > 0) {
        rest.style.setProperty('--rest-scale', String(coverWidth / pageWidth));
      }
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(rest);
    window.addEventListener('resize', measure);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      rest.style.removeProperty('--rest-scale');
    };
  }, [bookRef]);
}

type SketchbookAtRestProps = {
  ref?: Ref<HTMLDivElement>;
  onOpen: () => void;
  bookmark: number;
};

export function SketchbookAtRest({ ref, onOpen, bookmark }: SketchbookAtRestProps) {
  const bookRef = useRef<HTMLDivElement>(null);
  useRestScale(bookRef);

  return (
    <div ref={ref} className="sketchbook-rest">
      <div ref={bookRef} className="sketchbook-rest-book" inert aria-hidden="true">
        <Sketchbook
          blank
          aloft
          drag={false}
          bookmark={bookmark}
          overlay={
            <span className="sketchbook-rest-ring">
              <span className="sketchbook-rest-ring-bend" />
            </span>
          }
        />
      </div>
      <button
        type="button"
        className="sketchbook-rest-button"
        aria-label="Open sketchbook"
        aria-haspopup="dialog"
        onClick={onOpen}
      />
    </div>
  );
}
