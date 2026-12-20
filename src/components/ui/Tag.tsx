import { renderElement, type RenderProp } from '@ui-sdk/react/primitive';
import { ComponentProps } from 'react';

import { cn } from '~/src/util';

type Props = {
  render?: RenderProp;
  variant?: 'filled' | 'dashed';
};

function Tag({ render, className, variant = 'filled', ...rest }: Props & ComponentProps<'div'>) {
  return renderElement(
    'div',
    {
      ...rest,
      className: cn(
        'ui-tag text-text-primary flex items-center justify-center rounded-lg px-2 py-1 whitespace-nowrap',
        variant === 'filled' && 'bg-theme-3',
        variant === 'dashed' && 'border-text-muted border border-dashed',
        className,
      ),
    },
    render,
  );
}

export default Tag;
