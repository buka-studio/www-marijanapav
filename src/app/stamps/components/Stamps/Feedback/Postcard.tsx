'use client';

import { SpinnerIcon } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'framer-motion';
import Image from 'next/image';
import React, { ComponentProps, useEffect, useState } from 'react';

import { cn, preloadImage } from '~/src/util';

import FeedbackForm from './FeedbackForm';
import FlipCard, { FlipCardBack, FlipCardFront, FlipCardTrigger } from './FlipCard';
import type { FlipSide } from './FlipTurn';
import { GenieDialogSubject } from './GenieDialog';

export type FeedbackStatus = 'initial' | 'sending' | 'success' | 'error';

interface Props {
  vertical: boolean;
  status: FeedbackStatus;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

function PostcardButton({ className, ...props }: ComponentProps<typeof motion.button>) {
  return (
    <motion.button
      className={cn(
        'hoverable:opacity-0 rounded-full bg-stone-300/80 px-4 py-1 font-[monospace] text-xs text-stone-600 uppercase outline-offset-2 transition-opacity duration-200 group-hover:opacity-100 hover:bg-stone-200 focus-visible:bg-stone-200 focus-visible:opacity-100 focus-visible:outline-1 focus-visible:outline-stone-500 focus-visible:outline-dashed disabled:cursor-not-allowed',
        className,
      )}
      {...props}
    />
  );
}

const submitMessageAnimationProps = {
  initial: {
    opacity: 0,
    y: 10,
  },
  animate: {
    opacity: 1,
    y: 0,
  },
  exit: {
    opacity: 0,
    y: 10,
  },
  transition: {
    duration: 0.2,
  },
};

export default function Postcard({ vertical, status, onSubmit }: Props) {
  const [side, setSide] = useState<FlipSide>('front');

  useEffect(() => {
    preloadImage('/stamps/penny_black.png');
  }, []);

  return (
    <FlipCard
      className="h-[450px] max-h-[90vh] w-[320px] max-w-[90vw] sm:h-[400px] sm:w-[550px]"
      side={side}
      onSideChange={setSide}
    >
      <FlipCardFront className="group" key="front">
        <GenieDialogSubject
          active={side === 'front'}
          className="h-full w-full rounded-[2px] border border-stone-200 bg-stone-50 p-2 shadow-sm"
        >
          <Image
            src={vertical ? '/stamps/postcard_lg_vertical.png' : '/stamps/postcard_lg.png'}
            alt="Postcard"
            className="h-full w-full rounded-[2px] object-cover"
            width={vertical ? 300 : 550}
            height={vertical ? 450 : 350}
            unoptimized
          />
        </GenieDialogSubject>

        <FlipCardTrigger
          render={
            <PostcardButton className="absolute bottom-4 left-4 sm:bottom-4 sm:left-4">
              Flip
            </PostcardButton>
          }
        />
      </FlipCardFront>
      <FlipCardBack className="group" key="back">
        <GenieDialogSubject
          active={side === 'back'}
          render={
            <FeedbackForm
              className="group/form h-full w-full border border-stone-200 bg-[url('/stamps/noise.svg')] shadow-sm"
              onSubmit={onSubmit}
              footer={
                <AnimatePresence mode="wait">
                  {status === 'error' || status === 'success' ? (
                    <motion.div
                      key={status}
                      className={cn('font-[monospace] text-xs uppercase', {
                        'text-red-500': status === 'error',
                      })}
                      role="alert"
                      aria-live="assertive"
                      {...submitMessageAnimationProps}
                    >
                      {status === 'error' ? 'Try again! :(' : 'Thank you! :)'}
                    </motion.div>
                  ) : (
                    <motion.div
                      className={cn(
                        'hidden font-[monospace] text-xs uppercase transition-opacity duration-200 sm:block',
                        {
                          'opacity-0': status !== 'initial',
                        },
                      )}
                      key="footer"
                    >
                      Buka Studio Production
                    </motion.div>
                  )}
                </AnimatePresence>
              }
            >
              <PostcardButton
                type="submit"
                className="absolute right-4 bottom-3.5 flex min-w-[60px] justify-center group-invalid/form:pointer-events-none group-invalid/form:opacity-50 sm:right-4 sm:bottom-3.5"
                disabled={status === 'sending'}
              >
                {status === 'sending' ? <SpinnerIcon className="h-4 w-4 animate-spin" /> : 'Send'}
              </PostcardButton>
            </FeedbackForm>
          }
        />
        <FlipCardTrigger
          render={
            <PostcardButton className="absolute bottom-3.5 left-4 sm:bottom-3.5 sm:left-4">
              Flip
            </PostcardButton>
          }
        />
      </FlipCardBack>
    </FlipCard>
  );
}
