#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uTheme;
out vec4 outColor;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = hash(i), b = hash(i + vec2(1, 0)), c = hash(i + vec2(0, 1)), d = hash(i + vec2(1, 1));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
const mat2 R = mat2(1.6, 1.2, -1.2, 1.6);
float fbm(vec2 p, int oct) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 8; i++) { if (i >= oct) break; s += a * noise(p); p = R * p + 1.7; a *= 0.5; }
  return s;
}
float billow(vec2 p, int oct) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 8; i++) { if (i >= oct) break; s += a * (1.0 - abs(noise(p) * 2.0 - 1.0)); p = R * p + 3.1; a *= 0.5; }
  return s;
}

float uCov;
vec2 gWind;

float density(vec2 p, int oct) {
  vec2 q = p + gWind;
  vec2 warp = vec2(fbm(q * 0.45 + 2.0, 3), fbm(q * 0.45 + 7.3, 3)) - 0.5;
  q += warp * 0.55;
  float shape = fbm(q * 0.55, 4);
  float puff = billow(q * 1.5 + gWind * 0.6, oct);
  float soft = fbm(q * 3.1 - gWind, 3);
  float d = shape * 1.2 + (puff - 0.55) * 0.26 + (soft - 0.5) * 0.10 - uCov;
  return smoothstep(0.0, 0.42, d);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float aspect = uRes.x / uRes.y;
  float elev = 0.45 + uv.y * 0.85;
  vec2 p = vec2((uv.x - 0.5) * aspect / elev, 1.0 / elev) * vec2(1.6, 2.4) + uTheme * vec2(17.3, 5.1);
  float t = uTime;
  gWind = vec2(t * 0.045, t * 0.008);

  vec3 col;
  if (uTheme < 0.5) {
    uCov = 0.30 + 0.24 * (uv.x * 0.7 + uv.y * 0.5 - 0.3);
    float d = density(p, 5);
    vec2 L = normalize(vec2(-0.9, -0.6)) * 0.05;
    float acc = 0.0;
    for (int i = 1; i <= 5; i++) acc += density(p + L * float(i), 4);
    float trans = exp(-acc * 0.35);
    float glow = smoothstep(1.45, 0.0, length((uv - vec2(0.15, 0.05)) * vec2(1.0, 1.3)));
    vec3 sky = mix(vec3(0.030, 0.060, 0.070), vec3(0.010, 0.022, 0.027), uv.y);
    sky = mix(sky, vec3(0.06, 0.12, 0.13), glow * 0.5);
    vec3 base = vec3(0.045, 0.085, 0.098);
    vec3 lit = vec3(0.44, 0.64, 0.68);
    vec3 cloud = mix(base, lit, pow(trans, 1.2) * (0.55 + 0.8 * glow));
    cloud += vec3(0.10, 0.17, 0.18) * pow(1.0 - d, 3.0) * trans * glow;
    col = mix(sky, cloud, smoothstep(0.0, 0.6, d));
    col *= 0.78 + 0.22 * smoothstep(1.3, 0.2, uv.x * 0.7 + uv.y);
    vec2 v = uv - 0.5;
    col *= 1.0 - 0.6 * dot(v, v);
  } else {
    uCov = 0.47 + 0.30 * (uv.x - 0.4) + 0.05 * (uv.y - 0.5);
    float d = density(p, 5);
    vec2 L = normalize(vec2(-0.7, 0.8)) * 0.045;
    float acc = 0.0;
    for (int i = 1; i <= 5; i++) acc += density(p + L * float(i), 4);
    float trans = exp(-acc * 0.28);
    vec3 zenith = vec3(0.07, 0.17, 0.86);
    vec3 horizon = vec3(0.58, 0.74, 0.99);
    float g = smoothstep(-0.15, 1.05, uv.x * 0.75 + uv.y * 0.45);
    float sunGlow = exp(-3.0 * length((uv - vec2(-0.05, 1.05)) * vec2(1.0, 1.2)));
    vec3 sky = mix(horizon, zenith, g);
    sky = mix(sky, vec3(0.88, 0.93, 1.0), sunGlow * 0.55);
    float deep = smoothstep(0.45, 0.0, length((uv - vec2(0.85, 0.12)) * vec2(1.0, 1.5)));
    sky = mix(sky, vec3(0.03, 0.08, 0.62), deep * 0.8);
    vec3 shadow = mix(vec3(0.62, 0.69, 0.86), sky, 0.2);
    vec3 sun = vec3(1.0, 0.995, 0.98);
    vec3 cloud = mix(shadow, sun, smoothstep(0.05, 0.75, trans));
    cloud += vec3(0.10) * pow(1.0 - d, 3.0) * (0.4 + sunGlow);
    cloud = mix(cloud, sky, 0.18 * (1.0 - uv.y));
    float a = smoothstep(0.0, 0.55, d);
    col = mix(sky, cloud, a);
    col = mix(col, vec3(0.85, 0.90, 1.0), 0.12 * (1.0 - uv.x) * (1.0 - uv.y));
    col = min(col, vec3(1.0));
  }
  float Lum = dot(col, vec3(0.299, 0.587, 0.114));
  outColor = vec4(col, Lum * Lum);
}
