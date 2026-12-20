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
  useState,
} from 'react';

import useMatchMedia from '~/src/hooks/useMatchMedia';
import { clamp } from '~/src/math';
import { cn } from '~/src/util';

import { FlipFocus } from './FlipFocus';
import { FlipTurn, type FlipSide } from './FlipTurn';

const TILT_DEGREES = 5;

interface FlipCardContextValue {
  side: FlipSide;
  setSide: (next: FlipSide) => void;
  focus: FlipFocus;
}

const FlipCardContext = createContext<FlipCardContextValue | null>(null);
const FlipFaceContext = createContext<FlipSide | null>(null);

function useFlipCard() {
  const context = useContext(FlipCardContext);
  if (!context) {
    throw new Error('FlipCard parts must be rendered inside <FlipCard>');
  }
  return context;
}

function tiltToward(event: React.MouseEvent<HTMLElement>) {
  const card = event.currentTarget;
  const rect = card.getBoundingClientRect();
  const x = clamp(0, card.clientWidth, event.clientX - rect.left);
  const y = clamp(0, card.clientHeight, event.clientY - rect.top);

  return {
    rotateX: (y / card.clientHeight - 0.5) * TILT_DEGREES,
    rotateY: (x / card.clientWidth - 0.5) * TILT_DEGREES,
  };
}

function isOverNoTiltArea(event: React.MouseEvent<HTMLElement>) {
  const area = (event.target as Element).closest('[data-no-tilt]');

  return area !== null && event.currentTarget.contains(area);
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

export function FlipCard({
  side: controlledSide,
  onSideChange,
  render,
  className,
  style,
  onPointerDown,
  children,
  shine = true,
  swipeable = true,
  disableTilt = false,
  ...divProps
}: FlipCardProps) {
  const isTouch = useMatchMedia('(pointer: coarse)');
  const prefersReduced = useReducedMotion();
  const [uncontrolledSide, setUncontrolledSide] = useState<FlipSide>('front');
  const side = controlledSide ?? uncontrolledSide;

  const setSide = useCallback(
    (next: FlipSide) => {
      setUncontrolledSide(next);
      onSideChange?.(next);
    },
    [onSideChange],
  );

  const tilts = !(prefersReduced || disableTilt || isTouch);
  const flipAngle = useMotionValue(0);
  const [turn] = useState(() => new FlipTurn(flipAngle));
  const [focus] = useState(() => new FlipFocus());
  const tiltX = useMotionValue(0);
  const tiltY = useMotionValue(0);
  const springX = useSpring(tiltX, { stiffness: 400, damping: 30 });
  const springY = useSpring(tiltY, { stiffness: 400, damping: 30 });
  const rotateY = useTransform(() => flipAngle.get() + springY.get());
  const shineOffset = useTransform(() => (springY.get() / 10) * 120);
  const shineTransform = useMotionTemplate`translateX(${shineOffset}%)
  ${side === 'back' ? 'rotateY(180deg)' : ''}`;

  useEffect(() => {
    turn.show(side);
  }, [side, turn]);

  useEffect(() => () => turn.dispose(), [turn]);

  useLayoutEffect(() => {
    focus.follow(side);
  }, [focus, side]);

  const context = useMemo(() => ({ side, setSide, focus }), [side, setSide, focus]);

  const content = (
    <FlipCardContext value={context}>
      <motion.div
        className="group/flipcard relative h-full w-full"
        style={{ transformStyle: 'preserve-3d', rotateX: springX, rotateY }}
        onMouseMove={(event) => {
          if (!tilts || isOverNoTiltArea(event)) {
            return;
          }

          const tilt = tiltToward(event);

          tiltX.set(tilt.rotateX);
          tiltY.set(tilt.rotateY);
        }}
        onMouseLeave={() => {
          tiltX.set(0);
          tiltY.set(0);
        }}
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
    </FlipCardContext>
  );

  return renderElement(
    'div',
    {
      ...divProps,
      className: cn('relative', swipeable && 'touch-pan-y touch-pinch-zoom', className),
      style: { perspective: '1200px', ...style },
      onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
        onPointerDown?.(event);

        if (swipeable && !event.defaultPrevented) {
          turn.swipe(event.currentTarget, event.nativeEvent, setSide);
        }
      },
      children: content,
    },
    render,
  );
}

interface FaceProps extends HTMLAttributes<HTMLDivElement> {
  render?: RenderProp;
}

function FlipCardFace({ face, render, children, ...props }: FaceProps & { face: FlipSide }) {
  const { side, focus } = useFlipCard();

  return renderElement(
    'div',
    mergeProps(props, {
      ref: focus.face[face],
      inert: side !== face,
      children: <FlipFaceContext value={face}>{children}</FlipFaceContext>,
    }),
    render,
  );
}

export function FlipCardFront({ className, ...props }: FaceProps) {
  return (
    <FlipCardFace
      face="front"
      className={cn('absolute inset-0 transform-[translateZ(1px)] backface-hidden', className)}
      {...props}
    />
  );
}

export function FlipCardBack({ className, style, ...props }: FaceProps) {
  return (
    <FlipCardFace
      face="back"
      className={cn('absolute inset-0 backface-hidden', className)}
      style={{ transform: 'rotateY(180deg) translateZ(1px)', ...style }}
      {...props}
    />
  );
}

interface FlipCardTriggerProps extends HTMLAttributes<HTMLElement> {
  render?: RenderProp;
  to?: FlipSide | 'toggle';
}

export function FlipCardTrigger({ render, to = 'toggle', ...props }: FlipCardTriggerProps) {
  const { side, setSide, focus } = useFlipCard();
  const face = useContext(FlipFaceContext);
  const turned = side === 'front' ? 'back' : 'front';

  return renderElement(
    'button',
    mergeProps(
      {
        type: render ? undefined : 'button',
        onClick: () => setSide(to === 'toggle' ? turned : to),
      },
      props,
      { ref: face ? focus.trigger[face] : undefined },
    ),
    render,
  );
}

export default FlipCard;
