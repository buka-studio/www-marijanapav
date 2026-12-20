import type { ComponentProps, ElementType } from 'react';

export type Styled<Part extends ElementType> = Omit<ComponentProps<Part>, 'className'> & {
  className?: string;
};
