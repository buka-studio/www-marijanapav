#version 300 es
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

#include "colour"
#include "board"
#include "packed"
#include "relief"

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
