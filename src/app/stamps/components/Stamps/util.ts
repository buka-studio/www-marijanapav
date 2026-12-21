import { MotionProps } from 'framer-motion';

import useMatchMedia from '~/src/hooks/useMatchMedia';

export const stampFadeInProps: MotionProps = {
  initial: 'initial',
  animate: 'animate',
  exit: 'exit',
  variants: {
    initial: ({ i = 0, scale = 1 } = {}) => ({
      opacity: 0,
      transform: `translateY(8px) scale(${scale * 0.97})`,
      transition: { delay: i * 0.04, duration: 0.2, ease: [0.22, 1, 0.36, 1] },
    }),
    animate: ({ i = 0, scale = 1 } = {}) => ({
      opacity: 1,
      transform: `translateY(0px) scale(${scale})`,
      transition: { delay: i * 0.04, duration: 0.2, ease: [0.22, 1, 0.36, 1] },
    }),
    exit: ({ i = 0, scale = 1 } = {}) => ({
      opacity: 0,
      transform: `translateY(-8px) scale(${scale * 0.97})`,
      transition: { delay: i * 0.04, duration: 0.16, ease: [0.22, 1, 0.36, 1] },
    }),
  },
};

export function getDatasetValue(element: { dataset: DOMStringMap } | null, attribute: string) {
  return element?.dataset[attribute] || null;
}

export function getStampId(element: { dataset: DOMStringMap } | null) {
  return getDatasetValue(element, 'id');
}

export function getStampIdFromEvent(event: { target: EventTarget | null }) {
  const el = (event.target as HTMLElement | null)?.closest?.('[data-id]') as HTMLElement | null;
  return getStampId(el);
}

export function useIsMobile(defaultState?: boolean) {
  const isMobile = useMatchMedia('(max-width: 1023px)', defaultState);

  return isMobile;
}
