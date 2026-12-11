#version 300 es
precision highp float;
precision highp int;

uniform sampler2D uFelt;

out vec4 relief;

#include "heights"

float heightAt(ivec2 at, ivec2 size) {
  vec4 felt = texelFetch(uFelt, ((at % size) + size) % size, 0);
  return ((felt.x * 65280.0 + felt.y * 255.0) / 65535.0 - 0.5) * SPAN;
}

void main() {
  ivec2 size = textureSize(uFelt, 0);
  ivec2 at = ivec2(gl_FragCoord.xy);
  float texels = min(float(size.x) / FINE, 2.0);
  vec2 rise = vec2(
    heightAt(at + ivec2(1, 0), size) - heightAt(at - ivec2(1, 0), size),
    heightAt(at - ivec2(0, 1), size) - heightAt(at + ivec2(0, 1), size)
  );
  relief = vec4(0.5 + 0.25 * rise * texels, texelFetch(uFelt, at, 0).zw);
}
