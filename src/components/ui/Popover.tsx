'use client';

import { Popover, PopoverContent as PopoverPopup, PopoverTrigger } from '@ui-sdk/react/popover';
import * as React from 'react';

import { cn } from '~/src/util';

function PopoverContent({
  className,
  collisionPadding = 0,
  ...props
}: Omit<React.ComponentProps<typeof PopoverPopup>, 'className'> & { className?: string }) {
  return (
    <PopoverPopup
      collisionPadding={collisionPadding}
      className={cn(
        'bg-popover text-popover-foreground bg-panel-background data-open:animate-in data-ending-style:animate-out data-ending-style:fade-out-0 data-open:fade-in-0 data-ending-style:zoom-out-95 data-open:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 w-72 origin-(--transform-origin) rounded-md border p-4 shadow-md outline-hidden',
        className,
      )}
      {...props}
    />
  );
}

export { Popover, PopoverContent, PopoverTrigger };
