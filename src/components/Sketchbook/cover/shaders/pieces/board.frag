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
