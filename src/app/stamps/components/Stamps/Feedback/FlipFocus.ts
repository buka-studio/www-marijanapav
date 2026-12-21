import type { FlipSide } from './FlipTurn';

type Parts = Partial<Record<FlipSide, HTMLElement>>;

function holder(parts: Parts, side: FlipSide) {
  return (element: HTMLElement | null) => {
    if (element) {
      parts[side] = element;
    } else {
      delete parts[side];
    }
  };
}

export class FlipFocus {
  private readonly faces: Parts = {};
  private readonly triggers: Parts = {};

  readonly face = { front: holder(this.faces, 'front'), back: holder(this.faces, 'back') };
  readonly trigger = {
    front: holder(this.triggers, 'front'),
    back: holder(this.triggers, 'back'),
  };

  follow(shown: FlipSide) {
    const turnedAway = this.faces[shown === 'front' ? 'back' : 'front'];

    if (turnedAway?.contains(document.activeElement)) {
      this.triggers[shown]?.focus({ preventScroll: true });
    }
  }
}
