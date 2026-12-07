import { glsl } from '~/src/lib/glsl';

import passVertex from '../pass.vert';
import board from './shaders/pieces/board.frag';
import colour from './shaders/pieces/colour.frag';
import layers from './shaders/pieces/layers.frag';
import noise from './shaders/pieces/noise.frag';
import packed from './shaders/pieces/packed.frag';
import shine from './shaders/pieces/shine.frag';
import unpacked from './shaders/pieces/unpacked.frag';
import reliefFragment from './shaders/relief.frag';

export type Pass = { name: string; vertex: string; fragment: string };

// what a cover is made of: how its surface rises, and how the light falls on that
export type Material = { name: string; relief: Pass; light: Pass };

export const VERTEX = passVertex;

export const pieces = { board, colour, layers, noise, packed, shine, unpacked };

export const reliefPass = (name: string, relief: string): Pass => ({
  name: `${name} relief`,
  vertex: VERTEX,
  fragment: glsl(reliefFragment, { ...pieces, relief }),
});
