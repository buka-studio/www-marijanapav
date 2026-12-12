'use client';

import type { DialogController } from '@ui-sdk/react/dialog';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type RefObject } from 'react';

import { defaultBookmark, SKETCHBOOK_PATH } from './pages';
import RestingBook from './RestingBook';
import SketchbookCardFrame from './SketchbookCardFrame';

const SketchbookDialog = dynamic(() => import('./SketchbookDialog'), { ssr: false });

function useDialogOnceWanted(ref: RefObject<HTMLElement | null>, already: boolean) {
  const [dialog, setDialog] = useState<DialogController>();

  useEffect(() => {
    const node = ref.current;
    if (!node) {
      return;
    }

    let mounted = true;
    const load = () => {
      observer.disconnect();
      void import('@ui-sdk/react/dialog').then(({ createDialogController }) => {
        if (mounted) {
          setDialog((made) => made ?? createDialogController());
        }
      });
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          load();
        }
      },
      { rootMargin: '100%' },
    );
    if (already) {
      load();
    } else {
      observer.observe(node);
    }

    return () => {
      mounted = false;
      observer.disconnect();
    };
  }, [ref, already]);

  return dialog;
}

export default function SketchbookCard() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const [rest] = useState(() => new RestingBook());
  const dialog = useDialogOnceWanted(sceneRef, usePathname() === SKETCHBOOK_PATH);

  return (
    <SketchbookCardFrame rest={rest} sceneRef={sceneRef}>
      {dialog && <SketchbookDialog bookmark={defaultBookmark} rest={rest} controller={dialog} />}
    </SketchbookCardFrame>
  );
}
