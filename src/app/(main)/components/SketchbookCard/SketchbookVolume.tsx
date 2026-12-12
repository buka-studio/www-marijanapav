'use client';

import { getImageProps } from 'next/image';

import {
  Sketchbook,
  SketchbookImagePage,
  SketchbookPage,
  type SketchbookProps,
} from '~/src/components/Sketchbook';
import useThemedPulp from '~/src/hooks/useThemedPulp';

import { blankPages, sketches, type Sketch } from './pages';
import SketchbookOwner from './SketchbookOwner';
import SketchbookPocket from './SketchbookPocket';

const front = {
  label: { text: 'Sketchbook', size: 0.045, height: 0.5 },
  className: 'font-libertinus tracking-[0.18em] uppercase',
};
const back = {
  label: { text: 'basenotes', size: 0.036, height: 0.95, across: 0.088, climbs: true },
  className: 'font-sans font-medium tracking-[0.02em]',
};

const PAGE_WIDTH = '(width < 576px) 100vw, 510px';

function fileOf({ image, alt }: Sketch) {
  const { src, srcSet, sizes } = getImageProps({
    src: image,
    alt,
    sizes: PAGE_WIDTH,
    quality: 90,
  }).props;

  return { src, srcSet, sizes, alt };
}

type SketchbookVolumeProps = Omit<
  SketchbookProps,
  'front' | 'back' | 'look' | 'layout' | 'children'
> & {
  drawn?: number;
};

export default function SketchbookVolume({
  shut,
  drawn = sketches.length,
  ...props
}: SketchbookVolumeProps) {
  const look = useThemedPulp();

  return (
    <Sketchbook
      className="sketchbook-card-volume"
      layout="spread"
      front={front}
      back={back}
      look={look}
      shut={shut}
      {...props}
    >
      <SketchbookPage />
      <SketchbookPage>{!shut && <SketchbookOwner />}</SketchbookPage>
      {sketches.map((sketch, index) => (
        <SketchbookImagePage
          key={sketch.image.src}
          dotted
          {...(!shut && index < drawn && fileOf(sketch))}
        />
      ))}
      {Array.from({ length: blankPages }, (_, index) => (
        <SketchbookImagePage key={`blank-${index}`} dotted />
      ))}
      <SketchbookImagePage dotted />
      <SketchbookPage markable={false}>{!shut && <SketchbookPocket />}</SketchbookPage>
    </Sketchbook>
  );
}
