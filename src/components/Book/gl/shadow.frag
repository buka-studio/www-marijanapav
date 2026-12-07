#version 300 es
precision highp float;

in vec2 vBook;

uniform vec2 uLine;
uniform vec2 uAcross;
uniform float uRadius;
uniform vec2 uLeaf;
uniform float uRound;
uniform vec2 uLean;
uniform vec2 uCentre;
uniform float uEye;
uniform vec3 uShade;
uniform float uStrength;
uniform float uNear;

out vec4 colour;

const float PI = 3.141592653589793;

float outsideOf(vec2 ground, float along) {
  vec2 paper = ground + (along - dot(ground - uLine, uAcross)) * uAcross;
  vec2 half_ = vec2(0.5, 0.5 * uLeaf.y);
  vec2 from = paper - vec2(uLeaf.x + 0.5, half_.y);
  float corner = from.x * (uLeaf.x < -0.5 ? -1.0 : 1.0) > 0.0 ? uRound : 0.0;
  vec2 off = abs(from) - half_ + corner;
  return length(max(off, 0.0)) + min(max(off.x, off.y), 0.0) - corner;
}

float shadeOf(vec2 ground, float along, float gap) {
  float soft = 0.008 + 0.3 * gap;
  return 1.0 - smoothstep(-0.35 * soft, soft, outsideOf(ground, along));
}

float castOn(vec2 here, float at, float from, float radius, bool onRoll, vec2 leans) {
  float lean = dot(leans, uAcross);
  float dark = 0.0;

  float rise = 2.0 * radius - from;
  float over = at + lean * rise;
  if (over <= 0.0) dark = shadeOf(here + leans * rise, PI * radius - over, rise);

  float a = lean * lean + 1.0;
  float b = at * lean + from - radius;
  float c = at * at + (from - radius) * (from - radius) - radius * radius;
  float inside = b * b - a * c;
  if (onRoll) {
    dark = max(dark, 1.0 - smoothstep(0.0, 0.5 * radius, -b));
    float gap = -2.0 * b / a;
    float across = at + lean * gap;
    if (gap <= 0.0 || across < 0.0) return dark;
    return max(dark, shadeOf(here + leans * gap, radius * atan(across, radius - from - gap), gap));
  }
  float least = 1e-4;
  if (inside >= 0.0) {
    float root = sqrt(inside);
    for (int which = 0; which < 2; which++) {
      float gap = (-b + (which == 0 ? -root : root)) / a;
      float across = at + lean * gap;
      if (gap < least || across < 0.0) continue;
      float angle = atan(across, radius - from - gap);
      dark = max(dark, shadeOf(here + leans * gap, radius * angle, gap));
    }
  } else {
    float gap = -b / a;
    float across = at + lean * gap;
    if (gap > least && across > 0.0) {
      float miss = sqrt(radius * radius - inside / a) - radius;
      float angle = atan(across, radius - from - gap);
      float soft = 0.008 + 0.3 * gap;
      dark = max(dark, (1.0 - smoothstep(0.0, soft, miss)) * shadeOf(here + leans * gap, radius * angle, gap));
    }
  }
  return dark;
}

void main() {
  float radius = max(uRadius, 1e-5);
  float at = dot(vBook - uLine, uAcross);

  float dark = castOn(vBook, at, 0.0, radius, false, uLean);
  // close around it a little is dark whichever way the light leans: one page is told from the next
  float near = castOn(vBook, at, 0.0, radius, false, vec2(0.0));
  if (at >= radius) {
    float reach = 0.02 + radius * (0.7 + 2.2 * max(0.0, -dot(uLean, uAcross)));
    float beside = 1.0 - smoothstep(0.0, reach, at - radius);
    float end = outsideOf(vBook, 0.5 * PI * radius);
    float soft = 0.008 + 0.3 * radius;
    float along = mix(
      1.0 - smoothstep(-0.004, 0.004, end),
      1.0 - smoothstep(-0.35 * soft, soft, end),
      smoothstep(0.0, 0.5 * reach, at - radius)
    );
    dark = max(dark, beside * along);
  }

  float slant = -dot(vBook - uCentre, uAcross) / uEye;
  float a = slant * slant + 1.0;
  float b = at * slant - radius;
  float met = b * b - a * at * at;
  if (met >= 0.0) {
    float lift = (-b - sqrt(met)) / a;
    float on = at + slant * lift;
    if (on > 0.0 && lift < radius) {
      vec2 where = uCentre + (vBook - uCentre) * (uEye - lift) / uEye;
      float there = 1.0 - smoothstep(-0.004, 0.004, outsideOf(where, radius * atan(on, radius - lift)));
      if (there > 0.0) {
        dark = mix(dark, castOn(where, on, lift, radius, true, uLean), there);
        near = mix(near, castOn(where, on, lift, radius, true, vec2(0.0)), there);
      }
    }
  }

  dark = max(dark * uStrength, near * uNear);
  colour = vec4(uShade * dark, dark);
}
