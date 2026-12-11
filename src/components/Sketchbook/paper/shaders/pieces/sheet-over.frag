uniform sampler2D uPaperRelief;
uniform sampler2D uPaperSheet;
uniform vec2 uPaperLight;
uniform vec3 uPaperTone;
uniform float uPaperBite;
uniform float uPaperShown;
uniform float uPaperSwatch;

const float PAPER_SKIP = 0.1;
const float PAPER_RESIST = 0.3;

vec3 paperOver(vec3 page, vec2 at) {
  if (uPaperShown <= 0.0) return page;
  vec2 where = at / uPaperSwatch;
  vec4 form = texture(uPaperRelief, where);
  vec3 sheet = texture(uPaperSheet, where).rgb;
  float shade = 1.0 - dot((form.xy - 0.5) * 2.0, uPaperLight);
  float bare = uPaperBite * (PAPER_SKIP * clamp(1.0 - 2.0 * form.z, 0.0, 1.0) + PAPER_RESIST * form.a);
  vec3 inked = mix(page * uPaperTone, vec3(1.0), bare);
  return mix(page, sheet * shade * inked, uPaperShown);
}
