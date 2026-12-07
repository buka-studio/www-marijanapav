'use client';

import { useLayoutEffect, useState } from 'react';

import CoverSheet from './CoverSheet';
import type { CoverLabel, CoverLook } from './look';
import type { Reveal } from './reveal';

type BookCoverProps = {
  look?: CoverLook;
  label?: CoverLabel;
  reveal?: Reveal;
  // a change washes the new look in over the old one
  wash?: unknown;
  // arrives finished: the first picture is not washed in
  dry?: boolean;
  // nobody is looking: painted when the page is idle, never washed in
  late?: boolean;
  className?: string;
};

export default function BookCover({
  look,
  label,
  reveal,
  wash,
  dry,
  late,
  className,
}: BookCoverProps) {
  const [sheet] = useState(() => new CoverSheet());
  useLayoutEffect(() => {
    if (look) sheet.dress({ look, label, reveal, wash, dry, late });
  }, [sheet, look, label, reveal, wash, dry, late]);

  return <canvas ref={sheet.bind} className={className} role="img" aria-label={label?.text} />;
}
