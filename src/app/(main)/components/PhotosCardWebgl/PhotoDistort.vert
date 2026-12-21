#version 300 es

#include "plane"

uniform int uColumns;
uniform vec2 uScale;
uniform vec2 uPlane;
uniform float uOffset;
uniform float uSquash;
uniform float uEnvelope;

out highp vec2 vUv;

void main() {
  vUv = planeUv(uColumns);

  vec2 position = (vUv - 0.5) * uPlane;
  float x = (position.x + uOffset) * uScale.x;
  float center = cos(clamp(x, -1.0, 1.0) * 1.57079632679);
  float envelope = mix(1.0, center, uEnvelope);

  position.y *= 1.0 - uSquash * envelope;

  gl_Position = vec4(x, position.y * uScale.y, 0.0, 1.0);
}
