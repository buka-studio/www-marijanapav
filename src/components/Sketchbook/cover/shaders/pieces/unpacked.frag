float whole(vec2 halves) {
  float joined = dot(floor(halves * 255.0 + 0.5), vec2(256.0, 1.0));
  return (joined / 65535.0 * 2.0 - 1.0) * STEEPEST;
}

float either(float byte) {
  return (byte * 255.0 - 128.0) / 127.0;
}

// x: how deep in the letter, y: how much of it the wall shades, z: ink
vec3 dentAt(vec2 uv, float near, vec2 toLight) {
  if (near <= 0.0) return vec3(0.0);
  float bevel = bevelled();
  float lod = log2(max(bevel * 0.5, 1.0));
  vec2 reach = normalize(toLight + 1e-5) * bevel / uGrid;
  float lee = 0.5 * (pressed(uv + 1.3 * reach, lod) + pressed(uv + 2.6 * reach, lod + 0.7));
  return vec3(smoothstep(SUNK_FROM, SUNK_TO, near), max(near - lee, 0.0), uInk * pressed(uv, 0.0));
}
