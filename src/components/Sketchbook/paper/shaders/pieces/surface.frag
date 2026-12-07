uniform sampler2D uRelief;
uniform sampler2D uSheet;
uniform vec2 uLight;

struct Surface {
  vec3 sheet;
  vec2 slope;
  float high;
  float pale;
  float shade;
};

Surface surfaceAt(ivec2 at) {
  ivec2 size = textureSize(uRelief, 0);
  ivec2 wrapped = ((at % size) + size) % size;
  vec4 form = texelFetch(uRelief, wrapped, 0);
  vec2 slope = (form.xy - 0.5) * 2.0;
  return Surface(
    texelFetch(uSheet, wrapped, 0).rgb,
    slope,
    form.z * 2.0 - 1.0,
    form.a,
    1.0 - dot(slope, uLight)
  );
}
