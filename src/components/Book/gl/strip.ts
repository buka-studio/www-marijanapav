import { HOME, layOf, PLACE, type Laid, type Strip } from '../core';
import { cloth, createMesh, STRIDE, type Vec3 } from './mesh';
import { colourOf, LIGHT, link } from './program';
import stripFragment from './strip.frag';
import stripVertex from './strip.vert';

const SHADOW = {
  shift: [0.0035, 0.005] as const,
  soft: 0.0045,
  strength: 0.28,
  thrown: 3.2,
  softer: 3.5,
  clear: 0.09,
};
const RISE = 0.06;
const SLANT = 0.45;
const GREY: Vec3 = [0.2, 0.2, 0.2];

interface StripView {
  origin: readonly [number, number];
  unit: readonly [number, number];
  h: number;
}

type Ground = readonly [x: number, y: number, width: number, height: number];

interface Reach {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function layStrip(strip: Strip, out?: Laid) {
  return layOf(strip, { slant: SLANT }, out);
}

// how far it and its shadow are seen to reach, in pages from the head of the spine
function reachOf(laid: Laid, h: number): Reach | undefined {
  const { places, runs } = laid;
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (let run = 0; run * 2 < runs.length; run++) {
    for (let place = runs[run * 2]!; place <= runs[run * 2 + 1]!; place++) {
      for (const corner of [place * PLACE, place * PLACE + 2]) {
        left = Math.min(left, places[corner]!);
        right = Math.max(right, places[corner]!);
        top = Math.min(top, places[corner + 1]!);
        bottom = Math.max(bottom, places[corner + 1]!);
      }
    }
  }
  if (left > right) return undefined;
  const nearer = 1 / (1 - RISE / HOME.z);
  const thrown =
    SHADOW.soft * (1 + SHADOW.softer) + Math.max(...SHADOW.shift) * (1 + SHADOW.thrown);
  const middle = h / 2;
  return {
    left: Math.min(left, left * nearer) - thrown,
    top: Math.min(top, middle + (top - middle) * nearer) - thrown,
    right: Math.max(right, right * nearer) + thrown,
    bottom: Math.max(bottom, middle + (bottom - middle) * nearer) + thrown,
  };
}

// the ribbon's own shader: woven cloth and the shadow it throws, into whichever buffer is bound.
// on a canvas with nothing drawn beneath to take the shadow, ground says where it may fall
function createStripPainter(gl: WebGL2RenderingContext) {
  const program = link(gl, stripVertex, stripFragment, ['aPlace', 'aPaper', 'aAlong']);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const uniforms = {
    origin: at('uOrigin'),
    unit: at('uUnit'),
    centre: at('uCentre'),
    eye: at('uEye'),
    kind: at('uKind'),
    colour: at('uColour'),
    opacity: at('uOpacity'),
    width: at('uWidth'),
    light: at('uLight'),
    soft: at('uSoft'),
    run: at('uRun'),
    deep: at('uDeep'),
    once: at('uOnce'),
  };
  const mesh = createMesh();
  const lain: Laid = { places: new Float64Array(0), runs: [], width: 0 };

  const triangles = () => {
    gl.bufferData(gl.ARRAY_BUFFER, mesh.data.subarray(0, mesh.count * STRIDE), gl.DYNAMIC_DRAW);
    const bytes = STRIDE * 4;
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, bytes, 0);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, bytes, 12);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, bytes, 20);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  };

  function paint(
    strip: Strip,
    view: StripView,
    shade: Vec3,
    ground?: Ground,
    laid: Laid = layStrip(strip, lain),
  ) {
    if (strip.opacity <= 0 || strip.count < 2) return;
    const runs = laid.runs.length / 2;
    if (runs === 0) return;
    const { shift, soft, strength, thrown, softer, clear } = SHADOW;
    const place = (index: number) => laid.places[laid.runs[index]! * PLACE + 6]!;
    const length = Math.max(1e-6, place(laid.runs.length - 1));
    const deep = 0.9 / length;
    gl.useProgram(program);
    gl.uniform2fv(uniforms.origin, view.origin);
    gl.uniform2fv(uniforms.unit, view.unit);
    gl.uniform2f(uniforms.centre, 0, view.h / 2);
    gl.uniform1f(uniforms.eye, HOME.z);
    gl.uniform1f(uniforms.width, strip.width);
    gl.uniform3fv(uniforms.light, LIGHT);
    gl.uniform2f(uniforms.soft, soft, softer);

    const shadows = (fallsOn: 'beneath' | 'cloth') => {
      const bounded = fallsOn === 'beneath' && ground !== undefined;
      if (bounded) {
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(...ground);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      } else {
        gl.blendFuncSeparate(gl.DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      }
      gl.uniform1i(uniforms.kind, 2);
      gl.uniform3fv(uniforms.colour, shade);
      gl.uniform1f(uniforms.opacity, strength * strip.opacity);
      for (let run = 0; run < runs; run++) {
        cloth(mesh, laid, run, { shift, soft, thrown, softer });
        gl.uniform2f(uniforms.run, place(run * 2), place(run * 2 + 1));
        triangles();
      }
      if (bounded) gl.disable(gl.SCISSOR_TEST);
    };

    gl.uniform2f(uniforms.deep, 0.05, deep);
    gl.uniform1i(uniforms.once, 1);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clearDepth(1);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.depthFunc(gl.LESS);
    gl.colorMask(false, false, false, false);
    shadows('beneath');
    gl.colorMask(true, true, true, true);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);
    gl.uniform1i(uniforms.once, 2);
    shadows('beneath');
    gl.uniform1i(uniforms.once, 0);

    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.depthFunc(gl.ALWAYS);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1i(uniforms.kind, 0);
    gl.uniform3fv(uniforms.colour, colourOf(strip.colour) ?? GREY);
    gl.uniform1f(uniforms.opacity, strip.opacity);
    for (let run = 0; run < runs; run++) {
      cloth(mesh, laid, run, { rise: RISE });
      triangles();
    }

    gl.depthFunc(gl.GREATER);
    gl.depthMask(false);
    gl.uniform2f(uniforms.deep, 0.05 - clear * deep, deep);
    shadows('cloth');
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  return {
    paint,
    release() {
      gl.deleteProgram(program);
    },
  };
}

type StripPainter = ReturnType<typeof createStripPainter>;

export { createStripPainter, layStrip, reachOf };
export type { Reach, StripPainter, StripView };
