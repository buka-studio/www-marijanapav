import { glsl } from '~/src/lib/glsl';

import passVertex from '../pass.vert';
import overlay from './shaders/overlay.frag';
import heights from './shaders/pieces/heights.frag';
import sheetOver from './shaders/pieces/sheet-over.frag';
import surface from './shaders/pieces/surface.frag';
import pulp from './shaders/pulp.frag';
import relief from './shaders/relief.frag';

const pieces = { heights, surface };

export const PAPER_VERTEX = passVertex;
export const PULP_FRAGMENT = glsl(pulp, pieces);
export const RELIEF_FRAGMENT = glsl(relief, pieces);
export const OVERLAY_FRAGMENT = glsl(overlay, pieces);
// what the book's page shader takes in: vec3 paperOver(vec3 page, vec2 at)
export const SHEET_OVER = sheetOver;
