import { renderElement, type RenderProp } from '@ui-sdk/react/primitive';
import { ComponentProps } from 'react';

import { cn } from '~/src/util';

type Props = {
  render?: RenderProp;
};

function TextLink({ render, className, ...rest }: Props & ComponentProps<'a'>) {
  return renderElement(
    'a',
    { ...rest, className: cn('text-text-primary hover:text-main-accent', className) },
    render,
  );
}

export default TextLink;
