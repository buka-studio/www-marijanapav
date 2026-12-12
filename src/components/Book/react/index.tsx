'use client';

import {
  createParts,
  renderElement,
  usePart,
  usePrimitive,
  type PartProps,
  type PrimitiveHandle,
} from '@ui-sdk/react/primitive';
import {
  Children,
  createContext,
  Fragment,
  isValidElement,
  use,
  useEffect,
  useId,
  useLayoutEffect,
  useSyncExternalStore,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
} from 'react';

import { createRibbon } from '../core';
import type { BookPagePicture } from '../picture';
import {
  book,
  createBookController,
  LEAVES,
  type BookBlockState,
  type BookOptions,
  type BookPageState,
  type BookPose,
  type BookRenderer,
  type BookRibbonMarkState,
  type BookRibbonState,
  type BookRootState,
  type BookStepState,
} from '../primitive';
import { usableRenderer } from '../renderer';

type BookHandle = PrimitiveHandle<typeof book>;

const BookContext = createContext<BookHandle | null>(null);
const PageContext = createContext(-1);
const CanvasContext = createContext(false);
const DRAWABLE: object = { drawable: '' };

function useHandle(part: string) {
  const handle = use(BookContext);
  if (!handle) throw new Error(`${part} must be used inside <Book>.`);
  return handle;
}

type BookProps = BookOptions & PartProps<'div', BookRootState>;

function Book({
  page,
  defaultPage,
  onPageChange,
  onPageChangeComplete,
  pageCount,
  layout,
  drag,
  wheel,
  maxLeaves,
  turnBack,
  renderer,
  paper,
  labels,
  bookmark,
  defaultBookmark,
  onBookmarkChange,
  controller,
  debug,
  children,
  ...props
}: BookProps) {
  const handle = usePrimitive(book, {
    page,
    defaultPage,
    onPageChange,
    onPageChangeComplete,
    pageCount,
    layout,
    drag,
    wheel,
    maxLeaves,
    turnBack,
    renderer,
    paper,
    labels,
    bookmark,
    defaultBookmark,
    onBookmarkChange,
    controller,
    debug,
  });
  const provide = (content: ReactNode) => <BookContext value={handle}>{content}</BookContext>;

  return usePart(
    handle,
    'root',
    {},
    {
      ...props,
      children:
        typeof children === 'function' ? (state) => provide(children(state)) : provide(children),
    },
    'div',
  );
}

function pagesOf(children: ReactNode, path = ''): { page: ReactNode; key: string }[] {
  return Children.toArray(children).flatMap((child, index) => {
    const key = `${path}${isValidElement(child) && child.key !== null ? child.key : index}`;
    if (isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment) {
      return pagesOf(child.props.children, `${key}/`);
    }
    return [{ page: child, key }];
  });
}

const never = () => () => {};
const none = () => undefined;

function BookCanvas({ renderer, children }: { renderer: BookRenderer; children?: ReactNode }) {
  return usePart(
    useHandle('BookBlock'),
    'canvas',
    { renderer },
    { content: 'drawable', children },
    'canvas',
  );
}

type BookBlockProps = Omit<PartProps<'div', BookBlockState>, 'children'> & {
  children?: ReactNode;
};

