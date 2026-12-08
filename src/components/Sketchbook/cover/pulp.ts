import { glsl } from '~/src/lib/glsl';

import { lookOf, type CoverDials, type CoverLook } from './look';
import { pieces, reliefPass, VERTEX, type Material } from './shader';
import pulpRelief from './shaders/pieces/pulp-relief.frag';
import pulpLight from './shaders/pulp-light.frag';

export const pulpMaterial: Material = {
  name: 'pulp',
  relief: reliefPass('pulp', pulpRelief),
  light: { name: 'pulp light', vertex: VERTEX, fragment: glsl(pulpLight, pieces) },
};

// what a theme turns: the pulp's colours
export type PulpTones = {
  colour: string;
  speckColour: string;
  fleckColour: string;
  // what its pale hairs are lightened towards
  paleStrandColour: string;
  inkColour: string;
};

export const pulpTones: PulpTones = {
  colour: '#d8cfc5',
  speckColour: '#3b2c22',
  fleckColour: '#a8763f',
  paleStrandColour: '#ffffff',
  inkColour: '#8a8076',
};

export const pulp = {
  ...pulpTones,
  grainScale: 1.45,
  grainDepth: 0.55,
  direction: 0.3,
  felt: 0.35,
  formation: 0.4,
  mottling: 0,
  sheen: 0.3,
  contrast: 1.2,
  seed: 386,
  specks: 0.35,
  dust: 0.5,
  speckSize: 0.8,
  shards: 0.45,
  buried: 0.35,
  speckTone: 0.5,
  halo: 0.3,
  speckShadow: 0.4,
  speckRelief: 0.12,
  colour2Share: 0.18,
  fibres: 0.09,
  strands: 0.35,
  strandCurl: 0.6,
  paleStrands: 0.6,
  faintStrands: 0.3,
  strandRelief: 0.1,
  units: 530,
  deboss: 0.17,
  bevel: 1.53,
  pressed: 0.02,
  ink: 0.1,
  glint: 1.5,
  lightAngle: 125,
  lightHeight: 38,
  follow: 0,
} satisfies CoverDials;

export function pulpLook(tones: PulpTones = pulpTones): CoverLook {
  return lookOf(pulpMaterial, { ...pulp, ...tones });
}
