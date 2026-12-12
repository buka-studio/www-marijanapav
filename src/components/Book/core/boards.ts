import type { Eye } from './curl';
import type { Side } from './fold';
import type { ActiveLeaf, Turns } from './turns';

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

function openness(turns: Turns, stiff: (leaf: number) => boolean) {
  let boards = 0;
  let left = 0;
  for (let leaf = 0; leaf < turns.leafCount; leaf++) {
    if (!stiff(leaf)) continue;
    boards++;
    const waits = leaf > turns.under.left && leaf < turns.under.right;
    left +=
      turns.active.find((item) => item.index === leaf)?.t ??
      (waits ? Number(leaf >= turns.turned) : Number(leaf <= turns.under.left));
  }
  return Math.min(1, left, boards - left);
}

export { keptUnder, leans, openness };
