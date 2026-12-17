import dynamic from 'next/dynamic';
import type { ReactNode, Ref } from 'react';

import GridBackground from '~/src/components/GridBackground';

import Card from '../Card';
import { defaultBookmark } from './pages';
import type RestingBook from './RestingBook';

import './SketchbookCard.css';

const SketchbookAtRest = dynamic(() => import('./SketchbookAtRest'));

type Props = {
  rest: RestingBook;
  sceneRef?: Ref<HTMLDivElement>;
  children?: ReactNode;
};

export default function SketchbookCardFrame({ rest, sceneRef, children }: Props) {
  return (
    <Card id="sketchbook" containerClassName="sketchbook-card">
      <div
        ref={sceneRef}
        className="sketchbook-card-scene relative grid h-full min-h-[300px] w-full place-items-center overflow-clip"
      >
        <GridBackground className="absolute top-0 left-0 h-full w-full rounded-none" n={300} />
        <SketchbookAtRest ref={rest.bind} onOpen={rest.press} bookmark={defaultBookmark} />
      </div>
      {children}
    </Card>
  );
}
