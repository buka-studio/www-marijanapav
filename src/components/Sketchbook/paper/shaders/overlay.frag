#version 300 es
precision highp float;
precision highp int;

uniform vec3 uGround;
uniform float uSheen;

#include "surface"

out vec4 colour;

const float GLINT = 2.5;
const float SKIP = 0.08;
const float RESIST = 0.2;

void main() {
  ivec2 size = textureSize(uRelief, 0);
  ivec2 at = ivec2(gl_FragCoord.x, float(size.y) - gl_FragCoord.y);
  Surface paper = surfaceAt(at);

  vec3 lit = paper.sheet * paper.shade;
  float glint = GLINT * max(paper.shade - 1.0, 0.0);
  float bare = SKIP * clamp(-paper.high, 0.0, 1.0) + RESIST * paper.pale;
  vec3 room = 1.0 - uGround;
  vec3 over = (lit - uGround) / max(room, 1e-3);
  float beyond = clamp(max(over.r, max(over.g, over.b)), 0.0, min(room.r, min(room.g, room.b)));
  float lifts = clamp(max(beyond, uSheen * (glint + bare)), 0.0, 0.98);

  vec3 under = (lit - lifts) / (1.0 - lifts);
  vec3 kept = under / uGround;
  float dims = clamp(1.0 - min(kept.r, min(kept.g, kept.b)), 0.0, 1.0);
  vec3 tint = clamp(under - uGround * (1.0 - dims), 0.0, dims);

  uint h = uint(at.x) * 0x9e3779b9u + uint(at.y) * 0x85ebca6bu;
  h ^= h >> 15;
  h *= 0x2c1b3c6du;
  h ^= h >> 12;
  float noise = float(h >> 8) / 16777216.0 - 0.5;
  float cover = dims + lifts - dims * lifts + noise / 255.0;
  colour = vec4(min(tint * (1.0 - lifts) + lifts, cover), cover);
}
