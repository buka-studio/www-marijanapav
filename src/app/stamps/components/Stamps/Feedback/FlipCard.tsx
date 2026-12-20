'use client';

import { mergeProps, renderElement, type RenderProp } from '@ui-sdk/react/primitive';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import React, {
  createContext,
  HTMLAttributes,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import useMatchMedia from '~/src/hooks/useMatchMedia';
import { clamp } from '~/src/math';
import { cn } from '~/src/util';

import { FlipTurn, type FlipSide } from './FlipTurn';

interface FlipCardContextValue {
  side: FlipSide;
  setSide: (next: FlipSide) => void;
}

const FlipCardContext = createContext<FlipCardContextValue | null>(null);

function useFlipCardContext(component: string) {
  const ctx = useContext(FlipCardContext);
  if (!ctx) {
    throw new Error(`${component} must be used within <FlipCard>`);
  }
  return ctx;
}

function hasNoTiltAncestor(target: Element | null, container: HTMLElement) {
  let el: Element | null = target;
  while (el && el !== container) {
    if ((el as HTMLElement).dataset?.noTilt !== undefined) {
      return true;
    }
    el = el.parentElement;
  }

  return !!(el && (el as HTMLElement).dataset?.noTilt !== undefined);
}

function useFocusFollowsFlip(side: FlipSide) {
  const cardRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const card = cardRef.current;
    const turnedAway = document.activeElement?.closest('[data-flip-face][inert]');
    if (!card || !turnedAway || !card.contains(turnedAway)) {
      return;
    }

    card
      .querySelector<HTMLElement>(`[data-flip-face="${side}"] [data-flip-trigger]`)
      ?.focus({ preventScroll: true });
  }, [side]);

  return cardRef;
}

interface FlipCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  side?: FlipSide;
  onSideChange?: (side: FlipSide) => void;
  render?: RenderProp;
  children?: React.ReactNode;
  disableTilt?: boolean;
  shine?: boolean;
  swipeable?: boolean;
}

function getHoverTiltFromPointer(opts: {
  event: React.MouseEvent<HTMLElement>;
  container: HTMLElement;
  factor: number;
}) {
  const { event, container, factor } = opts;
  const rect = container.getBoundingClientRect();

  const x = clamp(0, container.clientWidth, event.clientX - rect.left);
  const y = clamp(0, container.clientHeight, event.clientY - rect.top);

  const rotateY = (x / container.clientWidth) * factor - factor / 2;
  const rotateX = (y / container.clientHeight) * factor - factor / 2;

  return { rotateX, rotateY };
}

