'use client';

import {
  TooltipContent as TooltipPopup,
  Tooltip as TooltipRoot,
  TooltipTrigger,
} from '@ui-sdk/react/tooltip';
import * as React from 'react';

import { cn } from '~/src/util';

function Tooltip({ delay = 0, ...props }: React.ComponentProps<typeof TooltipRoot>) {
  return <TooltipRoot delay={delay} {...props} />;
}

function TooltipContent({
  className,
  sideOffset = 0,
  collisionPadding = 0,
  ...props
}: Omit<React.ComponentProps<typeof TooltipPopup>, 'className'> & { className?: string }) {
  return (
    <TooltipPopup
      sideOffset={sideOffset}
      collisionPadding={collisionPadding}
      className={cn(
        'border-panel-border bg-panel-background text-text-primary w-fit max-w-[min(20rem,calc(100vw-2rem))] origin-(--transform-origin) overflow-hidden rounded-md border px-4 py-2.5 text-sm leading-snug text-balance shadow-sm',
        'animate-in fade-in-0 zoom-in-95 data-ending-style:animate-out data-ending-style:fade-out-0 data-ending-style:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2',
        className,
      )}
      {...props}
    />
  );
}

export { Tooltip, TooltipContent, TooltipTrigger };
