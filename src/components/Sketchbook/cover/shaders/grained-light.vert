#version 300 es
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

#include "colour"
#include "shine"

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
