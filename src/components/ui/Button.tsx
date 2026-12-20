'use client';

import { renderElement, type RenderProp } from '@ui-sdk/react/primitive';
import { ComponentProps, ReactNode } from 'react';

import { cn } from '~/src/util';

type Props = {
  render?: RenderProp;
  className?: string;
  buttonClassName?: string;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
  children?: ReactNode;
  size?: 'sm' | 'default';
  variant?: 'primary' | 'secondary' | 'text';
};

function Button({
  render,
  iconLeft,
  iconRight,
  children,
  className = '',
  buttonClassName = '',
  size = 'default',
  variant = 'primary',
  ...rest
}: Props & ComponentProps<'button'>) {
  return (
    <div className={cn('overflow-hidden rounded-full', className)}>
      {renderElement(
        'button',
        {
          ...rest,
          className: cn(
            'ui-button group relative flex cursor-pointer items-center gap-3 rounded-full outline-offset-2 transition-all duration-200 [clip-path:border-box]',
            {
              'px-4 py-1.5 text-sm leading-6': size === 'default',
              'px-3 py-1 text-xs': size === 'sm',
              'px-1 py-1': !children,
              'bg-theme-3 text-text-primary': variant === 'primary',
              'bg-text-primary text-text-contrast': variant === 'secondary',
              'text-text-primary': variant === 'text',
            },
            buttonClassName,
          ),
          children: (
            <>
              {iconLeft}
              {children}
              {iconRight}
              <div className="pointer-events-none absolute top-0 right-0 h-full w-full -translate-x-full bg-neutral-500 transition-all duration-300 group-hover:translate-x-0 group-focus-visible:translate-x-0 in-[.theme-dark]:mix-blend-color-dodge in-[.theme-light]:mix-blend-color-burn" />
            </>
          ),
        },
        render,
      )}
    </div>
  );
}

export default Button;
