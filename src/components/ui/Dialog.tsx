'use client';

import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogTitle as DialogHeading,
  DialogContent as DialogPopup,
  DialogDescription as DialogText,
  DialogTrigger,
} from '@ui-sdk/react/dialog';
import * as React from 'react';

import { cn } from '../../util';

type Styled<Part extends React.ElementType> = Omit<React.ComponentProps<Part>, 'className'> & {
  className?: string;
};

function DialogOverlay({ className, ...props }: Styled<typeof DialogBackdrop>) {
  return (
    <DialogBackdrop
      className={cn(
        'data-open:animate-in data-ending-style:animate-out data-ending-style:fade-out-0 data-open:fade-in-0 fixed inset-0 backdrop-blur in-[.theme-dark]:bg-neutral-950/80 in-[.theme-light]:bg-white/80',
        className,
      )}
      {...props}
    />
  );
}

function DialogContent({ className, ...props }: Styled<typeof DialogPopup>) {
  return (
    <>
      <DialogOverlay />
      <DialogPopup
        className={cn(
          'border-theme-3 bg-main-background data-open:animate-in data-ending-style:animate-out data-ending-style:fade-out-0 data-open:fade-in-0 data-ending-style:zoom-out-95 data-open:zoom-in-95 fixed top-[50%] left-[50%] m-0 grid w-full max-w-(--breakpoint-lg) translate-x-[-50%] translate-y-[-50%] gap-4 rounded-lg border p-3 shadow-lg duration-200',
          className,
        )}
        {...props}
      />
    </>
  );
}

function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex flex-col space-y-1.5 text-center sm:text-left', className)}
      {...props}
    />
  );
}

function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2', className)}
      {...props}
    />
  );
}

function DialogTitle({ className, ...props }: Styled<typeof DialogHeading>) {
  return (
    <DialogHeading
      className={cn('text-lg leading-none font-semibold tracking-tight', className)}
      {...props}
    />
  );
}

function DialogDescription({ className, ...props }: Styled<typeof DialogText>) {
  return <DialogText className={cn('text-muted-foreground text-sm', className)} {...props} />;
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
  DialogTrigger,
};
