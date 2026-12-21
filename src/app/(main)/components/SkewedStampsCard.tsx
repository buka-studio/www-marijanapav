'use client';

import { ArrowRightIcon } from '@phosphor-icons/react';
import {
  motion,
  useAnimationControls,
  useMotionTemplate,
  useMotionValue,
  useMotionValueEvent,
  useSpring,
  useTransform,
} from 'framer-motion';
import { ReactLenis, useLenis } from 'lenis/react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import Stamp1 from '~/public/home/stamps/stamp_1.svg';
import Stamp2 from '~/public/home/stamps/stamp_2.svg';
import Stamp3 from '~/public/home/stamps/stamp_3.svg';
import Stamp4 from '~/public/home/stamps/stamp_4.svg';
import Stamp5 from '~/public/home/stamps/stamp_5.svg';
import GridBackground from '~/src/components/GridBackground';
import CardTitle from '~/src/components/ui/CardTitle';
import LinkBox, { LinkBoxLink } from '~/src/components/ui/LinkBox';
import useMatchMedia from '~/src/hooks/useMatchMedia';
import useResizeRef from '~/src/hooks/useResizeRef';
import { remap } from '~/src/math';
import { cn } from '~/src/util';

import Card from './Card';

const layeredWhileScrollingInSafari =
  'in-[.lenis-scrolling]:supports-[font:-apple-system-body]:will-change-transform';

interface SkewedCardProps {
  index: number;
  children: React.ReactNode;
  count: number;
  width: number;
  height: number;
  activeIndex?: number | null;
  className?: string;
  style?: React.CSSProperties;
  spacing?: number;
  containerWidth: number;
  containerHeight: number;
  onActivate?: (index: number | null) => void;
}

export function SkewedCard({
  index,
  children,
  count,
  width = 200,
  height = 200,
  activeIndex,
  className,
  style,
  containerWidth,
  containerHeight,
  onActivate,
}: SkewedCardProps) {
  const scrollProgress = useMotionValue(0);
  const animationControls = useAnimationControls();

  const isTouch = useMatchMedia('(pointer: coarse)');

  const cardOffset = index / count;
  const initialProgress = cardOffset % 1;
  const initialZIndex = Math.floor(initialProgress * count);
  const [relativeZIndex, setRelativeZIndex] = useState(initialZIndex);
  const scrolling = useRef(false);
  const [revealed, setRevealed] = useState(false);
  const scale = useMotionValue(1);
  const springScale = useSpring(scale, {
    stiffness: 100,
    damping: 10,
    mass: 0.5,
  });

  const loopedProgress = useTransform(scrollProgress, (p) => {
    const cardOffset = index / count;

    return (p + cardOffset) % 1;
  });

  useMotionValueEvent(loopedProgress, 'change', (latest) => {
    const relativeZIndex = Math.floor(latest * count);
    setRelativeZIndex(relativeZIndex);
  });

  const x = useTransform(loopedProgress, (p) => remap(p, 0, 1, containerWidth, -width - width / 2));

  const y = useTransform(loopedProgress, (p) =>
    remap(p, 0, 1, -height, containerHeight + height / 2),
  );

  const lenis = useLenis((lenis: any) => {
    if (isTouch) {
      scrollProgress.set(1 - lenis.progress);
    } else {
      scrollProgress.set(lenis.progress);
    }

    scrolling.current = true;
    if (lenis.velocity < 0.1) {
      scrolling.current = false;
    }
  });

  const transform = useMotionTemplate`translate(${x}px, ${y}px) skewY(10deg) scale(${springScale})`;

  useEffect(() => {
    if (containerHeight <= 0) {
      return;
    }

    let superseded = false;

    lenis?.scrollTo(200, {
      duration: 5,
    });

    animationControls
      .start({
        opacity: 1,
        filter: 'blur(0px)',
        transition: {
          delay: 0.05 * index,
          duration: 0.05 * index,
        },
      })
      .then(() => {
        if (!superseded) {
          setRevealed(true);
        }
      });

    return () => {
      superseded = true;
    };
  }, [containerWidth, containerHeight, index, animationControls, lenis]);

  return (
    <motion.div
      className={cn('absolute', revealed && layeredWhileScrollingInSafari, className)}
      animate={animationControls}
      style={{
        height,
        width,
        top: -height / 2,
        zIndex: relativeZIndex,
        transform,
        opacity: 0,
        filter: 'blur(2px)',
        ...style,
      }}
      onHoverStart={() => {
        onActivate?.(index);
      }}
      onHoverEnd={() => {
        onActivate?.(null);
      }}
    >
      {children}
    </motion.div>
  );
}

export function Stamps({ width, height }: { width: number; height: number }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const numCards = 10;

  const stamps = [Stamp1, Stamp2, Stamp3, Stamp4, Stamp5];

  return (
    <div className="relative h-full w-full">
      <ReactLenis
        className="max-h-[420px] w-full scrollbar-none overflow-hidden"
        options={{
          infinite: true,
          syncTouch: true,
          syncTouchLerp: 0.2,
          duration: 2,
        }}
      >
        <div className="h-[1000px] w-full" />
        <div className="absolute top-0 right-0 mx-auto flex h-full w-full flex-col items-center overflow-hidden">
          {Array.from({ length: numCards }).map((_, i) => {
            const Stamp = stamps[i % stamps.length];
            return (
              <SkewedCard
                activeIndex={activeIndex}
                index={i}
                count={numCards}
                key={i}
                width={150}
                height={200}
                containerWidth={width}
                containerHeight={height}
                onActivate={setActiveIndex}
                className="flex items-center justify-center"
              >
                <Stamp
                  className={cn(
                    '[--background:var(--theme-3)] [--foreground-muted:var(--text-primary)]',
                    'in-[.theme-dark]:[--background:var(--theme-1)] in-[.theme-dark]:[--foreground-muted:var(--theme-3)] in-[.theme-dark]:[--foreground:var(--theme-3)] in-[.theme-dark]:[--outline:var(--theme-2)]',
                    'h-auto w-[150px] drop-shadow-sm',
                  )}
                />
              </SkewedCard>
            );
          })}
        </div>
      </ReactLenis>
    </div>
  );
}

export default function SkewedStampsCard() {
  const { ref, dimensions } = useResizeRef<HTMLAnchorElement>();

  return (
    <Card id="stamps">
      <LinkBox className="flex flex-col gap-4">
        <CardTitle variant="mono">
          <LinkBoxLink
            render={
              <Link
                href="/stamps"
                className="group flex w-full items-center justify-between gap-2 rounded-md"
              />
            }
          >
            <span>Digital Stamp Collection</span>
            <ArrowRightIcon className="inline h-4 w-4" />
          </LinkBoxLink>
        </CardTitle>
        {/* a second link, so the stamps stay scrollable above the card's own link */}
        <Link
          href="/stamps"
          tabIndex={-1}
          aria-hidden
          className="relative isolate block h-full min-h-[240px] w-full overflow-auto xl:min-h-[420px]"
          ref={ref}
        >
          <GridBackground className="absolute top-0 left-0 h-full w-full rounded-none" n={300} />
          <Stamps width={dimensions.width} height={dimensions.height} />
        </Link>
        <p className="text-text-primary text-sm">
          Paying homage to my grandpa&apos;s lifelong passion for philately, by recreating his
          stamps in a digital form, exploring the blend of art, history, and typography and bringing
          it online for a new audience to enjoy.
        </p>
      </LinkBox>
    </Card>
  );
}
