'use client';

import {
  HoverCard,
  HoverCardContent as HoverCardPopup,
  HoverCardTrigger,
} from '@ui-sdk/react/hover-card';
import * as React from 'react';

import { cn } from '~/src/util';

function HoverCardContent({
  className,
  collisionPadding = 0,
  ...props
}: Omit<React.ComponentProps<typeof HoverCardPopup>, 'className'> & { className?: string }) {
  return (
    <HoverCardPopup
      collisionPadding={collisionPadding}
      className={cn(
        'bg-popover text-popover-foreground bg-panel-background text-text-primary data-open:animate-in data-ending-style:animate-out data-ending-style:fade-out-0 data-open:fade-in-0 data-ending-style:zoom-out-95 data-open:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 w-64 origin-(--transform-origin) rounded-md border p-4 text-xs shadow-md outline-hidden',
        className,
      )}
      {...props}
    />
  );
}

export { HoverCard, HoverCardContent, HoverCardTrigger };
