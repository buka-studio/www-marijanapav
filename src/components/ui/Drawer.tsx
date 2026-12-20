'use client';

import {
  createDrawerController,
  DrawerBackdrop,
  DrawerClose,
  DrawerTitle as DrawerHeading,
  Drawer as DrawerRoot,
  DrawerContent as DrawerSheet,
  DrawerDescription as DrawerText,
  DrawerTrigger,
} from '@ui-sdk/react/drawer';
import { mergeProps } from '@ui-sdk/react/primitive';
import * as React from 'react';

import { cn } from '~/src/util';

type Styled<Part extends React.ElementType> = Omit<React.ComponentProps<Part>, 'className'> & {
  className?: string;
};

type DrawerController = ReturnType<typeof createDrawerController>;

const PHYSICS = { response: 0.3, minFlingVelocity: 0.4, rubberBand: 0 };
const CLOSES_BELOW_PROGRESS = 0.75;

const DrawerControllerContext = React.createContext<DrawerController | null>(null);

function Drawer({
  driver = 'pointer',
  physics = PHYSICS,
  controller,
  ...props
}: React.ComponentProps<typeof DrawerRoot>) {
  const [ownController] = React.useState(createDrawerController);
  const activeController = controller ?? ownController;

  return (
    <DrawerControllerContext value={activeController}>
      <DrawerRoot driver={driver} physics={physics} controller={activeController} {...props} />
    </DrawerControllerContext>
  );
}

function useCloseWhenReleasedFarEnough() {
  const controller = React.use(DrawerControllerContext);

  return React.useCallback(
    (sheet: HTMLDivElement | null) => {
      if (!sheet || !controller) {
        return;
      }

      const releases = new MutationObserver(() => {
        if (sheet.hasAttribute('data-dragging')) {
          return;
        }

        const progress = Number(getComputedStyle(sheet).getPropertyValue('--drawer-progress'));
        if (progress < CLOSES_BELOW_PROGRESS) {
          controller.close({ reason: 'swipe' });
        }
      });
      releases.observe(sheet, { attributes: true, attributeFilter: ['data-dragging'] });

      return () => releases.disconnect();
    },
    [controller],
  );
}

function DrawerOverlay({ className, ...props }: Styled<typeof DrawerBackdrop>) {
  return (
    <DrawerBackdrop
      className={cn('fixed inset-0 bg-black/50 backdrop-blur-lg', className)}
      {...props}
    />
  );
}

function DrawerContent({
  className,
  children,
  handle = true,
  overlay = true,
  overlayClassName = '',
  initialFocus = 'none',
  ...props
}: Omit<Styled<typeof DrawerSheet>, 'children'> & {
  children?: React.ReactNode;
  handle?: boolean;
  overlay?: boolean;
  overlayClassName?: string;
}) {
  const closeWhenReleasedFarEnough = useCloseWhenReleasedFarEnough();

  return (
    <>
      {overlay && <DrawerOverlay className={overlayClassName} />}
      <DrawerSheet
        initialFocus={initialFocus}
        className={cn(
          'group/drawer-content bg-background flex h-auto touch-none flex-col',
          'data-[side=top]:max-h-[80vh] data-[side=top]:w-full data-[side=top]:rounded-b-lg data-[side=top]:border-b',
          'data-[side=bottom]:max-h-[80vh] data-[side=bottom]:w-full data-[side=bottom]:rounded-t-lg data-[side=bottom]:border-t',
          'data-[side=right]:h-full data-[side=right]:w-3/4 data-[side=right]:border-l data-[side=right]:sm:max-w-sm',
          'data-[side=left]:h-full data-[side=left]:w-3/4 data-[side=left]:border-r data-[side=left]:sm:max-w-sm',
          className,
        )}
        {...mergeProps(props, { ref: closeWhenReleasedFarEnough })}
      >
        {handle && (
          <div className="bg-muted mx-auto mt-4 hidden h-2 w-[100px] shrink-0 rounded-full group-data-[side=bottom]/drawer-content:block" />
        )}
        {children}
      </DrawerSheet>
    </>
  );
}

function DrawerHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="drawer-header"
      className={cn(
        'flex flex-col gap-0.5 p-4 group-data-[side=bottom]/drawer-content:text-center group-data-[side=top]/drawer-content:text-center md:gap-1.5 md:text-left',
        className,
      )}
      {...props}
    />
  );
}

function DrawerFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="drawer-footer"
      className={cn('mt-auto flex flex-col gap-2 p-4', className)}
      {...props}
    />
  );
}

function DrawerTitle({ className, ...props }: Styled<typeof DrawerHeading>) {
  return <DrawerHeading className={cn('text-foreground font-semibold', className)} {...props} />;
}

function DrawerDescription({ className, ...props }: Styled<typeof DrawerText>) {
  return <DrawerText className={cn('text-muted-foreground text-sm', className)} {...props} />;
}

export {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  DrawerTitle,
  DrawerTrigger,
};
