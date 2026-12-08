'use client';

import Image from 'next/image';

import { Sketchbook, SketchbookPage, type SketchbookProps } from '~/src/components/Sketchbook';
import useSearchParam from '~/src/hooks/useSearchParam';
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
  'front' | 'back' | 'look' | 'curl' | 'layout' | 'children'
>;

// the site's own sketchbook: its covers, its pages, in the site's theme.
// shut, nobody sees inside: its pages are left empty
export default function SketchbookVolume({ shut, ...props }: SketchbookVolumeProps) {
  const look = useThemedPulp();
  // ?curl=false: plain folding pages, for testing
  const curl = useSearchParam('curl') !== 'false';

  return (
    <Sketchbook
      className="sketchbook-card-volume"
      layout="spread"
      front={front}
      back={back}
      look={look}
      curl={curl}
      shut={shut}
      {...props}
    >
      <SketchbookPage />
      <SketchbookPage>{!shut && <SketchbookOwner />}</SketchbookPage>
      {sketches.map((sketch) => (
        <SketchbookPage key={sketch.image.src}>
          {!shut && (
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
        <SketchbookPage key={`blank-${index}`} />
      ))}
      <SketchbookPage />
      <SketchbookPage markable={false}>{!shut && <SketchbookPocket />}</SketchbookPage>
    </Sketchbook>
  );
}
