'use client';

import { useReducedMotion } from 'framer-motion';
import React, { useCallback, useEffect, useState } from 'react';

import { DialogDescription, DialogTitle } from '~/src/components/ui/Dialog';
import useMatchMedia from '~/src/hooks/useMatchMedia';
import { useFeedbackMutation } from '~/src/lib/query/api';
import { preloadImage } from '~/src/util';

import { useStampStore } from '../../../store';
import { useIsMobile } from '../util';
import {
  GenieDialog,
  GenieDialogContent,
  GenieDialogOverlay,
  GenieDialogPortal,
  GenieDialogStage,
  GenieDialogTrigger,
} from './GenieDialog';
import Postcard from './Postcard';

interface Props {
  containerRef: React.RefObject<HTMLDivElement | null>;
  trigger: React.ReactElement;
}

const thanksMs = 2000;

export default function FeedbackDialog({ containerRef, trigger }: Props) {
  const isMobile = useIsMobile();
  const isMobileSmall = useMatchMedia('(max-width: 639px)', false);
  const prefersReduced = useReducedMotion();

  const [isOpen, setIsOpen] = useState(false);
  const [isPresent, setIsPresent] = useState(false);

  const {
    mutateAsync: submitFeedback,
    isPending: isSubmitting,
    isError: submitError,
    isSuccess: submitSuccess,
    reset: resetSubmit,
  } = useFeedbackMutation();
  const feedbackStatus = isSubmitting
    ? 'sending'
    : submitSuccess
      ? 'success'
      : submitError
        ? 'error'
        : 'initial';

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (open) {
        resetSubmit();
        setIsPresent(true);
      }

      setIsOpen(open);
    },
    [resetSubmit],
  );

  const handleOpenChangeComplete = useCallback((open: boolean) => {
    setIsPresent(open);
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();

      const formData = new FormData(e.target as HTMLFormElement);

      try {
        await submitFeedback(formData);

        setTimeout(() => {
          setIsOpen(false);
        }, thanksMs);
      } catch (e) {
        console.error(e);
      }
    },
    [submitFeedback],
  );

  useEffect(() => {
    if (prefersReduced) {
      return;
    }

    preloadImage(isMobileSmall ? '/stamps/postcard_lg_vertical.png' : '/stamps/postcard_lg.png');
  }, [prefersReduced, isMobileSmall]);

  useEffect(() => {
    useStampStore.getState().setOverlayOpen(isPresent);
    return () => {
      useStampStore.getState().setOverlayOpen(false);
    };
  }, [isPresent]);

  return (
    <GenieDialog
      open={isOpen}
      onOpenChange={handleOpenChange}
      onOpenChangeComplete={handleOpenChangeComplete}
      side={isMobile ? 'top' : 'bottom'}
    >
      <GenieDialogTrigger render={trigger} />

      <GenieDialogPortal container={containerRef.current}>
        <GenieDialogOverlay className="animate-in fade-in-0 data-ending-style:animate-out data-ending-style:fade-out-0 absolute inset-0 z-60 bg-white/20 backdrop-blur-sm">
          <GenieDialogStage className="z-70" />
        </GenieDialogOverlay>

        <GenieDialogContent className="absolute top-1/2 left-1/2 z-80 -translate-x-1/2 -translate-y-1/2">
          <Postcard vertical={isMobileSmall} status={feedbackStatus} onSubmit={handleSubmit} />
          <DialogTitle className="sr-only">Stamps Feedback</DialogTitle>
          <DialogDescription className="sr-only">Submit your feedback here</DialogDescription>
        </GenieDialogContent>
      </GenieDialogPortal>
    </GenieDialog>
  );
}
