export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const inOutCubic = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
export const inOutSine = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

// where a start of steady quickening meets inOutCubic's landing at one speed: m^3 - 3m + 3/2 = 0
const MEETS = 2 * Math.cos((Math.acos(-0.75) + 4 * Math.PI) / 3);
const QUICKENS = (6 * (1 - MEETS) ** 2) / MEETS;

// off from the first frame, and down as inOutCubic comes down
export const promptInOutCubic = (t: number) =>
  t < MEETS ? QUICKENS * t ** 2 : 1 - (-2 * t + 2) ** 3 / 2;
