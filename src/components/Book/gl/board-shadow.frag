#version 300 es
precision highp float;

in vec2 vBook;

uniform vec2 uRun;
uniform vec2 uSize;
uniform float uReach;
uniform float uRound;
uniform float uRaised;
uniform vec2 uLean;
uniform vec4 uBounds;
uniform vec3 uShade;
uniform float uStrength;

out vec4 colour;

void main() {
  float spread = uRun.x + uLean.x * uRun.y;
  float u = (vBook.x - uLean.x * uRaised) / (abs(spread) < 1e-4 ? 1e-4 : spread);
  float height = clamp(u, 0.0, uSize.x) * uRun.y + uRaised;
  float v = vBook.y - uLean.y * height;

  float middle = 0.5 * uSize.y;
  vec2 off = vec2(u - uSize.x, abs(v - middle) - middle - uReach) + uRound;
  vec2 past = max(off, 0.0);
  float board = length(past) + min(max(off.x, off.y), 0.0) - uRound;
  float along = past.x + past.y > 0.0 ? past.x / (past.x + past.y) : step(off.y, off.x);
  float outside = board * mix(1.0, abs(spread), along);
  float soft = 0.006 + 0.3 * height;
  float side = step(0.0, vBook.x * spread);

  float margin = min(min(vBook.x - uBounds.x, uBounds.z - vBook.x), min(vBook.y - uBounds.y, uBounds.w - vBook.y));

  float dark = uStrength
    * side
    * (1.0 - smoothstep(-0.35 * soft, soft, outside))
    * smoothstep(0.0, 0.05, abs(spread))
    * smoothstep(0.0, 0.1, margin);
  colour = vec4(uShade * dark, dark);
}
