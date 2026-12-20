import { renderElement, type RenderProp } from '@ui-sdk/react/primitive';
import { ComponentProps } from 'react';

import { cn } from '../../util';

interface Props extends ComponentProps<'div'> {
  render?: RenderProp;
}

interface LinkBoxLinkProps extends ComponentProps<'a'> {
  render?: RenderProp;
}

function LinkBox({ render, className = '', ...props }: Props) {
  return renderElement(
    'div',
    {
      ...props,
      className: cn(
        'relative [&_*[role="button"]]:relative [&_*[role="button"]]:z-1 [&_a:not(.link-overlay)]:relative [&_a:not(.link-overlay)]:z-1 [&_button]:relative [&_button]:z-1',
        className,
      ),
    },
    render,
  );
}

export function LinkBoxLink({ render, className = '', ...props }: LinkBoxLinkProps) {
  return renderElement(
    'a',
    {
      ...props,
      className: cn(
        'link-overlay before:absolute before:inset-0 before:block before:h-full before:w-full before:cursor-[inherit]',
        className,
      ),
    },
    render,
  );
}

export default LinkBox;
