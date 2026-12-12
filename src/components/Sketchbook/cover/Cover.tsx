'use client';

import { useLayoutEffect, useState, type ComponentProps } from 'react';

import { BookCoverSheet } from '~/src/components/Book';

import CoverSheet from './CoverSheet';
import type { CoverLabel, CoverLook } from './look';
import type { Reveal } from './reveal';

type CoverProps = Omit<ComponentProps<'canvas'>, 'ref'> & {
  look?: CoverLook;
  label?: CoverLabel;
  reveal?: Reveal;
  // a change washes the new look in over the old one
  wash?: unknown;
  // arrives finished: the first picture is not washed in
  dry?: boolean;
  // nobody is looking: painted when the page is idle, never washed in
  late?: boolean;
};

// a book cover's sheet, pressed and lettered
export default function Cover({ look, label, reveal, wash, dry, late, ...props }: CoverProps) {
  const [sheet] = useState(() => new CoverSheet());
  useLayoutEffect(() => {
    if (look) sheet.dress({ look, label, reveal, wash, dry, late });
  }, [sheet, look, label, reveal, wash, dry, late]);

  return <BookCoverSheet role="img" aria-label={label?.text} {...props} ref={sheet.bind} />;
}
