import type { PhotoDistortParams } from './params';

const MOTION_STOP_PX_PER_S = 10;

export interface Distortion {
  squash: number;
  blur: number;
}

function pastThreshold(amount: number, threshold: number) {
  const span = Math.max(1 - threshold, 1e-5);
  const t = Math.max(0, (amount - threshold) / span);

  return t * t;
}

export class RollMotion {
  private speed = 0;
  private previous = 0;

  rebase(scroll: number) {
    this.previous = scroll;
  }

  step(
    scroll: number,
    cycle: number,
    dt: number,
    params: PhotoDistortParams,
    reduceMotion: boolean,
  ): Distortion {
    const velocity = Math.abs(this.travel(scroll, cycle)) / dt;

    if (velocity <= MOTION_STOP_PX_PER_S) {
      this.speed = 0;
    } else {
      const easing = velocity > this.speed ? params.attack : params.release;
      this.speed += (velocity - this.speed) * (1 - Math.exp(-dt * easing));
    }

    const amount = reduceMotion ? 0 : 1 - Math.exp(-this.speed / Math.max(params.speedRef, 1));

    return {
      squash: pastThreshold(amount, params.squashThreshold) * params.maxSquash,
      blur: pastThreshold(amount, params.blurThreshold) * params.maxBlur,
    };
  }

  private travel(scroll: number, cycle: number) {
    let travel = scroll - this.previous;

    this.previous = scroll;
    if (cycle > 0) {
      while (travel > cycle / 2) {
        travel -= cycle;
      }
      while (travel < -cycle / 2) {
        travel += cycle;
      }
    }

    return travel;
  }
}
