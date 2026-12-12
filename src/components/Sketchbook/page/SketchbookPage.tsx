'use client';

import { createContext, use, useMemo, useState } from 'react';

import {
  BookPage,
  useBookCanvas,
  useBookPageIndex,
  type BookPagePicture,
  type BookPageProps,
} from '~/src/components/Book';
import { cn } from '~/src/util';

import PagePress from './PagePress';
import SketchbookImage, { spineOf, type SketchbookImageProps } from './SketchbookImage';

const ShutContext = createContext(false);

type SketchbookPageProps = BookPageProps & { dotted?: boolean };

export default function SketchbookPage({ dotted, className, ...props }: SketchbookPageProps) {
  return (
    <BookPage
      {...props}
      className={(state) =>
        cn(
          dotted && 'sketchbook-dotted',
          typeof className === 'function' ? className(state) : className,
        )
      }
    />
  );
}

type SketchbookImagePageProps = Omit<SketchbookPageProps, 'picture' | 'children'> &
  Partial<Pick<SketchbookImageProps, 'src' | 'srcSet' | 'sizes' | 'alt'>>;

// a page that is its paper and one image, or only the paper: drawn off the main thread where the book can
function SketchbookImagePage({
  src,
  srcSet,
  sizes,
  alt,
  dotted = false,
  ...props
}: SketchbookImagePageProps) {
  const pressing = useBookCanvas() && !use(ShutContext);
  const edge = spineOf(useBookPageIndex());
  const [failed, setFailed] = useState<string>();
  const pressed = pressing && failed !== src;
  const picture = useMemo<BookPagePicture | undefined>(() => {
    if (!pressed) return undefined;
    if (!src) return PagePress.blank(dotted);

    return async (size) => {
      const page = await PagePress.draw({ image: src, srcSet, edge, dotted, ...size });
      if (!page) setFailed(src);

      return page;
    };
  }, [pressed, src, srcSet, edge, dotted]);

  return (
    <SketchbookPage {...props} dotted={dotted} picture={picture}>
      {src && !pressed && <SketchbookImage src={src} srcSet={srcSet} sizes={sizes} alt={alt} />}
      {src && pressed && alt && <span role="img" aria-label={alt} className="sr-only" />}
    </SketchbookPage>
  );
}

export { ShutContext, SketchbookImagePage };
export type { SketchbookImagePageProps, SketchbookPageProps };
