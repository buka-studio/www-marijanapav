import { VERTEX, type Pass } from './shader';
import revealFragment from './shaders/reveal.frag';

export type Reveal = {
  duration: number;
  angle: number;
  soft: number;
  bleed: number;
  turbulence: number;
  scale: number;
  edge: number;
  grain: number;
  ease: number;
};

export const revealDefaults: Reveal = {
  duration: 1400,
  angle: -35,
  soft: 0.14,
  bleed: 0.3,
  turbulence: 0.7,
  scale: 2.6,
  edge: 0.07,
  grain: 0.35,
  ease: 1.8,
};

// each as reveal.frag has it
const LUMA = [0.2126, 0.7152, 0.0722] as const;
export const UNPIGMENTED = 0.14;

// a colour before its pigment has come, as the wash starts from
export function bare(colour: readonly number[]) {
  const grey = colour.reduce((sum, channel, index) => sum + channel * LUMA[index]!, 0);
  const pale = Math.round(255 * (grey + (1 - grey) * UNPIGMENTED));

  return `rgb(${pale} ${pale} ${pale})`;
}

export function eased(share: number, ease: number) {
  return 1 - (1 - Math.min(1, Math.max(0, share))) ** ease;
}

// the share of a wash gone by before its bleed shows on the sheet, as reveal.frag lays it out
export function unseen({ turbulence, soft, bleed, ease }: Reveal) {
  const margin = 0.25 * turbulence + soft + bleed + 0.05;
  const progress = (margin - bleed / 2) / (1 + 2 * margin);

  return 1 - (1 - progress) ** (1 / ease);
}

// washes still wet at once: any more and the oldest is taken as dry. reveal.frag takes as many
export const MOST_WET = 8;

// wet fronts crossing the cover, each new picture over the ones before it:
// it bleeds a little ahead of its front and settles behind
export const revealPass: Pass = { name: 'reveal', vertex: VERTEX, fragment: revealFragment };
