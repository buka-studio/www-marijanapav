import { CLOTH_RELIEF } from './cloth-relief';
import { LEATHER_RELIEF } from './leather-relief';
import type { Material } from './look';
import { PULP_RELIEF } from './pulp-relief';

export type Pass = { name: string; vertex: string; fragment: string };

const NOISE = /* glsl */ `
uint mixed(uint v) {
  v ^= v >> 16;
  v *= 0x7feb352du;
  v ^= v >> 15;
  v *= 0x846ca68bu;
  v ^= v >> 16;
  return v;
}

uint seeded(ivec2 cell) {
  return mixed(uint(cell.x) * 0x9e3779b9u + uint(cell.y) * 0x85ebca6bu);
}

vec2 rand2(ivec2 cell) {
  uint h = seeded(cell);
  return vec2(h & 0xffffu, h >> 16) / 65535.0;
}

vec2 drift(vec2 p) {
  ivec2 cell = ivec2(floor(p));
  vec2 f = p - vec2(cell);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 top = mix(rand2(cell), rand2(cell + ivec2(1, 0)), u.x);
  vec2 bottom = mix(rand2(cell + ivec2(0, 1)), rand2(cell + ivec2(1, 1)), u.x);
  return mix(top, bottom, u.y) * 2.0 - 1.0;
}
`;

const COLOUR = /* glsl */ `
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

vec3 encoded(vec3 linear) {
  vec3 low = linear * 12.92;
  vec3 high = 1.055 * pow(max(linear, 0.0), vec3(1.0 / 2.4)) - 0.055;
  return mix(low, high, step(0.0031308, linear));
}

vec3 decoded(vec3 srgb) {
  vec3 low = srgb / 12.92;
  vec3 high = pow((srgb + 0.055) / 1.055, vec3(2.4));
  return mix(low, high, step(0.04045, srgb));
}
`;

const BOARD = /* glsl */ `
uniform sampler2D uStamp;
uniform vec2 uGrid;
uniform float uTall;
uniform float uDeboss;
uniform float uBevel;
uniform float uInk;

const float STEEPEST = 8.0;
const float SUNK_FROM = 0.12;
const float SUNK_TO = 0.7;

float pressed(vec2 uv, float lod) {
  return textureLod(uStamp, uv, lod).a;
}

float bevelled() {
  return uBevel * max(1.25, 0.0018 * uGrid.x);
}
`;

const PACKED = /* glsl */ `
vec2 halved(float value) {
  float whole = floor(clamp(value / STEEPEST * 0.5 + 0.5, 0.0, 1.0) * 65535.0 + 0.5);
  float high = floor(whole / 256.0);
  return vec2(high, whole - high * 256.0) / 255.0;
}

float either(float value) {
  return (clamp(value, -1.0, 1.0) * 127.0 + 128.0) / 255.0;
}
`;

const UNPACKED = /* glsl */ `
float whole(vec2 halves) {
  float joined = dot(floor(halves * 255.0 + 0.5), vec2(256.0, 1.0));
  return (joined / 65535.0 * 2.0 - 1.0) * STEEPEST;
}

float either(float byte) {
  return (byte * 255.0 - 128.0) / 127.0;
}

// x: how deep in the letter, y: how much of it the wall shades, z: ink
vec3 dentAt(vec2 uv, float near, vec2 toLight) {
  if (near <= 0.0) return vec3(0.0);
  float bevel = bevelled();
  float lod = log2(max(bevel * 0.5, 1.0));
  vec2 reach = normalize(toLight + 1e-5) * bevel / uGrid;
  float lee = 0.5 * (pressed(uv + 1.3 * reach, lod) + pressed(uv + 2.6 * reach, lod + 0.7));
  return vec3(smoothstep(SUNK_FROM, SUNK_TO, near), max(near - lee, 0.0), uInk * pressed(uv, 0.0));
}
`;

const RELIEFS: Record<Material, string> = {
  leather: NOISE + LEATHER_RELIEF,
  cloth: NOISE + CLOTH_RELIEF,
  pulp: PULP_RELIEF,
};

