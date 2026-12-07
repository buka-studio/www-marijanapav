export const LEATHER_RELIEF = /* glsl */ `
uniform vec3 uBoard;
uniform float uGrain;
uniform float uRelief;
uniform float uCreases;
uniform float uWrinkles;
uniform float uPores;
uniform float uRoughness;
uniform float uMottle;
uniform float uPebble;
uniform float uCreaseWidth;

const float JITTER = 0.8;
const float OVER = 0.62;
const float VARIED = 0.28;
const float ROUNDED = 12.0;
const float CREASE_DEPTH = 0.026;
const float SHOULDER = 0.32;
const float TILT = 0.02;
const mat2 TURN = mat2(0.9, 0.436, -0.436, 0.9);
const mat2 LAY = mat2(0.973, -0.074, -0.074, 0.796);

struct Cell {
  float edge;
  vec2 rise;
  vec2 site;
  vec2 mark;
};

Cell cellAt(vec2 q) {
  ivec2 base = ivec2(floor(q));
  vec2 f = q - vec2(base);
  vec4 sites[9];
  float nearest = 9.0;
  int mine = 4;
  for (int k = 0; k < 9; k++) {
    ivec2 to = ivec2(k % 3, k / 3) - 1;
    uint h = seeded(base + to);
    vec2 spot = vec2(h & 0x3ffu, (h >> 10) & 0x3ffu) / 1023.0;
    float tight = 1.0 / mix(1.0 - VARIED, 1.0 + VARIED, float(h >> 20) / 4095.0);
    vec2 site = vec2(to) + mix(vec2(0.5), spot, JITTER) - f;
    float away = max(length(site) * tight, 1e-3);
    sites[k] = vec4(site, tight, away);
    if (away < nearest) {
      nearest = away;
      mine = k;
    }
  }
  vec4 own = sites[mine];
  vec2 pull = own.xy * (own.z * own.z / own.w);
  float soft = 0.0;
  vec2 lean = vec2(0.0);
  for (int k = 0; k < 9; k++) {
    if (k == mine) continue;
    vec4 other = sites[k];
    vec2 apart = other.xy * (other.z * other.z / other.w) - pull;
    float span = inversesqrt(dot(apart, apart));
    float weight = exp(-ROUNDED * (other.w - own.w) * span);
    soft += weight;
    lean += weight * span * apart;
  }
  Cell cell;
  cell.edge = max(-log(soft) / ROUNDED, 0.0);
  cell.rise = -lean / soft;
  cell.site = own.xy;
  cell.mark = rand2(base + ivec2(mine % 3, mine / 3) - 1 + ivec2(57, 113));
  return cell;
}

float pits(vec2 q) {
  ivec2 cell = ivec2(floor(q));
  vec2 f = q - vec2(cell);
  uint h = mixed(seeded(cell) + 77u);
  vec2 spot = 0.15 + 0.7 * vec2(h & 0xffu, (h >> 8) & 0xffu) / 255.0;
  float there = step(0.7, float((h >> 16) & 0xffu) / 255.0);
  float wide = 0.1 + 0.07 * float(h >> 24) / 255.0;
  vec2 off = f - spot;
  return there * exp(-dot(off, off) / (wide * wide));
}

vec2 pillow(float edge, float wide) {
  float short_ = 1.0 - min(edge / wide, 1.0);
  return vec2(1.0 - short_ * short_, 2.0 * short_ / wide);
}

vec2 blunted(float edge, float blunt) {
  float round_ = sqrt(edge * edge + blunt * blunt);
  return vec2(round_ - blunt, edge / round_);
}

vec3 surface(vec2 q, float fine, vec2 slow, out vec4 marks) {
  float blunt = 0.01 + 0.5 * fine;
  float thin = 0.015 + 0.5 * fine;
  float wide = max(uCreaseWidth, 1.2 * fine);
  Cell cell = cellAt(q);
  Cell over = cellAt(TURN * q * OVER + 17.0);
  vec2 edge1 = blunted(cell.edge, blunt);
  vec2 edge2 = blunted(over.edge / OVER, blunt);
  vec2 rise1 = edge1.y * cell.rise;
  vec2 rise2 = edge2.y * (over.rise * TURN);
  float deep1 = (0.3 + 0.7 * slow.x) * uCreases;
  float deep2 = 0.75 * (0.1 + 0.9 * slow.y * (1.0 - 0.4 * slow.x)) * uWrinkles;
  vec2 cut1 = pillow(edge1.x, wide);
  vec2 cut2 = pillow(edge2.x, wide);
  float firm1 = max(deep1, 0.2);
  float firm2 = max(deep2, 0.2);
  bool first = edge1.x * firm2 < edge2.x * firm1;
  vec2 land = pillow(first ? edge1.x / firm1 : edge2.x / firm2, SHOULDER);
  vec2 landRise = land.y * (first ? rise1 / firm1 : rise2 / firm2);
  float tilt = dot(cell.mark - 0.5, cell.site) + dot(over.mark - 0.5, over.site);
  vec2 tiltRise = -(cell.mark - 0.5) - OVER * ((over.mark - 0.5) * TURN);

  float height = -CREASE_DEPTH * (deep1 * (1.0 - cut1.x) + deep2 * (1.0 - cut2.x));
  height += (uPebble - TILT * tilt) * land.x;
  vec2 rise = CREASE_DEPTH * (deep1 * cut1.y * rise1 + deep2 * cut2.y * rise2);
  rise += (uPebble - TILT * tilt) * landRise - TILT * land.x * tiltRise;

  float crease = max(deep1 * exp(-edge1.x / thin), deep2 * exp(-edge2.x / thin));
  float groove = max(deep1 * (1.0 - cut1.x), deep2 * (1.0 - cut2.x));
  float open = 1.0 - smoothstep(0.09, 0.2, fine);
  float pore = open * uPores * pits(TURN * q * 2.3 + 7.0) * land.x;

  marks = vec4(min(crease, 1.0), pore, groove, cell.mark.y + over.mark.y - 1.0);
  return vec3(height, rise);
}

Relief reliefAt(vec2 at, float flat_) {
  vec2 p = at * uGrain;
  float fine = max(fwidth(p.x), fwidth(p.y));

  vec2 flow = drift(p * 0.06);
  vec2 sway = drift(p * 0.27 + 40.0);
  vec2 q = LAY * p + 1.2 * flow + 0.15 * sway;
  vec2 slow = smoothstep(0.15, 0.85, drift(p * 0.8 + 90.0) * 0.5 + 0.5);
  float chain = 1.0 - smoothstep(0.0, 0.3, abs(sway.y));
  slow.x = max(chain, 0.75 * slow.x);
  vec2 hue = vec2(flow.x - flow.y, flow.x + flow.y) * 0.7;
  vec2 blotch = sway.yx;
  vec2 speck = drift(p * 4.3 + 61.0);

  vec4 marks;
  vec2 slope = uRelief * (surface(q, fine, slow, marks).yz * LAY);
  float grit = 1.0 - smoothstep(0.08, 0.25, fine);
  slope += uRelief * 0.1 * grit * speck;
  float grained = (1.0 - 0.9 * flat_) * (1.0 - smoothstep(0.22, 0.55, fine));
  marks *= grained;
  float odd = marks.w;

  float crease = clamp(marks.x, 0.0, 1.0);
  float rough = uRoughness * (1.0 + 0.16 * blotch.y + 0.1 * speck.x);
  rough *= 1.0 + 0.3 * crease + 0.18 * odd;
  rough = rough * (1.0 - 0.3 * flat_) + 0.6 * smoothstep(0.1, 0.5, fine);
  float stain = uMottle * (1.0 - 0.6 * sqrt(dot(decoded(uBoard), LUMA)));
  float mottle = stain * (0.04 * hue.x + 0.05 * blotch.x + 0.03 * speck.y + 0.05 * odd);

  Relief relief;
  relief.slope = slope * grained;
  relief.marks = vec4(crease, clamp(marks.yz, 0.0, 1.0), clamp(rough, 0.16, 1.0));
  relief.tones = 2.0 * vec2(mottle, stain * 0.12 * hue.y);
  return relief;
}
`;
