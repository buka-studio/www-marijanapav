vec2 planeUv(int columns) {
  int corner = gl_VertexID % 6;
  float right = float(corner == 2 || corner >= 4);
  float top = float(corner == 0 || corner == 2 || corner == 5);

  return vec2((float(gl_VertexID / 6) + right) / float(columns), top);
}
