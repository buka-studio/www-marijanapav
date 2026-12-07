import { VERTEX, type Pass } from './shader';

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
  angle: 35,
  soft: 0.14,
  bleed: 0.3,
  turbulence: 0.7,
  scale: 2.6,
  edge: 0.07,
  grain: 0.35,
  ease: 1.8,
};

const LUMA = [0.2126, 0.7152, 0.0722] as const;
const UNPIGMENTED = 0.14;

// a colour before its pigment has come, as the wash starts from
export function bare(colour: readonly number[]) {
  const grey = colour.reduce((sum, channel, index) => sum + channel * LUMA[index]!, 0);
  const pale = Math.round(255 * (grey + (1 - grey) * UNPIGMENTED));

  return `rgb(${pale} ${pale} ${pale})`;
}

export function eased(share: number, ease: number) {
  return 1 - (1 - Math.min(1, Math.max(0, share))) ** ease;
}

// washes still wet at once: any more and the oldest is taken as dry
export const MOST_WET = 8;

const each = (line: (index: number) => string) =>
  Array.from({ length: MOST_WET }, (_, index) => line(index)).join('\n');

// wet fronts crossing the cover, each new picture over the ones before it:
// it bleeds a little ahead of its front and settles behind
export const revealPass: Pass = {
  name: 'reveal',
  vertex: VERTEX,
  fragment: /* glsl */ `#version 300 es
precision highp float;

in vec2 vAt;

uniform sampler2D uFrom;
${each((index) => `uniform sampler2D uTo${index};`)}
uniform vec2 uGrid;
uniform float uBare;
uniform int uCount;
uniform float uProgress[${MOST_WET}];
uniform float uAngle;
uniform float uSoft;
uniform float uBleed;
uniform float uTurbulence;
uniform float uScale;
uniform float uEdge;
uniform float uGrain;

out vec4 colour;

const vec3 LUMA = vec3(${LUMA.join(', ')});
const float UNPIGMENTED = ${UNPIGMENTED};

float hashed(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float cloud(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = p - cell;
  vec2 u = f * f * (3.0 - 2.0 * f);
  float top = mix(hashed(cell), hashed(cell + vec2(1.0, 0.0)), u.x);
  float bottom = mix(hashed(cell + vec2(0.0, 1.0)), hashed(cell + vec2(1.0, 1.0)), u.x);
  return mix(top, bottom, u.y);
}

vec3 washed(vec3 from, vec3 to, float progress, float front, float fine) {
  if (progress >= 1.0) return to;
  float margin = 0.25 * uTurbulence + uSoft + uBleed + 0.05;
  float reach = mix(-margin, 1.0 + margin, progress);

  float wet = 1.0 - smoothstep(reach - uSoft, reach, front);
  float crept = 1.0 - smoothstep(reach, reach + uBleed, front + 0.06 * (fine - 0.5));
  float taken = clamp(wet + 0.4 * crept * crept * (1.0 - wet), 0.0, 1.0);

  float rim = 4.0 * wet * (1.0 - wet);
  float fresh = wet * smoothstep(reach - 0.3, reach - uSoft, front);
  vec3 shown = mix(from, to, taken);
  return shown * (1.0 - uEdge * rim * (0.7 + 0.6 * fine) - 0.25 * uGrain * fresh * fine);
}

void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 first = texelFetch(uTo0, here, 0).rgb;
  if (uCount == 1 && uProgress[0] >= 1.0) {
    colour = vec4(first, 1.0);
    return;
  }
  vec2 size = vec2(1.0, uGrid.y / uGrid.x);
  vec2 at = vAt * size;
  vec2 way = vec2(cos(radians(uAngle)), sin(radians(uAngle)));
  float along = dot(at - 0.5 * size, way) / dot(abs(way), size) + 0.5;
  float slow = cloud(at * uScale) + 0.5 * cloud(at * uScale * 2.7 + 13.0) - 0.75;
  float fine = cloud(at * uScale * 9.0 + 31.0);
  float front = along + 0.3 * uTurbulence * slow;

  vec3 bare = mix(vec3(dot(first, LUMA)), vec3(1.0), UNPIGMENTED);
  vec3 shown = uBare > 0.5 ? bare : texture(uFrom, gl_FragCoord.xy / uGrid).rgb;
  shown = washed(shown, first, uProgress[0], front, fine);
${each((index) =>
  index === 0
    ? ''
    : `  if (uCount > ${index}) shown = washed(shown, texelFetch(uTo${index}, here, 0).rgb, uProgress[${index}], front, fine);`,
)}
  colour = vec4(shown, 1.0);
}
`,
};