export const VERTEX = /* glsl */ `#version 300 es
precision highp float;

out vec2 vAt;

void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0;
  vAt = vec2(corner.x, 1.0 - corner.y);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}
`;

export function reliefPass(material: Material): Pass {
  const fragment = /* glsl */ `#version 300 es
precision highp float;
precision highp int;

in vec2 vAt;

layout(location = 0) out vec4 leaned;
layout(location = 1) out vec4 marked;
layout(location = 2) out vec4 toned;

uniform float uEdge;
uniform float uTurn;

struct Relief {
  vec2 slope;
  vec4 marks;
  vec2 tones;
};
${COLOUR}${BOARD}${PACKED}${RELIEFS[material]}
const float WALL = 1.0;
const float PILLOW = 0.05;
const float SPREAD = 4.0;
const float EDGE_WIDTH = 0.012;
const vec2 RING[8] = vec2[8](
  vec2(1.0, 0.0),
  vec2(0.7071, 0.7071),
  vec2(0.0, 1.0),
  vec2(-0.7071, 0.7071),
  vec2(-1.0, 0.0),
  vec2(-0.7071, -0.7071),
  vec2(0.0, -1.0),
  vec2(0.7071, -0.7071)
);

// x: how far inside the outline the page rounds, yz: the way out of it
vec3 edgeAt(vec2 at) {
  vec2 past = vec2(at.x - (1.0 - uTurn), abs(at.y - 0.5 * uTall) - (0.5 * uTall - uTurn));
  float inside;
  vec2 toward;
  if (past.x > 0.0 && past.y > 0.0) {
    float away = length(past);
    inside = uTurn - away;
    toward = past / away;
  } else if (past.x > past.y) {
    inside = uTurn - past.x;
    toward = vec2(1.0, 0.0);
  } else {
    inside = uTurn - past.y;
    toward = vec2(0.0, 1.0);
  }
  toward.y *= sign(at.y - 0.5 * uTall);
  return vec3(inside, toward);
}

void main() {
  vec2 at = vec2(vAt.x, vAt.y * uTall);
  vec2 px = 1.0 / uGrid;
  float bevel = bevelled();
  float lod = log2(max(bevel * 0.5, 1.0));
  float near = 0.0;
  float far = 0.0;
  float sunk = 0.0;
  vec2 wall = vec2(0.0);
  vec2 dent = vec2(0.0);
  if (uDeboss + uInk > 0.0 && pressed(vAt, lod + 4.5) > 0.0) {
    near = 2.0 * pressed(vAt, lod);
    for (int k = 0; k < 8; k++) {
      float inner = pressed(vAt + RING[k] * bevel * px, lod);
      near += inner;
      wall += RING[k] * inner;
    }
    for (int k = 0; k < 8; k += 2) {
      float outer = pressed(vAt + RING[k] * bevel * SPREAD * px, lod + 2.0);
      far += 0.25 * outer;
      dent += 2.0 * RING[k] * outer;
    }
    near *= 0.1;
    sunk = smoothstep(SUNK_FROM, SUNK_TO, near);
    wall *= 6.0 * sunk * (1.0 - sunk) / 0.58;
  }

  Relief relief = reliefAt(at, sunk * min(uDeboss * 2.0, 1.0));
  vec2 slope = relief.slope - uDeboss * (WALL * 0.25 * wall + PILLOW * dent);
  vec3 edge = edgeAt(at);
  float roll = 1.0 - clamp(edge.x / EDGE_WIDTH, 0.0, 1.0);
  slope += uEdge * roll * roll * edge.yz;

  leaned = vec4(halved(slope.x), halved(slope.y));
  marked = relief.marks;
  toned = vec4(either(relief.tones.x), either(relief.tones.y), near, far);
}
`;
  return { name: `${material} relief`, vertex: VERTEX, fragment };
}

