import { Dialog } from 'radix-ui';
import {
  ComponentProps,
  createContext,
  useContext,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { cn } from '~/src/util';

import { useIsMobile } from '../../util';
import { Genie, GenieFlight } from './Genie';

const LOOK = { range: { left: 47.5, right: 52.5 }, motionBlur: 1, easing: 1 };

const GenieContext = createContext<Genie | null>(null);

function useGenie(component: string) {
  const genie = useContext(GenieContext);
  if (!genie) {
    throw new Error(`${component} must be used within <GenieDialog>`);
  }
  return genie;
}

export function GenieDialog({
  children,
  ...props
}: { children: React.ReactNode } & Dialog.DialogProps) {
  const [genie] = useState(() => new Genie(LOOK));

  useEffect(() => () => genie.dispose(), [genie]);

  return (
    <Dialog.Root {...props}>
      <GenieContext.Provider value={genie}>{children}</GenieContext.Provider>
    </Dialog.Root>
  );
}

export const GenieDialogPortal = Dialog.Portal;

export function GenieDialogOverlay({ ...props }: Dialog.DialogOverlayProps) {
  return <Dialog.Overlay {...props} />;
}

export function GenieDialogTrigger({
  onPointerEnter,
  onPointerDown,
  onFocus,
  ...props
}: Dialog.DialogTriggerProps) {
  const genie = useGenie('GenieDialogTrigger');

  return (
    <Dialog.Trigger
      onPointerEnter={(event) => {
        genie.warm();
        onPointerEnter?.(event);
      }}
      onPointerDown={(event) => {
        genie.warm();
        onPointerDown?.(event);
      }}
      onFocus={(event) => {
        genie.warm();
        onFocus?.(event);
      }}
      {...props}
    />
  );
}

export function GenieDialogContent({ ...props }: Dialog.DialogContentProps) {
  return <Dialog.Content data-slot="dialog-content" {...props} />;
}

type Flight = Pick<GenieFlight, 'target' | 'onStart'>;

export interface GenieAnimationController {
  enter: (props?: Flight & { autoHide?: boolean }) => Promise<void>;
  exit: (props?: Flight) => Promise<void>;
  prepare: (props?: Pick<Flight, 'target'>) => void;
}

export function GenieBackdrop({
  ref,
  className,
  duration = 625,
  ...props
}: {
  ref: React.RefObject<GenieAnimationController | null>;
  className?: string;
  duration?: number;
} & Omit<ComponentProps<'div'>, 'ref'>) {
  const genie = useGenie('GenieBackdrop');
  const stageRef = useRef<HTMLDivElement>(null);
  const side = useIsMobile() ? 'top' : 'bottom';

  useLayoutEffect(() => {
    genie.mount(stageRef.current!);

    return () => genie.unmount();
  }, [genie]);

  useImperativeHandle(
    ref,
    () => ({
      prepare: (flight) => genie.prepare(flight?.target),
      enter: (flight) => genie.enter({ ...flight, side, duration }),
      exit: (flight) => genie.exit({ ...flight, side, duration }),
    }),
    [genie, side, duration],
  );

  return (
    <div
      ref={stageRef}
      className={cn('pointer-events-none absolute inset-0', className)}
      {...props}
    />
  );
}
