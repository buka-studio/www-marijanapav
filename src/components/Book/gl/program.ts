import type { Vec3 } from './mesh';

const LIGHT = unit(-0.32, -0.42, 1);

function link(gl: WebGL2RenderingContext, vertex: string, fragment: string, attributes: string[]) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      throw new Error(`book: a shader didn't compile. ${gl.getShaderInfoLog(shader) ?? ''}`);
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  attributes.forEach((name, index) => gl.bindAttribLocation(program, index, name));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(`book: a shader program didn't link. ${gl.getProgramInfoLog(program) ?? ''}`);
  }
  return program;
}

const colours = new Map<string, Vec3 | undefined>();
let scratch: CanvasRenderingContext2D | null | undefined;

function colourOf(text: string): Vec3 | undefined {
  if (colours.has(text)) return colours.get(text);
  let colour: Vec3 | undefined;
  const plain = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)$/.exec(
    text,
  );
  if (plain) {
    if (plain[4] === undefined || Number(plain[4]) > 0) {
      colour = [Number(plain[1]) / 255, Number(plain[2]) / 255, Number(plain[3]) / 255];
    }
  } else {
    scratch ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (scratch) {
      scratch.clearRect(0, 0, 1, 1);
      // text that is no colour leaves the fill as it was: clear, so nothing is read
      scratch.fillStyle = 'transparent';
      scratch.fillStyle = text;
      scratch.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = scratch.getImageData(0, 0, 1, 1).data;
      if (a! > 0) colour = [r! / 255, g! / 255, b! / 255];
    }
  }
  if (colours.size > 64) colours.clear();
  colours.set(text, colour);
  return colour;
}

function unit(x: number, y: number, z: number): [number, number, number] {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

export { colourOf, LIGHT, link, unit };
