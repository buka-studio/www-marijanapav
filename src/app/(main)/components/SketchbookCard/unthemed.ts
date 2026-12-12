import type { CSSProperties } from 'react';

import { unpainted } from '~/src/components/Sketchbook';
import { plainPulp } from '~/src/hooks/useThemedPulp';

const light = unpainted(plainPulp.light);
const dark = unpainted(plainPulp.dark);

// a book's covers until the theme is read: the stylesheet picks between them
export const unthemed = {
  '--board-light': light.board,
  '--unwashed-light': light.unwashed,
  '--ink-light': light.ink,
  '--unwashed-ink-light': light.unwashedInk,
  '--board-dark': dark.board,
  '--unwashed-dark': dark.unwashed,
  '--ink-dark': dark.ink,
  '--unwashed-ink-dark': dark.unwashedInk,
} as CSSProperties;