function BookBlock({ children, ...props }: BookBlockProps) {
  const handle = useHandle('<BookBlock>');
  const pages = pagesOf(children);
  const count = pages.length;
  const { renderer } = handle.state;
  const failed = () => handle.instance.get().letDown;
  const letDown = useSyncExternalStore(handle.instance.subscribe, failed, failed);
  const drawing = useSyncExternalStore(never, () => usableRenderer(renderer, letDown), none);
  const inside = drawing !== undefined;

  useLayoutEffect(() => {
    handle.api.internal.setPageCount(count);
  });

  useEffect(() => {
    if (!drawing && usableRenderer(renderer, letDown)) handle.api.internal.keep();
  }, [handle, drawing, renderer, letDown]);

  const content = (
    <CanvasContext value={inside}>
      {pages.map(({ page, key }, index) => (
        <PageContext key={key} value={index}>
          {page}
        </PageContext>
      ))}
      {Array.from({ length: LEAVES }, (_, index) => (
        <div key={`blank-${index}`} data-name="book-page-frame" data-blank="" aria-hidden="true">
          {inside ? (
            <div data-name="book-blank" {...DRAWABLE} />
          ) : (
            <div data-name="book-page-clip">
              <div data-name="book-page-cast">
                <div data-name="book-page-shadow" />
              </div>
              <div data-name="book-blank">
                <div data-name="book-page-finish" />
                <div data-name="book-page-shade" />
              </div>
            </div>
          )}
        </div>
      ))}
    </CanvasContext>
  );

  return usePart(
    handle,
    'block',
    {},
    {
      ...props,
      children: inside ? (
        <BookCanvas renderer={drawing}>{content}</BookCanvas>
      ) : (
        <>
          {content}
          <div data-name="book-strip" aria-hidden="true">
            <canvas />
          </div>
        </>
      ),
    },
    'div',
  );
}

type BookPageProps = Omit<PartProps<'div', BookPageState>, 'children'> & {
  hard?: boolean;
  markable?: boolean;
  picture?: BookPagePicture;
  children?: ReactNode;
};

const useBookPageIndex = () => use(PageContext);
const useBookCanvas = () => use(CanvasContext);

function BookPage({ hard, markable, picture, children, render, ...props }: BookPageProps) {
  const handle = useHandle('<BookPage>');
  const index = use(PageContext);
  const canvas = use(CanvasContext);
  if (index < 0) throw new Error('<BookPage> must be a child of <BookBlock>.');
  const id = useId();

  return usePart(
    handle,
    'page',
    { index, id, hard, markable, picture },
    {
      ...props,
      ...(canvas ? DRAWABLE : undefined),
      children: canvas ? (
        children
      ) : (
        <>
          {children}
          <div data-name="book-page-finish" aria-hidden="true" />
          <div data-name="book-page-shade" aria-hidden="true" />
        </>
      ),
      render: (part, state) => (
        <div
          data-name="book-page-frame"
          data-rest={state.side}
          data-current={state.current ? '' : undefined}
          data-far={!canvas && state.far ? '' : undefined}
        >
          {canvas ? (
            renderElement('div', part, render, state)
          ) : (
            <div data-name="book-page-clip">
              <div data-name="book-page-cast">
                <div data-name="book-page-shadow" />
              </div>
              {renderElement('div', part, render, state)}
            </div>
          )}
        </div>
      ),
    },
    'div',
  );
}

const parts = createParts(book, { stage: 'div' });

type BookStageProps = PartProps<'div'>;

const BookStage: (props: BookStageProps) => ReactNode = parts.Stage;

const WALLS = ['edge', 'head', 'tail', 'spine'] as const;
const BENDS = 5;

function BookHalf({ side, children }: { side: 'left' | 'right'; children?: ReactNode }) {
  return (
    <div data-name="book-half" data-side={side} aria-hidden="true">
      <div data-name="book-board">{children}</div>
      {WALLS.map((at) => (
        <div key={at} data-name="book-wall" data-at={at} />
      ))}
      {[-1, 1].flatMap((end) =>
        Array.from({ length: BENDS }, (_, bend) => (
          <div
            key={`${end}/${bend}`}
            data-name="book-wall"
            data-at="bend"
            style={{ '--end': end, '--bend': bend, '--bends': BENDS } as CSSProperties}
          />
        )),
      )}
    </div>
  );
}

type BookCaseProps = Omit<PartProps<'div'>, 'children'> & {
  front?: ReactNode;
  back?: ReactNode;
  pose?: BookPose;
  children?: ReactNode;
};

function BookCase({ front, back, pose, children, ...props }: BookCaseProps) {
  return usePart(
    useHandle('<BookCase>'),
    'case',
    { pose },
    {
      ...props,
      children: (
        <>
          <BookHalf side="left">{front}</BookHalf>
          <BookHalf side="right">{back}</BookHalf>
          {children}
        </>
      ),
    },
    'div',
  );
}

