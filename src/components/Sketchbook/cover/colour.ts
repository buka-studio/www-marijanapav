export type Vec3 = [number, number, number];

const HEX = /^#[0-9a-f]{6}$/i;

let swatch: CanvasRenderingContext2D | undefined;

// a css colour's channels. hex is read as written, anything else by a canvas: only in a browser
export function srgb(colour: string): Vec3 {
  if (HEX.test(colour)) {
    const value = Number.parseInt(colour.slice(1), 16);
    return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
  }
  swatch ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  swatch.fillStyle = '#000';
  swatch.fillRect(0, 0, 1, 1);
  swatch.fillStyle = colour;
  swatch.fillRect(0, 0, 1, 1);
  const [red, green, blue] = swatch.getImageData(0, 0, 1, 1).data;
  return [red! / 255, green! / 255, blue! / 255];
}
