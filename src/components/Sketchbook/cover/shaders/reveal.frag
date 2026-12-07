#version 300 es
precision highp float;

in vec2 vAt;

uniform sampler2D uFrom;
uniform sampler2D uTo0;
uniform sampler2D uTo1;
uniform sampler2D uTo2;
uniform sampler2D uTo3;
uniform sampler2D uTo4;
uniform sampler2D uTo5;
uniform sampler2D uTo6;
uniform sampler2D uTo7;
uniform vec2 uGrid;
uniform float uBare;
uniform int uCount;
uniform float uProgress[8];
uniform float uAngle;
uniform float uSoft;
uniform float uBleed;
uniform float uTurbulence;
uniform float uScale;
uniform float uEdge;
uniform float uGrain;
uniform float uUnpigmented;

out vec4 colour;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

float hashed(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float cloud(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = p - cell;
  vec2 u = f * f * (3.0 - 2.0 * f);
  float top = mix(hashed(cell), hashed(cell + vec2(1.0, 0.0)), u.x);
  float bottom = mix(hashed(cell + vec2(0.0, 1.0)), hashed(cell + vec2(1.0, 1.0)), u.x);
  return mix(top, bottom, u.y);
}

vec3 washed(vec3 from, vec3 to, float progress, float front, float fine) {
  if (progress >= 1.0) return to;
  float margin = 0.25 * uTurbulence + uSoft + uBleed + 0.05;
  float reach = mix(-margin, 1.0 + margin, progress);

  float wet = 1.0 - smoothstep(reach - uSoft, reach, front);
  float crept = 1.0 - smoothstep(reach, reach + uBleed, front + 0.06 * (fine - 0.5));
  float taken = clamp(wet + 0.4 * crept * crept * (1.0 - wet), 0.0, 1.0);

  float rim = 4.0 * wet * (1.0 - wet);
  float fresh = wet * smoothstep(reach - 0.3, reach - uSoft, front);
  vec3 shown = mix(from, to, taken);
  return shown * (1.0 - uEdge * rim * (0.7 + 0.6 * fine) - 0.25 * uGrain * fresh * fine);
}

void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 first = texelFetch(uTo0, here, 0).rgb;
  if (uCount == 1 && uProgress[0] >= 1.0) {
    colour = vec4(first, 1.0);
    return;
  }
  vec2 size = vec2(1.0, uGrid.y / uGrid.x);
  vec2 at = vAt * size;
  vec2 way = vec2(cos(radians(uAngle)), sin(radians(uAngle)));
  float along = dot(at - 0.5 * size, way) / dot(abs(way), size) + 0.5;
  float slow = cloud(at * uScale) + 0.5 * cloud(at * uScale * 2.7 + 13.0) - 0.75;
  float fine = cloud(at * uScale * 9.0 + 31.0);
  float front = along + 0.3 * uTurbulence * slow;

  vec3 bare = mix(vec3(dot(first, LUMA)), vec3(1.0), uUnpigmented);
  vec3 shown = uBare > 0.5 ? bare : texture(uFrom, gl_FragCoord.xy / uGrid).rgb;
  shown = washed(shown, first, uProgress[0], front, fine);
  if (uCount > 1) shown = washed(shown, texelFetch(uTo1, here, 0).rgb, uProgress[1], front, fine);
  if (uCount > 2) shown = washed(shown, texelFetch(uTo2, here, 0).rgb, uProgress[2], front, fine);
  if (uCount > 3) shown = washed(shown, texelFetch(uTo3, here, 0).rgb, uProgress[3], front, fine);
  if (uCount > 4) shown = washed(shown, texelFetch(uTo4, here, 0).rgb, uProgress[4], front, fine);
  if (uCount > 5) shown = washed(shown, texelFetch(uTo5, here, 0).rgb, uProgress[5], front, fine);
  if (uCount > 6) shown = washed(shown, texelFetch(uTo6, here, 0).rgb, uProgress[6], front, fine);
  if (uCount > 7) shown = washed(shown, texelFetch(uTo7, here, 0).rgb, uProgress[7], front, fine);
  colour = vec4(shown, 1.0);
}
