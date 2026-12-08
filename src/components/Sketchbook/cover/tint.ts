import { srgb } from './colour';
import type { PulpTones } from './pulp';

// its accent is any css colour: other than hex, only in a browser
export type Theme = { accent: string; dark: boolean };

export type Tint = {
  tint: number;
  saturation: number;
  neutral: number;
  darkSheet: number;
  darkSpecks: number;
  darkStrands: number;
};

export const tintDefaults: Tint = {
  tint: 1,
  saturation: 1.35,
  neutral: 0.3,
  darkSheet: 0.3,
  darkSpecks: 0.3,
  darkStrands: 0.4,
};

type Lch = { l: number; c: number; h: number };
type Rgb = [number, number, number];

const GREY = 0.012;
const VIVID = 0.04;
const TURN = Math.PI * 2;

function linear(colour: string): Rgb {
  const [r, g, b] = srgb(colour).map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return [r!, g!, b!];
}

function lch(colour: string): Lch {
  const [r, g, b] = linear(colour);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const b2 = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    c: Math.hypot(a, b2),
    h: Math.atan2(b2, a),
  };
}

function rgb({ l, c, h }: Lch): Rgb {
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const l3 = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m3 = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s3 = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
    -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
    -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3,
  ];
}

const shown = (colour: Rgb) => colour.every((c) => c >= -1e-4 && c <= 1 + 1e-4);

function hex(colour: Lch) {
  let most = colour.c;
  let least = 0;
  let fitted = rgb(colour);
  for (let pass = 0; pass < 14 && !shown(fitted); pass++) {
    const c = (most + least) / 2;
    const tried = rgb({ ...colour, c });
    if (shown(tried)) least = c;
    else most = c;
    fitted = rgb({ ...colour, c: least });
  }
  const byte = (c: number) => {
    const clamped = Math.min(1, Math.max(0, c));
    const encoded = clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * clamped ** (1 / 2.4) - 0.055;
    return Math.round(encoded * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${fitted.map(byte).join('')}`;
}

// the base pulp turned to the theme's hue: lightness and how the colours sit to each other stay.
// a grey theme only keeps a little of the pulp's own warmth.
// a dark theme gets a dark sheet with pale inclusions
export function themed(base: PulpTones, theme: Theme, tint: Tint = tintDefaults): PulpTones {
  const accent = lch(theme.accent);
  const sheet = lch(base.colour);
  const pull = tint.tint * Math.min(1, Math.max(0, (accent.c - GREY) / (VIVID - GREY)));
  const rich = tint.neutral + (tint.saturation - tint.neutral) * pull;
  if (!theme.dark && pull === 0 && rich === 1) return base;

  const apart = ((((accent.h - sheet.h) % TURN) + TURN * 1.5) % TURN) - Math.PI;
  const turn = apart * pull;
  const turned = (hexed: string, lit?: (colour: Lch) => number) => {
    const colour = lch(hexed);
    return hex({ l: lit ? lit(colour) : colour.l, c: colour.c * rich, h: colour.h + turn });
  };
  if (!theme.dark) {
    return {
      colour: turned(base.colour),
      speckColour: turned(base.speckColour),
      fleckColour: turned(base.fleckColour),
      paleStrandColour: base.paleStrandColour,
      inkColour: turned(base.inkColour),
    };
  }
  const night = tint.darkSheet;
  return {
    colour: turned(base.colour, () => night),
    speckColour: turned(base.speckColour, () => night + tint.darkSpecks),
    fleckColour: turned(
      base.fleckColour,
      (fleck) => night + tint.darkSpecks + 0.5 * (fleck.l - 0.4),
    ),
    paleStrandColour: turned(base.paleStrandColour, () => night + tint.darkStrands),
    inkColour: turned(base.inkColour, (ink) => (night * ink.l) / sheet.l),
  };
}
