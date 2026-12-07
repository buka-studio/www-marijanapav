'use client';

import type { DialogController } from '@ui-sdk/react/dialog';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState, type RefObject } from 'react';

import GridBackground from '~/src/components/GridBackground';

import Card from '../Card';
import { defaultBookmark } from './pages';
import RestingBook from './RestingBook';

import './SketchbookCard.css';

const SketchbookAtRest = dynamic(() => import('./Sketchbook').then((m) => m.SketchbookAtRest));
const SketchbookDialog = dynamic(() => import('./SketchbookDialog'), { ssr: false });

function useDialogOnceNearViewport(ref: RefObject<HTMLElement | null>) {
  const [dialog, setDialog] = useState<DialogController>();

  useEffect(() => {
    const node = ref.current;
    if (!node) {
      return;
    }

    let mounted = true;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) {
          return;
        }
        observer.disconnect();
        void import('@ui-sdk/react/dialog').then(({ createDialogController }) => {
          if (mounted) {
            setDialog(createDialogController());
          }
        });
      },
      { rootMargin: '100%' },
    );
    observer.observe(node);

    return () => {
      mounted = false;
      observer.disconnect();
    };
  }, [ref]);

  return dialog;
}

export default function SketchbookCard() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const [rest] = useState(() => new RestingBook());
  const dialog = useDialogOnceNearViewport(sceneRef);

  return (
    <Card id="sketchbook" containerClassName="sketchbook-card">
      <div
        ref={sceneRef}
        className="sketchbook-scene relative grid h-full min-h-[300px] w-full place-items-center overflow-clip"
      >
        <GridBackground className="absolute top-0 left-0 h-full w-full" n={300} />
        <SketchbookAtRest ref={rest.bind} onOpen={rest.press} bookmark={defaultBookmark} />
      </div>
      {dialog && <SketchbookDialog bookmark={defaultBookmark} rest={rest} controller={dialog} />}
    </Card>
  );
}
