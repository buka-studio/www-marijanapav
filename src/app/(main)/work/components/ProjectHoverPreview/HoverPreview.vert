#version 300 es

#include "plane"

uniform vec2 uScale;
uniform vec2 uPlane;
uniform float uOffset;

out highp vec2 vUv;

void main() {
  vUv = planeUv(1);

  vec2 position = (vUv - 0.5) * uPlane;

  gl_Position = vec4(position.x * uScale.x, (position.y + uOffset) * uScale.y, 0.0, 1.0);
}
