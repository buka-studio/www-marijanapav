#version 300 es
precision highp float;
precision highp int;

in vec2 vAt;

uniform float uGrid;
uniform vec3 uSheet;
uniform float uScale;
uniform float uFibres;
uniform float uLength;
uniform float uLay;
uniform float uStray;
uniform float uPale;
uniform float uFormation;
uniform float uTooth;
uniform float uSpecks;
uniform float uFlecks;

layout(location = 0) out vec4 felt;
layout(location = 1) out vec4 sheet;

const float PI = 3.141592653589793;

#include "heights"

const float CURL = 0.12;
const float KINK = 0.22;
const float LAID = 0.15;
const vec3 HUSK = vec3(0.62, 0.52, 0.38);
const vec3 LINT = vec3(0.62, 0.61, 0.58);

struct Pulp {
  float height;
  float grain;
  float pale;
  float dark;
};

uint mixed(uint v) {
  v ^= v >> 16;
  v *= 0x7feb352du;
  v ^= v >> 15;
  v *= 0x846ca68bu;
  v ^= v >> 16;
  return v;
}

uint seeded(ivec2 cell, ivec2 period, uint salt) {
  ivec2 wrapped = ((cell % period) + period) % period;
  return mixed(uint(wrapped.x) * 0x9e3779b9u + uint(wrapped.y) * 0x85ebca6bu + salt * 0xc2b2ae35u);
}

vec4 spread(uint h) {
  return vec4(h & 0xffu, (h >> 8) & 0xffu, (h >> 16) & 0xffu, h >> 24) / 255.0;
}

int cells(float across) {
  return max(1, int(floor(across / uScale + 0.5)));
}

vec2 heading(ivec2 cell, ivec2 period, uint salt) {
  float turn = float(seeded(cell, period, salt) >> 8) / 16777216.0 * 2.0 * PI;
  return vec2(cos(turn), sin(turn));
}

