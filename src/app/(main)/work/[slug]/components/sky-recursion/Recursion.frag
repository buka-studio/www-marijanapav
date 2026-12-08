#version 300 es
precision highp float;
uniform sampler2D uImg;
uniform vec2 uRes;
uniform vec2 uTexRes;
uniform float uS;
uniform float uTheme;
uniform float uDpr;
uniform float uTime;
uniform vec3 uLineCol;
out vec4 outColor;

float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer8(vec2 a) { return bayer2(0.25 * a) * 0.0625 + bayer2(0.5 * a) * 0.25 + bayer2(a); }

float normL(float L) {
  return uTheme < 0.5 ? clamp((L - 0.03) / 0.30, 0.0, 1.0) : clamp((L - 0.20) / 0.80, 0.0, 1.0);
}
vec3 palette(float x) {
  if (uTheme < 0.5) {
    vec3 a = vec3(0.020, 0.065, 0.080), b = vec3(0.050, 0.170, 0.200), c = vec3(0.190, 0.560, 0.500), d = vec3(0.400, 0.900, 0.760);
    return x < 0.40 ? mix(a, b, x / 0.40) : x < 0.75 ? mix(b, c, (x - 0.40) / 0.35) : mix(c, d, (x - 0.75) / 0.25);
  }
  vec3 a = vec3(0.090, 0.150, 0.560), b = vec3(0.200, 0.320, 0.860), c = vec3(0.560, 0.650, 0.970), d = vec3(1.0, 1.0, 1.0);
  return x < 0.40 ? mix(a, b, x / 0.40) : x < 0.75 ? mix(b, c, (x - 0.40) / 0.35) : mix(c, d, (x - 0.75) / 0.25);
}

const int NSEED = 6;
bool covered(vec2 c, vec2 cell, float level) {
  vec2 seeds[NSEED] = vec2[NSEED](vec2(0.0, 0.0), vec2(1.0, 1.0), vec2(0.96, 0.04),
                                  vec2(0.05, 0.92), vec2(0.58, 0.46), vec2(0.28, 0.62));
  float starts[NSEED] = float[NSEED](0.04, 0.10, 0.18, 0.26, 0.14, 0.34);
  float aspect = uRes.x / uRes.y;
  float jitter = (hash(cell * 1.91 + level * 17.3 + uTheme * 31.7) - 0.5) * 0.32;
  float full = smoothstep(0.82, 1.0, uS) * 3.0;
  for (int k = 0; k < NSEED; k++) {
    vec2 sp = seeds[k];
    if (uTheme > 0.5) sp.x = 1.0 - sp.x;
    float r = max(0.0, uS - starts[k]) * 1.25 + full;
    vec2 d = (c - sp) * vec2(aspect, 1.0);
    if (length(d) + jitter < r) return true;
  }
  return false;
}

int presentMask(vec2 p) {
  if (p.x < 0.0 || p.y < 0.0 || p.x >= uRes.x || p.y >= uRes.y) return 0;
  float px = max(1.0, floor(uDpr + 0.5));
  float size = uRes.y * 0.5;
  int mask = 0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    vec2 cell = floor(p / size);
    vec2 c = (cell + 0.5) * size / uRes;
    if (i >= 1 && covered(c, cell, fi)) mask |= (1 << i);
    if (i == 5 || size < 8.0 * px) break;
    float h = hash(cell * 1.37 + fi * 11.3 + uTheme * 7.1);
    float pSub = i == 0 ? 1.0 : (i == 1 ? 0.6 : 0.45);
    if (h > pSub) break;
    size *= 0.5;
  }
  return mask;
}

float gridLine(vec2 fc, float px) {
  if (uS < 0.02) return 0.0;
  int mC = presentMask(fc);
  int mL = presentMask(fc - vec2(px, 0.0));
  int mB = presentMask(fc - vec2(0.0, px));
  int mD = presentMask(fc - vec2(px, px));
  float lw = max(1.0, floor(px * 0.5));
  bool atRight = fc.x >= uRes.x - lw;
  bool atTop = fc.y >= uRes.y - lw;
  float size = uRes.y * 0.5;
  for (int i = 0; i < 9; i++) {
    int bit = 1 << i;
    vec2 lp = fc - floor(fc / size) * size;
    bool onV = lp.x < lw, onH = lp.y < lw;
    bool c = (mC & bit) != 0, l = (mL & bit) != 0, b = (mB & bit) != 0, d = (mD & bit) != 0;
    if ((onV && (c || l)) || (onH && (c || b)) || (onV && onH && d)) return 1.0;
    if ((atRight || atTop) && c) return 1.0;
    size *= 0.5;
  }
  return 0.0;
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 uv = fc / uRes;
  float s = uS;
  float px = max(1.0, floor(uDpr + 0.5));
  vec2 gp = floor(fc / px);

  vec3 img = texture(uImg, uv).rgb;
  float L = lum(img);
  float Ln = normL(L);

  float grain = hash(gp + 17.0);
  vec3 col = img + (grain - 0.5) * 0.045;

  vec3 lineCol = uLineCol;
  float lineOn = gridLine(fc, px);
  col = mix(col, lineCol, lineOn * min(1.0, px * 0.5));

  outColor = vec4(col, 1.0);
}
