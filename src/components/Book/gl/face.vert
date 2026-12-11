#version 300 es
in vec3 aPlace;
in vec2 aPaper;
in float aAlong;

uniform vec2 uOrigin;
uniform vec2 uUnit;
uniform vec2 uCentre;
uniform float uEye;

out vec2 vPaper;
out float vAlong;
out vec3 vPlace;

void main() {
  float depth = 1.0 - aPlace.z / uEye;
  vec2 at = (uOrigin + uCentre * uUnit) * depth + (aPlace.xy - uCentre) * uUnit;
  gl_Position = vec4(at, 0.0, depth);
  vPaper = aPaper;
  vAlong = aAlong;
  vPlace = aPlace;
}
