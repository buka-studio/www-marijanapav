uniform float uAmbient;

const float PI = 3.141592653589793;
const float F0 = 0.045;
const float SKY = 0.16;

float ggx(float nh, float a) {
  float a2 = a * a;
  float d = nh * nh * (a2 - 1.0) + 1.0;
  return a2 / (PI * d * d);
}

float seen(float nl, float nv, float a) {
  float a2 = a * a;
  float v = nl * sqrt(nv * nv * (1.0 - a2) + a2);
  float l = nv * sqrt(nl * nl * (1.0 - a2) + a2);
  return 0.5 / max(v + l, 1e-4);
}

float gleam(vec3 n, vec3 l, vec3 v, float rough) {
  vec3 h = normalize(l + v);
  float nl = max(dot(n, l), 0.0);
  float nv = max(dot(n, v), 1e-3);
  float nh = max(dot(n, h), 0.0);
  float vh = max(dot(v, h), 0.0);
  float fresnel = F0 + (1.0 - F0) * pow(1.0 - vh, 5.0);
  float wide = min(rough * 1.3, 0.95);
  float tight = rough * 0.7;
  wide *= wide;
  tight *= tight;
  float lobes = ggx(nh, wide) * seen(nl, nv, wide) + 0.3 * ggx(nh, tight) * seen(nl, nv, tight);
  return lobes * fresnel * nl;
}

float keyed(vec3 l, float pale) {
  return (1.0 - uAmbient - 0.2 * pale) / max(l.z, 0.2);
}