const SHINE = /* glsl */ `
uniform float uAmbient;

const float PI = 3.141592653589793;
const float F0 = 0.045;
const float SKY = 0.16;

float ggx(float nh, float a) {
  float a2 = a * a;
  float d = nh * nh * (a2 - 1.0) + 1.0;
  return a2 / (PI * d * d);
}

float seen(float nl, float nv, float a) {
  float a2 = a * a;
  float v = nl * sqrt(nv * nv * (1.0 - a2) + a2);
  float l = nv * sqrt(nl * nl * (1.0 - a2) + a2);
  return 0.5 / max(v + l, 1e-4);
}

float gleam(vec3 n, vec3 l, vec3 v, float rough) {
  vec3 h = normalize(l + v);
  float nl = max(dot(n, l), 0.0);
  float nv = max(dot(n, v), 1e-3);
  float nh = max(dot(n, h), 0.0);
  float vh = max(dot(v, h), 0.0);
  float fresnel = F0 + (1.0 - F0) * pow(1.0 - vh, 5.0);
  float wide = min(rough * 1.3, 0.95);
  float tight = rough * 0.7;
  wide *= wide;
  tight *= tight;
  float lobes = ggx(nh, wide) * seen(nl, nv, wide) + 0.3 * ggx(nh, tight) * seen(nl, nv, tight);
  return lobes * fresnel * nl;
}

float keyed(vec3 l, float pale) {
  return (1.0 - uAmbient - 0.2 * pale) / max(l.z, 0.2);
}
`;

const GRAINED_VERTEX = /* glsl */ `#version 300 es
precision highp float;

uniform vec3 uBoard;
uniform vec3 uInkColour;
uniform vec3 uLight;
uniform float uRoughness;
uniform float uSheen;

out vec2 vAt;
flat out vec3 vBoard;
flat out vec3 vInk;
flat out float vResting;
flat out float vSheen;
${COLOUR}${SHINE}
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0;
  vAt = vec2(corner.x, 1.0 - corner.y);
  vBoard = decoded(uBoard);
  vInk = decoded(uInkColour);
  vec3 straight = vec3(0.0, 0.0, 1.0);
  float pale = dot(vBoard, LUMA);
  float level = PI * keyed(uLight, pale);
  float resting = level * gleam(straight, uLight, straight, clamp(uRoughness, 0.16, 1.0)) + SKY * F0;
  vSheen = min(uSheen, (0.9 * pale + 0.003) / resting);
  vResting = resting * vSheen;
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}
`;

const LAYERS = /* glsl */ `
uniform sampler2D uLeaned;
uniform sampler2D uMarked;
uniform sampler2D uToned;
uniform vec3 uLight;
uniform float uPressed;

out vec4 colour;
`;

const GRAINED_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
precision highp int;

in vec2 vAt;
flat in vec3 vBoard;
flat in vec3 vInk;
flat in float vResting;
flat in float vSheen;

uniform float uGlow;
${LAYERS}${COLOUR}${BOARD}${UNPACKED}${SHINE}
const float EYE = 2.6;
const float TINTED = 0.45;

float facing(float nv, float rough) {
  float a2 = rough * rough;
  float d = a2 / (nv * nv * (a2 - 1.0) + 1.0);
  return d * d;
}

