import type { Eye } from './curl';
import type { Side } from './fold';
import type { ActiveLeaf } from './turns';

function leans(t: number, eye: Eye): Side {
  return eye.z * Math.cos(Math.PI * t) - eye.x * Math.sin(Math.PI * t) <= 0 ? 'left' : 'right';
}

function keptUnder(active: readonly ActiveLeaf[], stiff: (leaf: number) => boolean, eye: Eye) {
  const kept: (Side | undefined)[] = active.map(() => undefined);
  active.forEach((board, at) => {
    if (!stiff(board.index)) return;
    const side = leans(board.t, eye);
    active.forEach((leaf, index) => {
      const under = side === 'left' ? index < at : index > at;
      if (under && leaf.t > 0 && leaf.t < 1 && !stiff(leaf.index)) kept[index] = side;
    });
  });
  return kept;
}

export { keptUnder, leans };
