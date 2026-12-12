#version 300 es
precision highp float;

#include "paper"

in vec2 vPaper;
in float vAlong;

uniform sampler2D uPage;
uniform vec2 uFit;
uniform float uMirror;
uniform float uDim;
uniform float uVeil;
uniform vec3 uPaper;
uniform vec3 uGutter;
uniform float uFold;
uniform float uRound;
uniform vec4 uThread;
uniform vec3 uShade;
uniform int uSide;
uniform float uRadius;
uniform vec2 uAcross;
uniform vec3 uLight;
uniform float uHeight;
uniform float uGrain;
uniform float uTooth;
uniform float uSeed;
#ifdef SHEET
uniform vec3 uSheetAt;
#endif

out vec4 colour;

const float PI = 3.141592653589793;
const float DARK = 0.68;
const float THREAD = 0.0018;
const float STITCHES = 5.0;
const float STITCH_INSET = 0.07;
const float STITCH_GAP = 0.036;
const float PLY = 3.4;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float grain(vec2 p) {
  float tooth = noise(p) - 0.5;
  float fibres = noise(vec2(p.x * 0.3, p.y * 1.9) + 31.7) + noise(vec2(p.x * 1.7, p.y * 0.27) + 63.1) - 1.0;
  float clouds = noise(p * 0.07 + 11.3) - 0.5;
  return 0.6 * tooth + 0.45 * fibres + 0.22 * clouds;
}

float stitch(float from, float along, out float end) {
  float pitch = (uHeight - 2.0 * STITCH_INSET) / STITCHES;
  float run = clamp(along, STITCH_INSET, uHeight - STITCH_INSET) - STITCH_INSET;
  float off = abs((fract(run / pitch) - 0.5) * pitch);
  float half_ = 0.5 * (pitch - STITCH_GAP) - THREAD;
  end = smoothstep(half_ - THREAD, half_ + THREAD, off);
  return length(vec2(from, max(off - half_, 0.0) + abs(along - STITCH_INSET - run))) - THREAD;
}

void main() {
  float across = mix(vPaper.x, 1.0 - vPaper.x, uMirror);
  float from = uGutter.z > 0.0 ? 1.0 - across : across;
  float held = max(from, (uFold + 0.5) / (uFit.x * float(textureSize(uPage, 0).x)));
  vec4 ink = texture(uPage, vec2(uGutter.z > 0.0 ? 1.0 - held : held, vPaper.y) * uFit);
  ink.rgb = mix(ink.rgb, uPaper, uVeil);
#ifdef SHEET
  ink.rgb = paperOver(ink.rgb, vec2(across, vPaper.y * uHeight) * uSheetAt.z + uSheetAt.xy);
#endif
  float along = vPaper.y * uHeight;
  float end = 0.0;
  float thread = uThread.a > 0.0 ? stitch(from, along, end) : 1.0;
  if (uGutter.x > 0.0) {
    float near = clamp(1.0 - from / uGutter.y, 0.0, 1.0);
    ink.rgb = mix(ink.rgb, uShade, uGutter.x * near * near);
  }
  if (uThread.a > 0.0) {
    float cast_ = (uGutter.z > 0.0 ? 0.08 : 0.24) * (1.0 - smoothstep(0.0, 2.5 * THREAD, thread));
    ink.rgb = mix(ink.rgb, uShade, cast_);
  }

#ifndef SHEET
  if (uGrain > 0.0) {
    vec2 p = vec2(vPaper.x, vPaper.y * uHeight) * uTooth;
    float fine = max(fwidth(p.x), fwidth(p.y));
    float show = uGrain * (1.0 - smoothstep(0.7, 1.6, fine));
    ink.rgb *= 1.0 + 0.05 * show * grain(p + uSeed);
  }
#endif

  if (uThread.a > 0.0) {
    float soft = max(fwidth(from), 1e-5);
    float round_ = (uGutter.z > 0.0 ? -from : from) / THREAD;
    float plies = along / (PLY * THREAD);
    float twist = sin(2.0 * PI * (plies + 0.35 * round_)) * (1.0 - smoothstep(0.25, 0.5, fwidth(plies)));
    float lit = (1.0 - 0.22 * smoothstep(-0.2, 1.0, round_)) * (1.0 + 0.07 * twist) * (1.0 - 0.4 * end);
    ink = mix(ink, vec4(uThread.rgb * lit, 1.0), uThread.a * (1.0 - smoothstep(-soft, soft, thread)));
  }

  if (uRound > 0.0) {
    vec2 past = vec2(from - 1.0, abs(along - 0.5 * uHeight) - 0.5 * uHeight) + uRound;
    if (past.x > 0.0 && past.y > 0.0) {
      float edge = length(past) - uRound;
      ink.a *= clamp(0.5 - edge / max(fwidth(edge), 1e-5), 0.0, 1.0);
    }
  }

  float light = 1.0;
  if (uSide != 0 && uRadius > 0.0) {
    float turn = clamp(vAlong / uRadius, 0.0, PI);
    vec3 facing = vec3(-sin(turn) * uAcross, cos(turn)) * (uSide == 1 ? 1.0 : -1.0);
    float lit = max(dot(facing, uLight), 0.0) / uLight.z;
    light = min(mix(DARK, 1.0, lit), 1.0);
  }

  colour = vec4(ink.rgb * ink.a * light * (1.0 - uDim), ink.a);
}
