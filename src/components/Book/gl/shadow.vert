#version 300 es
in vec2 aCorner;

uniform vec2 uOrigin;
uniform vec2 uUnit;

out vec2 vBook;

void main() {
  gl_Position = vec4(aCorner, 0.0, 1.0);
  vBook = (aCorner - uOrigin) / uUnit;
}
