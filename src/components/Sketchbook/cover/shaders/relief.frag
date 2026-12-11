#version 300 es
precision highp float;
precision highp int;

in vec2 vAt;

layout(location = 0) out vec4 leaned;
layout(location = 1) out vec4 marked;
layout(location = 2) out vec4 toned;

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

  leaned = vec4(halved(slope.x), halved(slope.y));
  marked = relief.marks;
  toned = vec4(either(relief.tones.x), either(relief.tones.y), near, far);
}
