uint mixed(uint v) {
  v ^= v >> 16;
  v *= 0x7feb352du;
  v ^= v >> 15;
  v *= 0x846ca68bu;
  v ^= v >> 16;
  return v;
}

uint seeded(ivec2 cell) {
  return mixed(uint(cell.x) * 0x9e3779b9u + uint(cell.y) * 0x85ebca6bu);
}

vec2 rand2(ivec2 cell) {
  uint h = seeded(cell);
  return vec2(h & 0xffffu, h >> 16) / 65535.0;
}

vec2 drift(vec2 p) {
  ivec2 cell = ivec2(floor(p));
  vec2 f = p - vec2(cell);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 top = mix(rand2(cell), rand2(cell + ivec2(1, 0)), u.x);
  vec2 bottom = mix(rand2(cell + ivec2(0, 1)), rand2(cell + ivec2(1, 1)), u.x);
  return mix(top, bottom, u.y) * 2.0 - 1.0;
}