void main() {
  vec2 at = vec2(vAt.x, vAt.y * uTall);
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec4 leaned = texelFetch(uLeaned, here, 0);
  vec4 marked = texelFetch(uMarked, here, 0);
  vec4 toned = texelFetch(uToned, here, 0);
  vec2 slope = vec2(whole(leaned.xy), whole(leaned.zw));
  float crease = marked.x;
  float pit = marked.y;
  float groove = marked.z;
  float rough = marked.w;
  float mottle = 0.5 * either(toned.x);
  float tint = 0.5 * either(toned.y);
  float far = toned.w;

  vec3 dent = dentAt(vAt, toned.z, uLight.xy);
  float sunk = dent.x;
  float flat_ = sunk * min(uDeboss * 2.0, 1.0);

  vec3 n = normalize(vec3(-slope, 1.0));
  vec3 l = uLight;
  vec3 v = normalize(vec3((vec2(0.5, 0.5 * uTall) - at) * uGlow, EYE));

  float pale = dot(vBoard, LUMA);
  vec3 dye = vBoard * (1.0 + mottle);
  dye = mix(vec3(dot(dye, LUMA)), dye, 1.0 + tint);
  dye *= 1.0 - (0.2 * crease + 0.25 * pit) * (1.0 - 0.7 * pale);
  dye = mix(vec3(dot(dye, LUMA)), dye, 1.0 + 0.15 * crease);
  dye *= 1.0 - uPressed * flat_;
  dye = mix(dye, vInk, dent.z);
  dye = max(dye, 0.0);

  float hollow = 1.0 - 0.45 * crease - 0.5 * pit;
  vec3 hollowed = hollow / (1.0 - dye * (1.0 - hollow));

  float ambient = uAmbient + 0.2 * pale;
  float key = keyed(l, pale);
  float nook = 1.0 - 0.45 * sunk * (1.0 - far) * min(uDeboss, 1.0);
  float nl = max(dot(n, l), 0.0);
  float unshadowed = 1.0 - min(1.3 * dent.y * uDeboss, 0.8);
  vec3 lit = dye * (ambient * nook * hollowed * (0.5 + 0.5 * n.z) + key * nl * unshadowed * mix(vec3(1.0), hollowed, 0.6));

  float level = PI * key * vSheen;
  float overhead = SKY * F0 * vSheen;
  float glint = level * gleam(n, l, v, rough) * unshadowed + overhead * facing(dot(n, v), rough) * nook;
  glint *= hollow * (1.0 - 0.6 * groove);
  vec3 body = lit * (1.0 - min(0.55 * vResting / max(pale, 1e-3), 0.75));

  vec3 shown = body + glint * mix(vec3(1.0), dye / max(pale, 1e-3), TINTED);
  float grainy = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 final = encoded(shown) + (grainy - 0.5) / 255.0;
  colour = vec4(clamp(final, 0.0, 1.0), 1.0);
}
`;

const PULP_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
precision highp int;

in vec2 vAt;

uniform vec3 uInkColour;
uniform float uSheen;
uniform float uContrast;
uniform float uGlint;
${LAYERS}${BOARD}${UNPACKED}
const float SHININESS = 6.0;
const float NOOK = 0.3;
const float LEE = 0.5;

void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec4 leaned = texelFetch(uLeaned, here, 0);
  vec4 toned = texelFetch(uToned, here, 0);
  vec2 slope = vec2(whole(leaned.xy), whole(leaned.zw));

  vec3 dent = dentAt(vAt, toned.z, uLight.xy);
  float flat_ = dent.x * min(uDeboss * 2.0, 1.0);

  vec3 n = normalize(vec3(-slope, 1.0));
  vec3 l = uLight;
  vec3 h = normalize(l + vec3(0.0, 0.0, 1.0));
  float shade = max(1.0 + (dot(n, l) / l.z - 1.0) * uContrast, 0.04);
  float gloss = max(pow(max(dot(n, h), 0.0), SHININESS) - pow(h.z, SHININESS) * 0.7, 0.0);
  float spec = gloss * 0.03 * uSheen * 1.4;

  vec3 shown = texelFetch(uMarked, here, 0).rgb;
  shown = mix(shown, uInkColour, dent.z);
  shown *= 1.0 - uPressed * flat_;
  shade *= 1.0 - NOOK * dent.x * (1.0 - toned.w) * min(uDeboss, 1.0);
  shade *= 1.0 - LEE * min(1.3 * dent.y * uDeboss, 0.8);
  float wall = 4.0 * dent.x * (1.0 - dent.x);
  float lit = max(dot(n, l) / l.z - 1.0, 0.0);
  shown = shown * shade + spec + uGlint * wall * lit;

  vec2 uv = vec2(gl_FragCoord.x, uGrid.y - gl_FragCoord.y) / uGrid;
  shown *= 1.0 + 0.12 * uContrast * dot(uv - 0.5, normalize(l.xy + 1e-5));
  colour = vec4(clamp(shown, 0.0, 1.0), 1.0);
}
`;

export function lightPass(material: Material): Pass {
  return material === 'pulp'
    ? { name: 'pulp light', vertex: VERTEX, fragment: PULP_FRAGMENT }
    : { name: 'grained light', vertex: GRAINED_VERTEX, fragment: GRAINED_FRAGMENT };
}