type BookCoverSheetProps = ComponentProps<'canvas'>;

function BookCoverSheet(props: BookCoverSheetProps): ReactNode {
  return <canvas data-name="book-cover-sheet" {...props} />;
}

type BookOverlayProps = ComponentProps<'div'>;

function BookOverlay(props: BookOverlayProps): ReactNode {
  return <div data-name="book-overlay" aria-hidden="true" {...props} />;
}

type BookScrollerProps = ComponentProps<'div'>;

function BookScroller(props: BookScrollerProps): ReactNode {
  return <div data-name="book-scroller" {...props} />;
}

type BookStepProps = PartProps<'button', BookStepState>;

function useStep(slot: 'previous' | 'next', part: string, props: BookStepProps) {
  const handle = useHandle(part);
  const named =
    props.children !== undefined ||
    props['aria-label'] !== undefined ||
    props['aria-labelledby'] !== undefined;
  return usePart(
    handle,
    slot,
    {},
    { ...(named ? undefined : { 'aria-label': handle.state.labels[slot] }), ...props },
    'button',
  );
}

function BookPrevious(props: BookStepProps) {
  return useStep('previous', '<BookPrevious>', props);
}

function BookNext(props: BookStepProps) {
  return useStep('next', '<BookNext>', props);
}

type BookRibbonProps = PartProps<'button', BookRibbonState> & {
  drops?: boolean;
};

const here = () => true;
const nowhere = () => false;

// only a browser can lay it
function BookRibbon(props: BookRibbonProps) {
  return useSyncExternalStore(never, here, nowhere) ? <Ribbon {...props} /> : null;
}

function Ribbon({ drops, ...props }: BookRibbonProps) {
  return usePart(
    useHandle('<BookRibbon>'),
    'ribbon',
    { make: createRibbon, drops },
    props,
    'button',
  );
}

type BookRibbonMarkProps = PartProps<'button', BookRibbonMarkState>;

const TAG =
  'M7 3.5h10a1 1 0 0 1 1 1v15.2a.4.4 0 0 1-.63.33L12 16.2l-5.37 3.83A.4.4 0 0 1 6 19.7V4.5a1 1 0 0 1 1-1z';

function BookRibbonMark({ children, ...props }: BookRibbonMarkProps) {
  const handle = useHandle('<BookRibbonMark>');
  const named =
    children !== undefined ||
    props['aria-label'] !== undefined ||
    props['aria-labelledby'] !== undefined;
  return usePart(
    handle,
    'ribbon-mark',
    {},
    {
      ...(named ? undefined : { 'aria-label': handle.state.labels.mark }),
      ...props,
      children: children ?? (
        <svg
          data-name="book-ribbon-mark-icon"
          viewBox="0 0 24 24"
          aria-hidden="true"
          focusable="false"
        >
          <path data-part="fill" d={TAG} />
          <path data-part="line" d={TAG} />
        </svg>
      ),
    },
    'button',
  );
}

export {
  Book,
  BookCase,
  BookCoverSheet,
  BookNext,
  BookOverlay,
  BookPage,
  BookBlock,
  BookPrevious,
  BookRibbon,
  BookRibbonMark,
  BookScroller,
  BookStage,
  createBookController,
  useBookCanvas,
  useBookPageIndex,
};
export type {
  BookCaseProps,
  BookCoverSheetProps,
  BookOverlayProps,
  BookPageProps,
  BookBlockProps,
  BookProps,
  BookRibbonMarkProps,
  BookRibbonProps,
  BookScrollerProps,
  BookStageProps,
  BookStepProps,
};
export type {
  BookActions,
  BookController,
  BookLabels,
  BookLayout,
  BookmarkReason,
  BookOptions,
  BookPageState,
  BookBlockState,
  BookPose,
  BookReason,
  BookRenderer,
  BookRibbonMarkState,
  BookRibbonState,
  BookRootState,
  BookStepState,
  Columns,
  MarkDetails,
  StepDetails,
  TurnBack,
} from '../primitive';
