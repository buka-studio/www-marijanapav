vec2 halved(float value) {
  float whole = floor(clamp(value / STEEPEST * 0.5 + 0.5, 0.0, 1.0) * 65535.0 + 0.5);
  float high = floor(whole / 256.0);
  return vec2(high, whole - high * 256.0) / 255.0;
}

float either(float value) {
  return (clamp(value, -1.0, 1.0) * 127.0 + 128.0) / 255.0;
}
