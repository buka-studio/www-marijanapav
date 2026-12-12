'use client';

import type { ComponentProps } from 'react';

import { useBookPageIndex } from '~/src/components/Book';
import { cn } from '~/src/util';

const spineOf = (page: number) => (page % 2 ? 'right' : 'left');

type SketchbookImageProps = Omit<ComponentProps<'img'>, 'src'> & { src: string };

// fills its page, held to the spine
export default function SketchbookImage({ className, alt = '', ...props }: SketchbookImageProps) {
  const spine = spineOf(useBookPageIndex());

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt={alt}
      decoding="async"
      draggable={false}
      {...props}
      data-spine={spine}
      className={cn('sketchbook-image', className)}
    />
  );
}

export { spineOf };
export type { SketchbookImageProps };