export function FlipCard({
  side: sideProp,
  onSideChange,
  render,
  className,
  style,
  onMouseMove,
  onMouseLeave,
  onPointerDown,
  children,
  shine = true,
  swipeable = true,
  disableTilt: _disableTilt = false,
  ...divProps
}: FlipCardProps) {
  const isTouch = useMatchMedia('(pointer: coarse)');
  const isControlled = typeof sideProp !== 'undefined';
  const [uncontrolledSide, setUncontrolledSide] = useState<FlipSide>('front');
  const side = (isControlled ? sideProp : uncontrolledSide) as FlipSide;

  const setSide = useCallback(
    (next: FlipSide) => {
      if (!isControlled) {
        setUncontrolledSide(next);
      }
      onSideChange?.(next);
    },
    [isControlled, onSideChange],
  );

  const prefersReduced = useReducedMotion();
  const disableTilt = prefersReduced || _disableTilt || isTouch;
  const flipAngle = useMotionValue(0);
  const [turn] = useState(() => new FlipTurn(flipAngle));
  const tiltX = useMotionValue(0);
  const tiltY = useMotionValue(0);
  const springX = useSpring(tiltX, { stiffness: 400, damping: 30 });
  const springY = useSpring(tiltY, { stiffness: 400, damping: 30 });
  const compositeRotateY = useTransform(
    [flipAngle, springY],
    ([f, y]) => (Number(f) || 0) + (Number(y) || 0),
  );

  useEffect(() => {
    turn.show(side);
  }, [side, turn]);

  useEffect(() => () => turn.dispose(), [turn]);

  const cardRef = useFocusFollowsFlip(side);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      onPointerDown?.(e);

      if (swipeable && !e.defaultPrevented) {
        turn.swipe(e.currentTarget, e.nativeEvent, setSide);
      }
    },
    [onPointerDown, swipeable, turn, setSide],
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      const container = e.currentTarget;
      if (!container || disableTilt) {
        return;
      }
      const target = e.target;
      if (hasNoTiltAncestor(target as Element, container)) {
        return;
      }

      const t = getHoverTiltFromPointer({ event: e as any, container, factor: 5 });
      tiltX.set(t.rotateX);
      tiltY.set(t.rotateY);
    },
    [disableTilt, tiltX, tiltY],
  );

  const handleMouseLeave = useCallback(() => {
    tiltX.set(0);
    tiltY.set(0);
  }, [tiltX, tiltY]);

  const ctx = useMemo<FlipCardContextValue>(() => ({ side, setSide }), [side, setSide]);

  const shineOffset = useTransform(springY, (value) => ((value ?? 0) / 10) * 120);
  const shineTransform = useMotionTemplate`translateX(${shineOffset}%)
  ${side === 'back' ? 'rotateY(180deg)' : ''}`;

  const content = (
    <FlipCardContext.Provider value={ctx}>
      <motion.div
        className="group/flipcard relative h-full w-full"
        style={{
          transformStyle: 'preserve-3d',
          rotateX: springX,
          rotateY: compositeRotateY,
        }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {children}

        {shine && (
          <div className="pointer-events-none absolute inset-0 transform-[translateZ(2px)] overflow-clip">
            <motion.div
              aria-hidden
              className="hoverable:block absolute inset-0 hidden rounded-[inherit] opacity-0 transition-opacity duration-500 group-hover/flipcard:opacity-100"
              style={{
                mixBlendMode: 'soft-light',
                maskImage:
                  'linear-gradient(90deg, transparent 0%, rgba(0,0,0,1) 20%, rgba(0,0,0,1) 80%, transparent 100%)',
                background:
                  'linear-gradient(120deg, transparent 30%, rgba(255,255,255,0.1) 45%, transparent 70%)',
                filter: 'blur(2px)',
                transform: shineTransform,
              }}
            />
          </div>
        )}
      </motion.div>
    </FlipCardContext.Provider>
  );

  return renderElement(
    'div',
    mergeProps(
      {
        ...divProps,
        className: cn('relative', swipeable && 'touch-pan-y touch-pinch-zoom', className),
        style: { perspective: '1200px', ...style },
        onPointerDown: handlePointerDown,
        children: content,
      },
      { ref: cardRef },
    ),
    render,
  );
}

interface FaceProps extends HTMLAttributes<HTMLDivElement> {
  render?: RenderProp;
  children?: React.ReactNode;
}

export function FlipCardFront({ render, className, ...divProps }: FaceProps) {
  const { side } = useFlipCardContext('FlipCardFront');

  return renderElement(
    'div',
    {
      ...divProps,
      className: cn('absolute inset-0 transform-[translateZ(1px)] backface-hidden', className),
      'data-flip-face': 'front',
      inert: side !== 'front',
    },
    render,
  );
}

export function FlipCardBack({ render, className, style, ...divProps }: FaceProps) {
  const { side } = useFlipCardContext('FlipCardBack');

  return renderElement(
    'div',
    {
      ...divProps,
      className: cn('absolute inset-0 backface-hidden', className),
      style: { transform: 'rotateY(180deg) translateZ(1px)', ...style },
      'data-flip-face': 'back',
      inert: side !== 'back',
    },
    render,
  );
}

interface FlipCardTriggerProps extends HTMLAttributes<HTMLElement> {
  render?: RenderProp;
  children?: React.ReactNode;
  to?: FlipSide | 'toggle';
}

export function FlipCardTrigger({ render, to = 'toggle', onClick, ...rest }: FlipCardTriggerProps) {
  const { side, setSide } = useFlipCardContext('FlipCardTrigger');

  return renderElement(
    'button',
    {
      ...(render ? rest : { ...rest, type: 'button' }),
      'data-flip-trigger': '',
      onClick: (e: React.MouseEvent<HTMLElement>) => {
        onClick?.(e);
        setSide(to === 'toggle' ? (side === 'front' ? 'back' : 'front') : to);
      },
    },
    render,
  );
}

export default FlipCard;
