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
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { createSketchbookController, SketchbookScroller } from '~/src/components/Sketchbook';
import Button from '~/src/components/ui/Button';
import useInputSource from '~/src/hooks/useInputSource';
import { whenIdle } from '~/src/util';

import { HOME_TITLE, SKETCHBOOK_TITLE } from '../../titles';
import { clamp } from './easing';
import Flight from './Flight';
import { SKETCHBOOK_PATH, sketchesBy } from './pages';
import type RestingBook from './RestingBook';
import SketchbookVolume from './SketchbookVolume';
import { unthemed } from './unthemed';

const SWUNG = 0.36;
const SPREADS_AHEAD = 2;

function measureCanvasBleed(slot: HTMLDivElement) {
  const measure = () => {
    const style = getComputedStyle(slot);
    const px = (name: string) => parseFloat(style.getPropertyValue(name));
    const page = px('--sketchbook-card-page');
    if (!(page > 0)) {
      return;
    }

    const inline = clamp(px('--sketchbook-card-room-inline') / page, 0.06, 0.6);
    const block = clamp(px('--sketchbook-card-room-block') / page, SWUNG, 1.6);
    slot.style.setProperty('--book-bleed-inline', String(inline));
    slot.style.setProperty('--book-bleed-block', String(block));
  };

  measure();
  window.addEventListener('resize', measure);

  return () => window.removeEventListener('resize', measure);
}

function useBuiltAhead() {
  const [built, setBuilt] = useState(false);
  useEffect(() => whenIdle(() => setBuilt(true)), []);

  return built;
}

// the dialog and the address follow each other: open at the sketchbook's own, shut anywhere else
function useAddress(dialog: DialogController, rest: RestingBook, arrived: boolean) {
  const there = usePathname() === SKETCHBOOK_PATH;
  const followed = useRef(arrived);
  const stepped = useRef(false);

  useEffect(() => {
    document.title = there ? SKETCHBOOK_TITLE : HOME_TITLE;
    if (followed.current === there) return;
    followed.current = there;
    if (there === dialog.isOpen()) return;
    if (there) rest.press();
    else void dialog.close();
  }, [there, dialog, rest]);

  return (open: boolean) => {
    const at = window.location.pathname === SKETCHBOOK_PATH;
    if (open && !at) {
      window.history.pushState(null, '', SKETCHBOOK_PATH);
      stepped.current = true;
    } else if (!open && at) {
      if (stepped.current) window.history.back();
      else window.history.pushState(null, '', '/');
      stepped.current = false;
    }
  };
}

type Props = {
  arrived?: boolean;
  bookmark: number;
  rest: RestingBook;
  controller: DialogController;
};

export default function SketchbookDialog({
  arrived = false,
  bookmark,
  rest,
  controller: dialog,
}: Props) {
  const [controller] = useState(() => createSketchbookController());
  useInputSource();
  useEffect(() => rest.opens(() => void dialog.open()), [rest, dialog]);
  const builtAhead = useBuiltAhead();
  const [reached, setReached] = useState(0);
  const [opened, setOpened] = useState(false);
  const [landed, setLanded] = useState(arrived);
  const address = useAddress(dialog, rest, arrived);
  const shown = landed ? '' : undefined;

  const [flight] = useState(
    () =>
      new Flight({
        arrived,
        from: () => rest.element,
        ajar: () => rest.ajar,
        ready: () => controller.readyBookmark(),
        open: () => controller.goToBookmark(),
        read: () => {
          const pages = controller.getPageCount() ?? 0;

          return pages > 1 ? (controller.getPage() - 1) / (pages - 1) : 0;
        },
        shut: (onto, within) =>
          onto === 'back' ? controller.last({ within }) : controller.first({ within }),
        front: () => controller.first({ instant: true }),
        lies: (live) => controller.getLie(live) ?? 0,
        turning: () => controller.isTurning() ?? false,
        pose: (pose) => controller.setPose(pose),
        columns: () => controller.getColumns() ?? 2,
        away: (away) => (away ? rest.leave() : rest.land()),
      }),
  );

  return (
    <Dialog
      controller={dialog}
      defaultOpen={arrived}
      onOpenChange={(open) => {
        address(open);
        setLanded(false);
        if (open) {
          flight.out();
          return;
        }

        rest.settle();
        flight.back();
      }}
      onOpenChangeComplete={(open) => {
        if (open) {
          setOpened(true);
        } else {
          flight.home();
        }
      }}
    >
      <DialogBackdrop
        ref={flight.fade}
        className="sketchbook-card-backdrop"
        data-arrived={shown}
        data-inline={arrived ? '' : undefined}
      />
      <DialogContent
        className="sketchbook-card-modal"
        keepMounted={builtAhead}
        inline={arrived}
        data-inline={arrived ? '' : undefined}
        initialFocus={() => controller.getElement()}
        finalFocus={() => rest.button}
      >
        <DialogTitle className="sr-only">Sketchbook</DialogTitle>
        <DialogDescription className="sr-only">
          A sketchbook. Drag a page, scroll or press the arrow keys to turn it.
        </DialogDescription>

        <SketchbookScroller
          className="sketchbook-card-scroller"
          onClick={(event) => {
            const pressed = event.target as Element;
            const bare = pressed.matches('.sketchbook-block') && !flight.shows(event.clientX);
            const besideTheBook = bare || !pressed.closest('.sketchbook-card-flyer');
            if (besideTheBook) {
              dialog.close({ reason: 'outside-press', event: event.nativeEvent });
            }
          }}
        >
          <div ref={measureCanvasBleed} className="sketchbook-card-slot">
            <div
              ref={flight.bind}
              className="sketchbook-card-flyer"
              data-arrived={shown}
              style={arrived ? unthemed : undefined}
            >
              <SketchbookVolume
                dry
                wheel
                defaultPage={arrived ? bookmark : undefined}
                ribbon={arrived ? 'drops' : true}
                controller={controller}
                bookmark={bookmark}
                drawn={sketchesBy(
                  Math.max(bookmark, reached),
                  opened || (arrived && builtAhead) ? SPREADS_AHEAD : 0,
                )}
                onPageChange={(page) => {
                  flight.wake();
                  setReached((before) => Math.max(before, page));
                }}
              />
            </div>
          </div>
        </SketchbookScroller>

        <div ref={flight.fade} className="sketchbook-card-close" data-arrived={shown}>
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
