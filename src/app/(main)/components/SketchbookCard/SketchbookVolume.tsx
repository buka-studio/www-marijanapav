'use client';

import Image from 'next/image';

import { Sketchbook, SketchbookPage, type SketchbookProps } from '~/src/components/Sketchbook';
import useThemedPulp from '~/src/hooks/useThemedPulp';

import { blankPages, sketches } from './pages';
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

const spineEdge = { left: 'object-right', right: 'object-left' };

type SketchbookVolumeProps = Omit<
  SketchbookProps,
  'front' | 'back' | 'look' | 'layout' | 'children'
> & {
  drawn?: number;
};

// the site's own sketchbook: its covers, its pages, in the site's theme.
// shut, nobody sees inside: its pages are left empty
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
        <SketchbookPage key={sketch.image.src} className="sketchbook-dotted">
          {!shut && index < drawn && (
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
        </SketchbookPage>
      ))}
      {Array.from({ length: blankPages }, (_, index) => (
        <SketchbookPage key={`blank-${index}`} className="sketchbook-dotted" />
      ))}
      <SketchbookPage className="sketchbook-dotted" />
      <SketchbookPage markable={false}>{!shut && <SketchbookPocket />}</SketchbookPage>
    </Sketchbook>
  );
}
