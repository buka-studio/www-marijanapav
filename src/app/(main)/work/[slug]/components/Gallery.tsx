'use client';

import { Dialog, DialogBackdrop, DialogContent } from '@ui-sdk/react/dialog';
import { mergeProps, renderElement, type RenderProp } from '@ui-sdk/react/primitive';
import { StaticImageData } from 'next/image';
import React, { ComponentProps, useCallback, useContext, useState } from 'react';

import { cn } from '~/src/util';

import './Gallery.css';

const GalleryContext = React.createContext((index: number) => {});

export function GalleryTrigger({
  at,
  render,
  className,
  ...props
}: ComponentProps<'button'> & { at: number; render?: RenderProp }) {
  const open = useContext(GalleryContext);

  return renderElement(
    'button',
    mergeProps({ onClick: () => open(at) }, props, {
      className: cn('hover:brightness-75', className),
    }),
    render,
  );
}

export default function GalleryContextProvider({
  sources = [],
  children,
}: {
  sources: string[] | StaticImageData[];
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);

  const toggle = useCallback((index: number) => {
    setOpen((o) => !o);
    setIndex(index);
  }, []);

  return (
    <GalleryContext value={toggle}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogBackdrop className="gallery-overlay in[.theme-dark]:bg-opacity-80 in-[.theme-light]:bg-opacity-80 fixed inset-0 bg-neutral-900 backdrop-blur in-[.theme-dark]:bg-neutral-950 in-[.theme-light]:bg-white" />
        <DialogContent className="gallery-content pointer-events-none fixed top-1/2 left-1/2 m-0 h-[calc(calc(var(--vh,1vh)*90)-85px)] w-[90vw] max-w-(--breakpoint-2xl) -translate-x-1/2 -translate-y-1/2 focus-visible:outline-none">
          {/* <Slider sources={sources} index={index} setIndex={setIndex} /> */}
        </DialogContent>
      </Dialog>
    </GalleryContext>
  );
}
