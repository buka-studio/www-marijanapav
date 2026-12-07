'use client';

import { XIcon } from '@phosphor-icons/react';
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  type DialogController,
} from '@ui-sdk/react/dialog';
import { useEffect, useState } from 'react';

import { BookScroller, createBookController } from '~/src/components/page-turner';
import Button from '~/src/components/ui/Button';
import useInputSource from '~/src/hooks/useInputSource';

import { clamp } from './easing';
import Flight from './Flight';
import type RestingBook from './RestingBook';
import Sketchbook from './Sketchbook';

function measureCanvasBleed(slot: HTMLDivElement) {
  const measure = () => {
    const style = getComputedStyle(slot);
    const px = (name: string) => parseFloat(style.getPropertyValue(name));
    const page = px('--sketchbook-page');
    if (!(page > 0)) {
      return;
    }

    const inline = clamp(px('--sketchbook-room-inline') / page, 0.06, 0.6);
    const block = clamp(px('--sketchbook-room-block') / page, 0.2, 1.6);
    slot.style.setProperty('--sketchbook-bleed-inline', String(inline));
    slot.style.setProperty('--sketchbook-bleed-block', String(block));
  };

  measure();
  window.addEventListener('resize', measure);

  return () => window.removeEventListener('resize', measure);
}

type Props = {
  bookmark: number;
  rest: RestingBook;
  controller: DialogController;
};

export default function SketchbookDialog({ bookmark, rest, controller: dialog }: Props) {
  const [controller] = useState(() => createBookController());
  useInputSource();
  useEffect(() => rest.opens(() => void dialog.open()), [rest, dialog]);

  const [flight] = useState(
    () =>
      new Flight({
        from: () => rest.element,
        ajar: () => rest.ajar,
        open: () => controller.goToBookmark(),
        read: () => {
          const pages = controller.getPageCount() ?? 0;

          return pages > 1 ? (controller.getPage() - 1) / (pages - 1) : 0;
        },
        shut: (onto, within) =>
          onto === 'back' ? controller.last({ within }) : controller.first({ within }),
        front: () => controller.first({ instant: true }),
        lies: (live) => controller.getLie(live) ?? 0,
        columns: () => controller.getColumns() ?? 2,
        away: (away) => (away ? rest.leave() : rest.land()),
      }),
  );

  return (
    <Dialog
      controller={dialog}
      onOpenChange={(open) => {
        if (open) {
          flight.out();
          return;
        }

        rest.settle();
        flight.back();
      }}
    >
      <DialogBackdrop ref={flight.fade} className="sketchbook-backdrop" />
      <DialogContent
        className="sketchbook-modal"
        initialFocus='[data-slot="book-pages"]'
        finalFocus={() => rest.button}
      >
        <DialogTitle className="sr-only">Sketchbook</DialogTitle>
        <DialogDescription className="sr-only">
          A sketchbook. Drag a page or press the arrow keys to turn it.
        </DialogDescription>

        <BookScroller
          className="sketchbook-scroller"
          onClick={(event) => {
            const besideTheBook = !(event.target as Element).closest('.sketchbook-flyer');
            if (besideTheBook) {
              dialog.close();
            }
          }}
        >
          <div ref={measureCanvasBleed} className="sketchbook-slot">
            <div ref={flight.bind} className="sketchbook-flyer">
              <Sketchbook controller={controller} bookmark={bookmark} onPageChange={flight.wake} />
            </div>
          </div>
        </BookScroller>

        <div ref={flight.fade} className="sketchbook-close">
          <DialogClose
            render={
              <Button
                aria-label="Close"
                buttonClassName="p-3"
                iconLeft={<XIcon className="h-5 w-5" aria-hidden="true" />}
              />
            }
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
