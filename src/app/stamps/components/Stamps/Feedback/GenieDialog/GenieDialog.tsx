import { Dialog, DialogBackdrop, DialogContent, DialogTrigger } from '@ui-sdk/react/dialog';
import { mergeProps, renderElement, type RenderProp } from '@ui-sdk/react/primitive';
import { useReducedMotion } from 'framer-motion';
import {
  ComponentProps,
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import type { Styled } from '~/src/components/ui/Styled';
import { cn } from '~/src/util';

import { Genie } from './Genie';
import { Presence } from './Presence';
import type { WarpSide } from './Warp';

const LOOK = { range: { left: 47.5, right: 52.5 }, motionBlur: 1, easing: 1 };

interface GenieDialogContextValue {
  genie: Genie;
  presence: Presence;
  revealed: boolean;
}

const GenieDialogContext = createContext<GenieDialogContextValue | null>(null);

function useGenieDialog() {
  const context = useContext(GenieDialogContext);
  if (!context) {
    throw new Error('GenieDialog parts must be rendered inside <GenieDialog>');
  }
  return context;
}

type DialogProps = ComponentProps<typeof Dialog>;

export function GenieDialog({
  open,
  defaultOpen = false,
  onOpenChange,
  onOpenChangeComplete,
  side = 'bottom',
  duration = 625,
  children,
  ...props
}: DialogProps & { side?: WarpSide; duration?: number }) {
  const [genie] = useState(() => new Genie(LOOK));
  const [state, setState] = useState(Presence.initial);
  const [presence] = useState(() => new Presence(genie, setState));
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const still = Boolean(useReducedMotion());
  const wanted = open ?? uncontrolledOpen;

  useLayoutEffect(() => {
    presence.tune({ side, duration, still, onSettle: onOpenChangeComplete });
  });

  useLayoutEffect(() => {
    presence.want(wanted);
  }, [presence, wanted]);

  useEffect(() => () => genie.dispose(), [genie]);

  const handleOpenChange: DialogProps['onOpenChange'] = (next, details) => {
    if (presence.busy) {
      return;
    }

    onOpenChange?.(next, details);

    if (!details.canceled) {
      setUncontrolledOpen(next);
    }
  };

  const context = useMemo(
    () => ({ genie, presence, revealed: state.revealed }),
    [genie, presence, state.revealed],
  );

  return (
    <Dialog {...props} open={state.present} onOpenChange={handleOpenChange}>
      <GenieDialogContext value={context}>{children}</GenieDialogContext>
    </Dialog>
  );
}

export function GenieDialogTrigger(props: ComponentProps<typeof DialogTrigger>) {
  const { genie } = useGenieDialog();
  const warm = () => genie.warm();

  return (
    <DialogTrigger
      {...mergeProps({ onPointerEnter: warm, onPointerDown: warm, onFocus: warm }, props)}
    />
  );
}

export function GenieDialogPortal({
  container,
  children,
}: {
  container: Element | null;
  children: ReactNode;
}) {
  return container ? createPortal(children, container) : null;
}

export function GenieDialogStage({ className, ...props }: ComponentProps<'div'>) {
  const { genie } = useGenieDialog();
  const stageRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    genie.mount(stageRef.current!);

    return () => genie.unmount();
  }, [genie]);

  return (
    <div
      ref={stageRef}
      data-slot="genie-stage"
      className={cn('pointer-events-none absolute inset-0', className)}
      {...props}
    />
  );
}

export function GenieDialogContent({
  className,
  ...props
}: Omit<Styled<typeof DialogContent>, 'inline' | 'container'>) {
  const { presence, revealed } = useGenieDialog();

  return (
    <DialogContent
      inline
      data-revealed={revealed ? '' : undefined}
      className={cn(
        'opacity-0 transition-all duration-200 outline-none data-ending-style:transition-none data-revealed:opacity-100 data-revealed:duration-100',
        className,
      )}
      {...mergeProps(props, { ref: presence.content })}
    />
  );
}

export function GenieDialogSubject({
  active = true,
  render,
  ...props
}: ComponentProps<'div'> & { active?: boolean; render?: RenderProp }) {
  const { presence } = useGenieDialog();
  const subjectRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (active && subjectRef.current) {
      return presence.picture(subjectRef.current);
    }
  }, [active, presence]);

  return renderElement('div', mergeProps(props, { ref: subjectRef }), render);
}

export { DialogBackdrop as GenieDialogOverlay };
