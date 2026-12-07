// the pulp paper reference shader's sheet, baked: with every dial it does not have at 0 it is that shader
export const PULP_RELIEF = /* glsl */ `
uniform vec3 uColour;
uniform vec3 uSpeckColour;
uniform vec3 uFleckColour;
uniform float uUnits;
uniform float uSeedAcross;
uniform float uSeedDown;
uniform float uGrainScale;
uniform float uGrainDepth;
uniform float uMottling;
uniform float uSpecks;
uniform float uSpeckSize;
uniform float uColour2Share;
uniform float uFibres;
uniform float uSpeckRelief;
uniform float uShards;
uniform float uDust;
uniform float uBuried;
uniform float uSpeckTone;
uniform float uHalo;
uniform float uSpeckShadow;
uniform float uStrands;
uniform float uStrandCurl;
uniform float uPaleStrands;
uniform float uFaintStrands;
uniform float uStrandRelief;
uniform float uFormation;
uniform float uFelt;
uniform float uDirection;
uniform float uLightAngle;

const float PRESSED_FLAT = 0.7;
const float STRAND_CELL = 44.0;
const int LINKS = 10;

struct Inclusions {
  float cover;
  float tone;
  float bury;
  float lift;
  float stain;
  float shadow;
};

struct Strand {
  float cover;
  float tone;
  float pale;
  float lift;
};

struct Sheet {
  float height;
  float cloud;
  float nap;
  Inclusions specks;
  Strand strand;
};

vec2 SO;
float PX;
vec2 LEE;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i), b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0)), d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float t = 0.0, a = 0.5, n = 0.0;
  for (int i = 0; i < 3; i++) {
    t += a * vnoise(p);
    n += a;
    a *= 0.5;
    p = p * 2.03 + vec2(17.1, 9.3);
  }
  return t / n;
}

// a sliver with five straight sides: 1 on its outline, less inside
float chipped(vec2 q, vec2 k) {
  float dd = 0.0;
  for (int side = 0; side < 5; side++) {
    vec2 chip = hash22(k + 113.0 + 7.0 * float(side));
    float toward = (float(side) + 0.6 * chip.x) * 1.2566;
    dd = max(dd, dot(q, vec2(cos(toward), sin(toward))) / (0.55 + 0.45 * chip.y));
  }
  return dd;
}

void flecks(vec2 p, float cell, float prob, float rMin, float rMax, float rPow,
            float opMin, float opMax, float salt, inout Inclusions inc) {
  vec2 ip = floor(p / cell);
  float gain = min(1.2, 1.0 / PX);
  for (int j = -1; j <= 1; j++)
  for (int i = -1; i <= 1; i++) {
    vec2 id = ip + vec2(float(i), float(j));
    vec2 k = id + SO + salt;
    float h0 = hash12(k * 1.37);
    if (h0 > prob) continue;
    vec2 ctr = (id + hash22(k + 11.0)) * cell;
    vec2 h2 = hash22(k + 27.0);
    float r = uSpeckSize * (rMin + (rMax - rMin) * pow(h2.x, rPow));
    float an = h2.y * 3.14159;
    float asp = 0.45 + 0.6 * hash12(k + 41.0);
    vec2 d = p - ctr;
    float ca = cos(an), sa = sin(an);
    vec2 turned = vec2(d.x * ca + d.y * sa, -d.x * sa + d.y * ca);
    vec2 odd = hash22(k + 83.0);
    float deep = odd.y < uBuried ? 0.3 + 0.7 * hash12(k + 97.0) : 0.0;
    float edge = r;
    float dd;
    if (odd.x < uShards) {
      vec2 cut = hash22(k + 101.0);
      float long_ = min(r * (1.2 + 2.2 * cut.y), 4.0);
      edge = max(r * (0.4 + 0.4 * cut.x * cut.x), 0.26);
      dd = chipped(turned / vec2(long_, edge), k);
    } else {
      vec2 q = vec2(turned.x, turned.y / asp) / r;
      float wob = 0.65 + 0.7 * vnoise(vec2(atan(q.y, q.x) * 1.6 + h0 * 97.0, h0 * 53.0));
      dd = length(q) / wob;
    }
    float op = mix(opMin, opMax, hash12(k + 53.0));
    float soft = 1.0 + 1.2 * deep;
    float veiled = 1.0 - 0.42 * deep * (1.0 + 0.8 * (vnoise(p * 2.1 + 7.0) - 0.5));
    float cov = clamp((1.0 - dd) * edge * gain / soft + 0.5, 0.0, 1.0) * op * veiled;
    float tr = hash12(k + 67.0);
    float tone = tr < uColour2Share ? 0.75 + 0.25 * hash12(k + 71.0) : 0.25 * hash12(k + 79.0);
    if (uSpeckTone > 0.0) {
      vec2 within = turned / max(0.6 * r, 0.3) + h0 * 31.0;
      cov *= 1.0 - 0.45 * uSpeckTone * vnoise(within);
      tone = clamp(tone + 0.6 * uSpeckTone * (vnoise(within + 17.0) - 0.5), 0.0, 1.0);
    }
    float beyond = max(dd - 1.0, 0.0) * edge;
    float lee = 0.5 + 0.5 * dot(d / max(length(d), 1e-4), LEE);
    float shed = uSpeckShadow * op * (1.0 - deep) * lee * clamp(1.0 - beyond / 0.9, 0.0, 1.0);
    inc.shadow = max(inc.shadow, shed);
    if (rMax > 1.0 && hash12(k + 131.0) < 0.5) {
      inc.stain = max(inc.stain, uHalo * op * exp(-beyond / (0.7 + 1.3 * r)));
    }
    if (cov > inc.cover) {
      inc.cover = cov;
      inc.tone = tone;
      inc.bury = deep;
      inc.lift = cov * (1.0 - deep);
    }
  }
}

float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

void fibres(vec2 p, inout Inclusions inc) {
  const float cell = 30.0;
  vec2 ip = floor(p / cell);
  float prob = 0.45 * uFibres;
  for (int j = -1; j <= 1; j++)
  for (int i = -1; i <= 1; i++) {
    vec2 id = ip + vec2(float(i), float(j));
    vec2 k = id + SO + 900.0;
    if (hash12(k * 1.37) > prob) continue;
    vec2 a = (id + hash22(k + 3.0)) * cell;
    float an = hash12(k + 7.0) * 6.28318;
    float seg = (5.0 + 18.0 * hash12(k + 9.0)) * uSpeckSize / 6.0;
    float bend = (hash12(k + 13.0) - 0.5) * 0.12;
    float md = 1e3;
    for (int s = 0; s < 6; s++) {
      vec2 b = a + vec2(cos(an), sin(an)) * seg;
      md = min(md, sdSeg(p, a, b));
      a = b;
      an += bend * seg;
    }
    float cov = clamp(1.0 - md, 0.0, 1.0) * (0.25 + 0.5 * hash12(k + 27.0));
    float tone = hash12(k + 31.0) < uColour2Share ? 0.85 : 0.1;
    if (cov > inc.cover) {
      inc.cover = cov;
      inc.tone = tone;
      inc.bury = 0.0;
      inc.lift = cov;
    }
  }
}

// long hairs: curled, sometimes kinked, thin at both ends, pale or dark, lying on the sheet or in it
void strands(vec2 p, inout Strand found) {
  float blur = 1.4 * PX;
  vec2 ip = floor(p / STRAND_CELL);
  for (int j = -1; j <= 1; j++)
  for (int i = -1; i <= 1; i++)
  for (int n = 0; n < 2; n++) {
    vec2 id = ip + vec2(float(i), float(j));
    vec2 k = id + SO + 1300.0 + 211.0 * float(n);
    if (hash12(k * 1.37) > 0.5 * uStrands) continue;
    vec2 a = (id + hash22(k + 3.0)) * STRAND_CELL;
    vec2 shape = hash22(k + 7.0);
    float an = 1.5708 + (shape.x - 0.5) * 6.28318 * (1.0 - 0.7 * uDirection);
    float seg = min(7.0 + 34.0 * shape.y * shape.y, STRAND_CELL - 4.0) / float(LINKS);
    vec2 bent = hash22(k + 13.0);
    float curl = (bent.x - 0.5) * 0.24 * uStrandCurl;
    int kink = int(bent.y * 16.0);
    float snap = (hash12(k + 19.0) - 0.5) * 2.4 * uStrandCurl;
    float md = 1e3;
    float along = 0.0;
    for (int s = 0; s < LINKS; s++) {
      vec2 b = a + vec2(cos(an), sin(an)) * seg;
      vec2 pa = p - a, ba = b - a;
      float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
      float away = length(pa - ba * h);
      if (away < md) {
        md = away;
        along = (float(s) + h) / float(LINKS);
      }
      a = b;
      vec2 sway = hash22(k + 41.0 + float(s));
      an += seg * curl * (0.2 + 1.6 * sway.x) + 0.25 * uStrandCurl * (sway.y - 0.5) + (s == kink ? snap : 0.0);
    }
    vec2 body = hash22(k + 23.0);
    vec2 kind = hash22(k + 29.0);
    float taper = pow(min(1.0, 4.0 * min(along, 1.0 - along)), 0.6);
    float wide = (0.1 + 0.3 * body.x * body.x) * taper;
    float cov = clamp((wide - md) / blur + 0.5, 0.0, 1.0) - clamp((-wide - md) / blur + 0.5, 0.0, 1.0);
    bool pale = kind.x < uPaleStrands;
    cov *= pale ? 0.35 + 0.5 * body.y : 0.3 + 0.6 * body.y;
    if (cov > found.cover) {
      float proud = step(0.45, hash12(k + 37.0));
      found = Strand(cov, kind.y < uColour2Share ? 0.85 : 0.1, pale ? 1.0 : 0.0, cov * proud);
    }
  }
}

float felt(vec2 p) {
  float across = max(0.7, 1.6 * PX);
  float sum = 0.0;
  for (int i = 0; i < 4; i++) {
    float turn = 1.5708 + (float(i) - 1.5) * 0.785 * (1.0 - 0.7 * uDirection);
    vec2 lay = vec2(cos(turn), sin(turn));
    vec2 q = vec2(dot(p, lay) / (5.0 * across), dot(p, vec2(-lay.y, lay.x)) / across);
    sum += vnoise(q + SO * (1.3 + float(i))) - 0.5;
  }
  return 0.5 * sum;
}

Sheet field(vec2 p) {
  float s = uGrainScale;
  vec2 pg = p * vec2(1.0 + 0.45 * uDirection, 1.0 - 0.15 * uDirection);
  float g = (fbm(pg / (5.0 * s) + SO) - 0.5) * 0.5
          + (vnoise(pg / (1.6 * s) + SO * 1.7) - 0.5) * 0.25
          + (vnoise(pg + SO * 2.3) - 0.5) * 0.12;
  Sheet sheet;
  sheet.cloud = 0.0;
  sheet.nap = 0.0;
  if (uFormation > 0.0) {
    sheet.cloud = fbm(p / 24.0 + SO * 0.5) - 0.5 + 0.5 * (vnoise(p / 7.0 + SO * 1.1) - 0.5);
    g = g * (1.0 - 0.6 * uFormation * sheet.cloud) + 0.5 * uFormation * sheet.cloud;
  }
  if (uFelt > 0.0) {
    sheet.nap = felt(p);
    g += 0.22 * uFelt * sheet.nap;
  }
  Inclusions inc = Inclusions(0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
  flecks(p, 8.0, 0.224 * uSpecks, 0.35, 3.15, 6.0, 0.30, 1.00, 0.0, inc);
  flecks(p, 3.0, 0.036 * uSpecks, 0.55, 0.55, 1.0, 0.12, 0.47, 500.0, inc);
  if (uDust > 0.0) flecks(p, 2.0, 0.05 * uDust, 0.3, 0.3, 1.0, 0.1, 0.4, 700.0, inc);
  fibres(p, inc);
  Strand strand = Strand(0.0, 0.0, 0.0, 0.0);
  if (uStrands > 0.0) strands(p, strand);
  sheet.specks = inc;
  sheet.strand = strand;
  sheet.height = g * uGrainDepth * 0.7 + inc.lift * uSpeckRelief * 0.9
               + strand.lift * uStrandRelief * 0.9;
  return sheet;
}

Relief reliefAt(vec2 at, float flat_) {
  SO = vec2(uSeedAcross, uSeedDown);
  LEE = vec2(-cos(radians(uLightAngle)), sin(radians(uLightAngle)));
  vec2 frag = vec2(gl_FragCoord.x, uGrid.y - gl_FragCoord.y);
  float k = uUnits / uGrid.x;
  PX = k;
  vec2 p = frag * k;

  float e = max(k, 0.35);
  Sheet here = field(p);
  float hx = field(p + vec2(e, 0.0)).height;
  float hy = field(p + vec2(0.0, e)).height;
  float mott = (fbm(p / 110.0 + SO * 0.3) - 0.5) * 2.4
             + (fbm(p / (40.0 * uGrainScale) + SO * 0.7) - 0.5) * 0.25;

  Inclusions specks = here.specks;
  Strand strand = here.strand;
  vec3 col = uColour * (1.0 + mott * uMottling * 0.2 + 0.05 * uFormation * here.cloud + 0.03 * uFelt * here.nap);
  vec3 bit = mix(uSpeckColour, uFleckColour, specks.tone);
  col *= mix(vec3(1.0), 0.45 + 0.55 * bit / max(max(bit.r, bit.g), max(bit.b, 1e-3)), 0.5 * specks.stain);
  col *= 1.0 - 0.3 * specks.shadow * (1.0 - specks.cover);
  vec3 veil = 0.93 * mix(col, vec3(dot(col, LUMA)), 0.45);
  col = mix(col, mix(bit, veil, 0.6 * specks.bury), specks.cover);
  vec3 dark = mix(mix(uSpeckColour, uFleckColour, strand.tone), col, 0.25);
  col = mix(col, strand.pale > 0.5 ? mix(col, vec3(1.0), 0.6) : dark, strand.cover * (1.0 - uFaintStrands));

  float grainy = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 fixed_ = floor(clamp(col, 0.0, 1.0) * 255.0 + 0.5 + 0.98 * (grainy - 0.5));

  Relief relief;
  relief.slope = (1.0 - PRESSED_FLAT * flat_) * vec2(hx - here.height, hy - here.height) / e;
  relief.marks = vec4(fixed_ / 255.0, 1.0);
  relief.tones = vec2(0.0);
  return relief;
}
`;
