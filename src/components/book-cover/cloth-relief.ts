export const CLOTH_RELIEF = /* glsl */ `
uniform vec3 uBoard;
uniform float uThreads;
uniform float uPicks;
uniform float uWarp;
uniform float uWeft;
uniform float uCrimp;
uniform float uRelief;
uniform float uSlub;
uniform float uWander;
uniform float uSize;
uniform float uTwist;
uniform float uFuzz;
uniform float uHeather;
uniform float uRoughness;

const float PI = 3.141592653589793;
const float NECK = 0.25;
const vec2 CRIMPED = vec2(0.5, 1.0);
const float SQUASH = 0.8;
const float SADDLE = 0.32;
const float CREST = 0.72;
const float PRESSED_FLAT = 0.72;
const float STEEP = 1.6;
const float LINT_CELL = 2.8;
const float LINT_THIN = 0.06;
const vec2 LIFT = vec2(0.21, 0.28);
const float TENT[3] = float[3](0.25, 0.5, 0.25);

struct Strand {
  float top;
  float tone;
  float fleck;
};

struct Woven {
  float height;
  float pit;
  float tone;
  float fleck;
};

vec2 run(int thread, float along) {
  float cell = floor(along);
  float f = along - cell;
  f = f * f * (3.0 - 2.0 * f);
  ivec2 key = ivec2(thread, int(cell));
  return mix(rand2(key), rand2(key + ivec2(0, 1)), f);
}

float joined(float a, float b, float blend) {
  float h = max(blend - abs(a - b), 0.0) / blend;
  return max(a, b) + 0.25 * blend * h * h;
}

Strand strand(float across, float along, float crimp, float stout, int set, float detail) {
  float base = floor(across);
  float side = across - base < 0.5 ? -1.0 : 1.0;
  Strand best = Strand(-9.0, 0.0, 0.0);
  for (int k = 0; k < 2; k++) {
    float index = base + float(k) * side;
    int thread = int(index) * 2 + set;
    vec2 own = rand2(ivec2(thread, 9173));
    vec2 slow = run(thread, along * 0.045 + own.x * 64.0);
    vec2 lump = run(thread + 40000, along * 0.15 + own.y * 64.0);
    vec2 quick = run(thread + 80000, along * 0.8 + own.x * 16.0);
    vec2 frayed = run(thread + 160000, along * 3.1 + own.y * 16.0) - 0.5;
    float slub = smoothstep(0.62, 0.95, lump.x);
    float astray = uWander * (0.3 * (own.x - 0.5) + 0.36 * (slow.x - 0.5)) + 0.05 * uFuzz * frayed.x;
    float thick = uSlub * (0.9 * (own.y - 0.5) + 0.8 * slub + 0.6 * (slow.y - 0.5) + 0.3 * (quick.x - 0.5));
    float swell = sin(PI * along);
    float necked = 1.0 - NECK * (1.0 - swell * swell);
    float girth = stout * (1.0 + thick + 0.12 * uFuzz * frayed.y) * necked;
    float t = (across - index - 0.5 - astray) / girth;
    float round_ = 1.0 - t * t;
    float parity = 1.0 - 2.0 * mod(index, 2.0);
    float taut = 1.0 + 0.35 * (lump.y - 0.5);
    float top = parity * crimp * taut * swell + SQUASH * girth * round_;
    float wound = 9.0 * asin(clamp(t, -1.0, 1.0)) + sign(crimp) * 10.0 * along;
    float ply = cos(wound + 6.283 * own.x + 4.0 * quick.y);
    top += detail * uTwist * 0.04 * girth * max(round_, 0.0) * ply;
    if (top > best.top) {
      float tone = (own.x - 0.5) + 0.8 * (slow.y - 0.5) + 0.5 * (quick.y - 0.5) + 0.4 * slub;
      float fleck = smoothstep(0.86, 0.98, run(thread + 120000, along * 0.5 + own.y * 32.0).x);
      best = Strand(top, tone, fleck);
    }
  }
  return best;
}

Woven woven(vec2 p, float detail, float level, float fillet) {
  Strand warp = strand(p.x, p.y, CRIMPED.x * uCrimp, uWarp, 0, detail);
  Strand weft = strand(p.y, p.x, -CRIMPED.y * uCrimp, uWeft, 1, detail);
  float over = max(warp.top, weft.top);
  float lead = clamp(0.5 + (warp.top - weft.top) / 0.1, 0.0, 1.0);
  Woven cloth;
  cloth.height = joined(joined(warp.top, weft.top, fillet), level, 2.0 * fillet);
  cloth.pit = clamp((0.6 * SADDLE - over) / 0.3, 0.0, 1.0);
  cloth.tone = mix(weft.tone, warp.tone, lead);
  cloth.fleck = mix(weft.fleck, warp.fleck, lead);
  return cloth;
}

float lint(vec2 p, float fine) {
  vec2 q = p / LINT_CELL;
  ivec2 base = ivec2(floor(q));
  float cover = 0.0;
  for (int k = 0; k < 9; k++) {
    ivec2 cell = base + ivec2(k % 3, k / 3) - 1;
    uint h = seeded(cell + ivec2(311, 733));
    if (float(h & 0xffu) / 255.0 > 0.2 * uFuzz) continue;
    vec2 spot = (vec2(cell) + vec2((h >> 8) & 0xffu, (h >> 16) & 0xffu) / 255.0) * LINT_CELL;
    float turn = float(h >> 24) / 255.0 * PI;
    vec2 shape = rand2(cell + ivec2(91, 17));
    vec2 along = vec2(cos(turn), sin(turn));
    vec2 from = p - spot;
    float x = dot(from, along);
    float y = dot(from, vec2(-along.y, along.x));
    float reach = 0.7 + 1.6 * shape.x;
    float curl = (shape.y - 0.5) * 0.7 / reach;
    float off = abs(y - curl * x * x) / sqrt(1.0 + 4.0 * curl * curl * x * x);
    float inside = clamp((LINT_THIN - off) / fine + 0.5, 0.0, 1.0);
    float beyond = clamp((-LINT_THIN - off) / fine + 0.5, 0.0, 1.0);
    cover = max(cover, (inside - beyond) * smoothstep(reach, reach - 0.5, abs(x)));
  }
  return cover;
}

Relief reliefAt(vec2 at, float flat_) {
  vec2 lay = uThreads * vec2(1.0, uPicks);
  float fine = uThreads / uGrid.x;
  vec2 bow = drift(at * 2.3 + 11.0);
  vec2 shear = drift(at * 8.0 + 47.0);
  vec2 cloud = drift(at * 5.0 + 83.0);
  vec2 p = at * lay + uWander * (0.8 * bow + 0.3 * shear);

  float detail = 1.0 - smoothstep(0.07, 0.2, fine);
  float shown = 1.0 - smoothstep(0.28, 0.52, fine);
  float level = mix(-0.3, 0.5, uSize) + 0.08 * cloud.x;
  float fillet = 0.03 + 0.16 * uSize;
  vec2 reach = mix(0.3, 0.75, smoothstep(0.12, 0.32, fine)) * fine * vec2(1.0, uPicks);

  vec2 slope = vec2(0.0);
  float pit = 0.0;
  float height = 0.0;
  float tone = 0.0;
  float fleck = 0.0;
  for (int k = 0; k < 9; k++) {
    ivec2 to = ivec2(k % 3, k / 3) - 1;
    Woven cloth = woven(p + vec2(to) * reach, detail, level, fillet);
    float weight = TENT[k % 3] * TENT[k / 3];
    slope += vec2(TENT[k / 3] * float(to.x), TENT[k % 3] * float(to.y)) * cloth.height;
    height += weight * cloth.height;
    pit += weight * cloth.pit;
    tone += weight * cloth.tone;
    fleck += weight * cloth.fleck;
  }
  slope *= vec2(1.0, uPicks) / (2.0 * reach);

  vec2 fibre = drift(p * min(7.0, 0.4 / fine) + 29.0);
  float hairs = uFuzz > 0.0 ? lint(p, fine) : 0.0;
  float kept = shown * (1.0 - PRESSED_FLAT * flat_);
  float open = 1.0 - 0.7 * uSize;
  float low = clamp((CREST - height) / 0.7, 0.0, 1.0);

  slope = uRelief * (slope + 0.12 * uFuzz * fibre);
  float rough = uRoughness * (1.0 + 0.15 * low + 0.08 * fibre.x) * (1.0 - 0.3 * flat_);
  float dark = 1.0 - sqrt(dot(decoded(uBoard), LUMA));
  float mottle = kept * (LIFT.x + LIFT.y * dark);
  mottle += uHeather * (shown * (0.11 * tone - 0.1 * fleck) + 0.02 * cloud.y + 0.012 * bow.x);
  mottle += uFuzz * 0.025 * fibre.y + hairs * (0.1 + 0.4 * dark);
  float tint = uHeather * (0.15 * shown * fleck + 0.04 * cloud.x);

  Relief relief;
  relief.slope = kept * slope * inversesqrt(1.0 + dot(slope, slope) / (STEEP * STEEP));
  relief.marks = vec4(kept * 0.6 * low * sqrt(low), kept * open * pit, kept * low, clamp(rough, 0.16, 1.0));
  relief.tones = 2.0 * vec2(mottle, tint);
  return relief;
}
`;
