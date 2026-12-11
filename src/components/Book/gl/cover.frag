#version 300 es
precision highp float;

in vec2 vPaper;
in vec3 vPlace;

uniform sampler2D uPage;
uniform vec2 uFit;
uniform vec2 uTexel;
uniform float uDensity;
uniform float uMirror;
uniform float uPicture;
uniform vec3 uTint;
uniform float uHeight;
uniform vec3 uRight;
uniform vec3 uOut;
uniform vec3 uRoom;
uniform vec3 uLamp;
uniform vec3 uEyeAt;
uniform float uSheen;
uniform float uFoil;
uniform float uDeboss;
uniform float uBled;
uniform int uShape;
uniform float uReach;
uniform float uDeep;
uniform float uStack;
uniform float uRound;
uniform float uSpine;

out vec4 colour;

const float DARK = 0.56;
const float BRIGHT = 1.15;
const float EDGE = 0.008;
const float BEVEL = 0.75;
const float JOINT = 0.05;
const float JOINT_WIDTH = 0.022;
const float JOINT_SLOPE = 0.55;

vec3 inkAt(vec2 board) {
  vec2 whole = vec2(board.x / (1.0 + uReach), (board.y * uHeight + uReach) / (uHeight + 2.0 * uReach));
  vec2 on = mix(board, whole, uBled);
  vec2 at = vec2(mix(on.x, 1.0 - on.x, uMirror), on.y) * uFit;
  vec4 ink = texture(uPage, clamp(at, uTexel, uFit - 1.5 * uTexel));
  return mix(uTint, ink.rgb, ink.a);
}

float stamp(vec3 ink) {
  return smoothstep(0.03, 0.15, distance(ink, uTint));
}

float ramp(float x) {
  float left = 1.0 - clamp(x, 0.0, 1.0);
  return left * left;
}

void main() {
  vec2 at = vec2(vPaper.x, vPaper.y * uHeight);

  vec3 base = uTint;
  float alpha = 1.0;
  float stamped = 0.0;
  vec2 lean = vec2(0.0);
  vec2 rim = vec2(0.0);

  if (uPicture > 0.5) {
    vec3 ink = inkAt(vPaper);
    base = ink;
    if (uFoil > 0.0 || uDeboss > 0.0) {
      stamped = stamp(ink);
      vec2 step_ = mix(1.5, 2.2, uDeboss) * uDensity * uTexel / uFit;
      float across = stamp(inkAt(vPaper + vec2(step_.x, 0.0))) - stamp(inkAt(vPaper - vec2(step_.x, 0.0)));
      float down = stamp(inkAt(vPaper + vec2(0.0, step_.y))) - stamp(inkAt(vPaper - vec2(0.0, step_.y)));
      rim = (0.6 * uFoil + 1.5 * uDeboss) * vec2(across, down);
      lean += rim;
      base = mix(base, uTint * 0.84, stamped * uDeboss * (1.0 - uFoil));
    }
  }
  float metal = stamped * uFoil;

  float shaded = 1.0;
  if (uShape != 0) {
    float corner = uRound > 0.0 ? uRound + uReach : 0.0;
    float middle = 0.5 * uHeight;
    vec2 past = vec2(at.x - (1.0 + uReach - corner), abs(at.y - middle) - (middle + uReach - corner));
    float inside;
    vec2 toward;
    if (past.x > 0.0 && past.y > 0.0) {
      float away = length(past);
      inside = corner - away;
      toward = past / away;
    } else if (past.x > past.y) {
      inside = corner - past.x;
      toward = vec2(1.0, 0.0);
    } else {
      inside = corner - past.y;
      toward = vec2(0.0, 1.0);
    }
    toward.y *= sign(at.y - middle);
    if (corner > 0.0) {
      float soft = max(fwidth(inside), 1e-6);
      alpha *= 1.0 - smoothstep(-soft, soft, -inside);
    }
    vec2 hinged = vec2(uSpine - at.x, abs(at.y - middle) - (middle + uReach - uSpine));
    if (hinged.x > 0.0 && hinged.y > 0.0) {
      float beyond = length(hinged) - uSpine;
      float soft = max(fwidth(beyond), 1e-6);
      alpha *= 1.0 - smoothstep(-soft, soft, beyond);
    }
    lean += uDeep * BEVEL * ramp(inside / EDGE) * toward;
    if (uShape == 1) {
      float x = (at.x - JOINT) / JOINT_WIDTH;
      lean.x -= uDeep * JOINT_SLOPE * x * exp(0.5 * (1.0 - x * x));
      shaded = 1.0 - uDeep * 0.16 * exp(-0.5 * x * x);
    } else {
      vec2 off = vec2(at.x - (1.0 - uRound), abs(at.y - middle) - (middle - uRound));
      float outside = (off.x > 0.0 && off.y > 0.0 ? length(off) : max(off.x, off.y)) - uRound;
      shaded = 1.0 - uStack * exp(-max(outside, 0.0) / 0.009);
    }
  }

  vec3 facing = normalize(uOut + lean.x * uRight + lean.y * vec3(0.0, 1.0, 0.0));

  float room = max(dot(facing, uRoom), 0.0) / uRoom.z;
  float lit = mix(DARK, 1.0, min(room, BRIGHT));

  vec3 toLamp = uLamp - vPlace;
  float far = length(toLamp);
  vec3 lamp = toLamp / far;
  vec3 eye = normalize(uEyeAt - vPlace);
  float near = 1.0 / (1.0 + 1.6 * far * far);
  float lamplit = max(dot(facing, lamp), 0.0) * near;
  float glance = max(dot(facing, normalize(lamp + eye)), 0.0);

  vec3 glint = mix(vec3(1.0), base, 0.55);
  float gloss = 0.5 * pow(glance, 12.0);
  vec3 board = base * (lit + uSheen * 0.9 * lamplit) + uSheen * near * gloss * glint;

  vec3 foil = base * (0.72 * lit + 0.5 * lamplit)
    + base * near * (1.1 * pow(glance, 48.0) + 0.5 * pow(glance, 8.0))
    + vec3(near * 0.5 * pow(glance, 200.0));

  vec2 lightward = normalize(vec2(dot(uRoom, uRight), uRoom.y) + 1e-5);
  float caught = min(max(dot(rim, lightward), 0.0), 1.0);

  vec3 seen = (mix(board, foil, metal) + 0.2 * caught * mix(vec3(1.0), base, 0.5)) * shaded;
  colour = vec4(seen * alpha, alpha);
}
