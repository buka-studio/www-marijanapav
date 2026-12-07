import { glsl } from '~/src/lib/glsl';

import { pieces, reliefPass, type Material, type Pass } from './shader';
import grainedLightFragment from './shaders/grained-light.frag';
import grainedLightVertex from './shaders/grained-light.vert';
import clothRelief from './shaders/pieces/cloth-relief.frag';
import leatherRelief from './shaders/pieces/leather-relief.frag';

const light: Pass = {
  name: 'grained light',
  vertex: glsl(grainedLightVertex, pieces),
  fragment: glsl(grainedLightFragment, pieces),
};

export const leather: Material = {
  name: 'leather',
  relief: reliefPass('leather', leatherRelief),
  light,
};

export const cloth: Material = { name: 'cloth', relief: reliefPass('cloth', clothRelief), light };

export type Hide = { board: string; ink: string };

export const hides = {
  chalk: { board: '#d3d5d3', ink: '#a2a5a3' },
  black: { board: '#1c1c1f', ink: '#8f8f96' },
  cognac: { board: '#8a4b23', ink: '#d9a06a' },
  oxblood: { board: '#4a1517', ink: '#b9797b' },
  forest: { board: '#1f3a2c', ink: '#8fb39f' },
  navy: { board: '#1a2540', ink: '#8c9cc4' },
  linen: { board: '#c8bda6', ink: '#8b8068' },
} satisfies Record<string, Hide>;

export type HideName = keyof typeof hides;
