#version 300 es
in vec3 aPlace;
in vec2 aPaper;
in float aAlong;

uniform vec2 uOrigin;
uniform vec2 uUnit;
uniform vec2 uCentre;
uniform float uEye;
uniform vec2 uDeep;

out vec2 vPaper;
out float vAlong;

void main() {
  float depth = 1.0 - aPlace.z / uEye;
  vec2 at = (uOrigin + uCentre * uUnit) * depth + (aPlace.xy - uCentre) * uUnit;
  float deep = clamp(uDeep.x + uDeep.y * aPaper.y, 0.0, 1.0);
  gl_Position = vec4(at, (2.0 * deep - 1.0) * depth, depth);
  vPaper = aPaper;
  vAlong = aAlong;
}