float ripple(vec2 q, ivec2 period, uint salt) {
  ivec2 cell = ivec2(floor(q));
  vec2 f = q - vec2(cell);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(heading(cell, period, salt), f);
  float b = dot(heading(cell + ivec2(1, 0), period, salt), f - vec2(1.0, 0.0));
  float c = dot(heading(cell + ivec2(0, 1), period, salt), f - vec2(0.0, 1.0));
  float d = dot(heading(cell + ivec2(1, 1), period, salt), f - vec2(1.0, 1.0));
  return 1.4 * mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float ripple(vec2 p, float count, uint salt) {
  int across = cells(count);
  return ripple(p * float(across), ivec2(across), salt);
}

float lain(vec2 p, float count, uint salt) {
  ivec2 across = ivec2(cells(count), cells(count * mix(1.0, 0.6, uLay)));
  return ripple(p * vec2(across), across, salt);
}

float pip(vec2 p) {
  return float(seeded(ivec2(floor(p * uGrid)), ivec2(int(uGrid)), 2u) >> 8) / 8388608.0 - 1.0;
}

void lay(
  vec2 p,
  float count,
  int most,
  float chance,
  float reach,
  float girth,
  float lift,
  float show,
  uint salt,
  inout Pulp pulp
) {
  int across = cells(count);
  ivec2 period = ivec2(across);
  vec2 q = p * float(across);
  ivec2 base = ivec2(floor(q));
  vec2 f = q - vec2(base);
  float texel = float(across) / uGrid;
  float core = girth * float(across) / FINE;
  float wide = max(core, 0.6 * texel);
  float thin = core / wide;
  float longest = min(reach * uLength, 0.92);
  float top = 0.0;
  float pale = 0.0;
  float dark = 0.0;

  for (int k = 0; k < 9; k++) {
    ivec2 to = ivec2(k % 3, k / 3) - 1;
    for (int n = 0; n < most; n++) {
      uint h = seeded(base + to, period, salt + uint(n));
      vec4 r = spread(h);
      vec4 s = spread(mixed(h + 0x9e3779b9u));
      if (s.w >= chance) continue;

      vec2 from = f - (vec2(to) + r.xy);
      float turn = PI * (r.z - LAID * uLay * sin(2.0 * PI * r.z));
      vec2 along = vec2(sin(turn), cos(turn));
      float half_ = longest * mix(0.35, 1.0, r.w * r.w);
      float x = dot(from, along);
      float t = x / half_;
      if (abs(t) > 1.0 + wide / half_) continue;

      float curl = (s.x - 0.5) * 2.0 * CURL;
      float kink = (s.y - 0.5) * 2.0 * KINK;
      float centre = half_ * (curl * (t * t - 1.0) + kink * (t * t * t - t));
      float tilt = curl * 2.0 * t + kink * (3.0 * t * t - 1.0);
      float off = (dot(from, vec2(-along.y, along.x)) - centre) * inversesqrt(1.0 + tilt * tilt);
      float past = max(abs(x) - half_, 0.0);
      float away = length(vec2(past, off));

      float taper = 1.0 - smoothstep(0.35, 1.0, abs(t));
      float thick = wide * mix(0.75, 1.25, s.z);
      float inside = away / thick;
      if (inside >= 1.5) continue;

      float strength = thin * mix(0.35, 1.0, r.w) * mix(0.25, 1.0, taper);
      float round_ = max(0.0, 1.0 - inside * inside);
      top += round_ * strength * thick;
      float shown = round_ * strength;
      if (float((h >> 3) & 0xffu) / 255.0 < uPale) pale += shown;
      else dark += shown;
    }
  }

  pulp.grain += lift * top * FINE / float(across);
  pulp.pale += show * pale;
  pulp.dark += show * dark;
}

vec2 wobble(vec2 p) {
  vec2 fine = vec2(ripple(p, 34.0, 11u), ripple(p, 34.0, 12u));
  vec2 slow = vec2(ripple(p, 12.0, 13u), ripple(p, 12.0, 14u));
  return (0.3 * fine + 0.6 * slow) / FINE;
}

Pulp pulpAt(vec2 p) {
  Pulp pulp = Pulp(0.0, 0.0, 0.0, 0.0);
  vec2 w = p + wobble(p);
  float many = clamp(uFibres, 0.0, 2.0);
  lay(w, 60.0, 5, 0.85 * many, 0.82, 0.3, 0.42, 0.3, 21u, pulp);
  lay(w, 34.0, 4, 0.8 * many, 0.72, 0.36, 0.52, 0.5, 37u, pulp);
  lay(w, 14.0, 2, 0.03 * uStray, 0.75, 0.42, 0.3, 0.7, 53u, pulp);

  float tooth = 0.045 * pip(p) + 0.14 * lain(p, 110.0, 3u) + 0.2 * lain(p, 56.0, 4u);
  pulp.grain += uTooth * tooth;
  pulp.height = pulp.grain + uTooth * (0.35 * lain(p, 22.0, 5u) + 0.5 * lain(p, 10.0, 9u)) + 0.3 * uFormation * ripple(p, 6.0, 6u);
  return pulp;
}

vec4 speck(vec2 p) {
  int across = cells(20.0);
  ivec2 period = ivec2(across);
  vec2 q = p * float(across);
  ivec2 cell = ivec2(floor(q));
  vec2 f = q - vec2(cell);
  uint h = seeded(cell, period, 91u);
  vec4 r = spread(h);
  vec4 s = spread(mixed(h + 0x9e3779b9u));
  if (s.x >= 0.05 * uSpecks) return vec4(0.0);

  float texel = float(across) / uGrid;
  float turn = PI * s.y;
  vec2 from = f - (0.2 + 0.6 * r.xy);
  vec2 lain = vec2(dot(from, vec2(cos(turn), sin(turn))), dot(from, vec2(-sin(turn), cos(turn))));
  lain.x /= 1.0 + 1.5 * s.z * s.z;
  float size = max((0.22 + 0.4 * r.z * r.z) * float(across) / FINE, 0.5 * texel);
  float cover = 1.0 - smoothstep(size - 0.5 * texel, size + 0.5 * texel, length(lain));
  vec3 hue = mix(vec3(0.3, 0.27, 0.24), vec3(0.5, 0.44, 0.36), r.w);
  if (s.w < 0.3 * uFlecks) hue = s.w < 0.17 * uFlecks ? vec3(0.3, 0.36, 0.56) : vec3(0.64, 0.32, 0.3);
  return vec4(hue, cover * mix(0.18, 0.55, r.w * r.z + 0.3 * r.w));
}

void main() {
  vec2 p = vec2(vAt.x, 1.0 - vAt.y);
  Pulp here = pulpAt(p);

  float clouds = 0.6 * ripple(p, 4.0, 7u) + 0.4 * ripple(p, 9.0, 8u);
  float dim = dot(uSheet, vec3(0.2126, 0.7152, 0.0722));
  float dark = step(dim, 0.25);
  vec3 stock = uSheet * (1.0 + 0.014 * uFormation * clouds * mix(2.5, 1.0, dim));
  vec3 paler = mix(vec3(1.0), LINT, dark);
  stock = mix(stock, paler, min(here.pale, 1.0) * mix(0.14, 0.16, dark));
  stock = mix(stock, stock * HUSK, min(here.dark, 1.0) * 0.035);
  vec4 fleck = speck(p);
  stock = mix(stock, mix(fleck.rgb, paler, dark * 0.8), fleck.a);

  float noise = float(mixed(uint(gl_FragCoord.x) * 0x9e3779b9u + uint(gl_FragCoord.y) * 0x85ebca6bu) >> 8) / 16777216.0;
  float level = clamp(here.height / SPAN + 0.5, 0.0, 1.0) * 65535.0;
  float coarse = floor(level / 256.0);
  felt = vec4(
    coarse / 255.0,
    (level - coarse * 256.0) / 255.0,
    0.5 + 0.5 * clamp(3.0 * here.grain - 0.4, -1.0, 1.0),
    min(here.pale, 1.0)
  );
  sheet = vec4(stock + (noise - 0.5) / 255.0, 1.0);
}
