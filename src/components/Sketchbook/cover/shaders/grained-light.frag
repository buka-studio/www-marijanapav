#version 300 es
precision highp float;
precision highp int;

in vec2 vAt;
flat in vec3 vBoard;
flat in vec3 vInk;
flat in float vResting;
flat in float vSheen;

uniform float uGlow;

#include "layers"
#include "colour"
#include "board"
#include "unpacked"
#include "shine"

const float EYE = 2.6;
const float TINTED = 0.45;

float facing(float nv, float rough) {
  float a2 = rough * rough;
  float d = a2 / (nv * nv * (a2 - 1.0) + 1.0);
  return d * d;
}

void main() {
  vec2 at = vec2(vAt.x, vAt.y * uTall);
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec4 leaned = texelFetch(uLeaned, here, 0);
  vec4 marked = texelFetch(uMarked, here, 0);
  vec4 toned = texelFetch(uToned, here, 0);
  vec2 slope = vec2(whole(leaned.xy), whole(leaned.zw));
  float crease = marked.x;
  float pit = marked.y;
  float groove = marked.z;
  float rough = marked.w;
  float mottle = 0.5 * either(toned.x);
  float tint = 0.5 * either(toned.y);
  float far = toned.w;

  vec3 dent = dentAt(vAt, toned.z, uLight.xy);
  float sunk = dent.x;
  float flat_ = sunk * min(uDeboss * 2.0, 1.0);

  vec3 n = normalize(vec3(-slope, 1.0));
  vec3 l = uLight;
  vec3 v = normalize(vec3((vec2(0.5, 0.5 * uTall) - at) * uGlow, EYE));

  float pale = dot(vBoard, LUMA);
  vec3 dye = vBoard * (1.0 + mottle);
  dye = mix(vec3(dot(dye, LUMA)), dye, 1.0 + tint);
  dye *= 1.0 - (0.2 * crease + 0.25 * pit) * (1.0 - 0.7 * pale);
  dye = mix(vec3(dot(dye, LUMA)), dye, 1.0 + 0.15 * crease);
  dye *= 1.0 - uPressed * flat_;
  dye = mix(dye, vInk, dent.z);
  dye = max(dye, 0.0);

  float hollow = 1.0 - 0.45 * crease - 0.5 * pit;
  vec3 hollowed = hollow / (1.0 - dye * (1.0 - hollow));

  float ambient = uAmbient + 0.2 * pale;
  float key = keyed(l, pale);
  float nook = 1.0 - 0.45 * sunk * (1.0 - far) * min(uDeboss, 1.0);
  float nl = max(dot(n, l), 0.0);
  float unshadowed = 1.0 - min(1.3 * dent.y * uDeboss, 0.8);
  vec3 lit = dye * (ambient * nook * hollowed * (0.5 + 0.5 * n.z) + key * nl * unshadowed * mix(vec3(1.0), hollowed, 0.6));

  float level = PI * key * vSheen;
  float overhead = SKY * F0 * vSheen;
  float glint = level * gleam(n, l, v, rough) * unshadowed + overhead * facing(dot(n, v), rough) * nook;
  glint *= hollow * (1.0 - 0.6 * groove);
  vec3 body = lit * (1.0 - min(0.55 * vResting / max(pale, 1e-3), 0.75));

  vec3 shown = body + glint * mix(vec3(1.0), dye / max(pale, 1e-3), TINTED);
  float grainy = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 final = encoded(shown) + (grainy - 0.5) / 255.0;
  colour = vec4(clamp(final, 0.0, 1.0), 1.0);
}
