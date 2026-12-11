#version 300 es
precision highp float;
precision highp int;

in vec2 vAt;

uniform vec3 uInkColour;
uniform float uSheen;
uniform float uContrast;
uniform float uGlint;

#include "layers"
#include "board"
#include "unpacked"

const float SHININESS = 6.0;
const float NOOK = 0.3;
const float LEE = 0.5;

void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec4 leaned = texelFetch(uLeaned, here, 0);
  vec4 toned = texelFetch(uToned, here, 0);
  vec2 slope = vec2(whole(leaned.xy), whole(leaned.zw));

  vec3 dent = dentAt(vAt, toned.z, uLight.xy);
  float flat_ = dent.x * min(uDeboss * 2.0, 1.0);

  vec3 n = normalize(vec3(-slope, 1.0));
  vec3 l = uLight;
  vec3 h = normalize(l + vec3(0.0, 0.0, 1.0));
  float shade = max(1.0 + (dot(n, l) / l.z - 1.0) * uContrast, 0.04);
  float gloss = max(pow(max(dot(n, h), 0.0), SHININESS) - pow(h.z, SHININESS) * 0.7, 0.0);
  float spec = gloss * 0.03 * uSheen * 1.4;

  vec3 shown = texelFetch(uMarked, here, 0).rgb;
  shown = mix(shown, uInkColour, dent.z);
  shown *= 1.0 - uPressed * flat_;
  shade *= 1.0 - NOOK * dent.x * (1.0 - toned.w) * min(uDeboss, 1.0);
  shade *= 1.0 - LEE * min(1.3 * dent.y * uDeboss, 0.8);
  float wall = 4.0 * dent.x * (1.0 - dent.x);
  float lit = max(dot(n, l) / l.z - 1.0, 0.0);
  shown = shown * shade + spec + uGlint * wall * lit;

  vec2 uv = vec2(gl_FragCoord.x, uGrid.y - gl_FragCoord.y) / uGrid;
  shown *= 1.0 + 0.12 * uContrast * dot(uv - 0.5, normalize(l.xy + 1e-5));
  colour = vec4(clamp(shown, 0.0, 1.0), 1.0);
}
