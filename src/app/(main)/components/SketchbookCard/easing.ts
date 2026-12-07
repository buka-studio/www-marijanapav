export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const inOutCubic = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
export const inOutSine = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;
