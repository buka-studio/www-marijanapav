import { glsl } from '~/src/lib/glsl';

import face from './face.frag';

const faceFragment = (paper = '') => glsl(face, { paper: paper && `#define SHEET\n${paper}` });

export { faceFragment };
