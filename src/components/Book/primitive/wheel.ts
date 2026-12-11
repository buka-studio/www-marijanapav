import type { Side } from '../core';

const QUIET = 160;
const KEPT = 500;
const CARRIES = 0.3;
const EVEN = 25;
const ALONE = 80;
const PULL = 40;
const NOTCH = 4;
const LINE = 16;
const FRAME = 16;
const BRIEF = 4;
const EBB = 0.4;
const RISE = 2;
const SLACK = 0.2;

interface WheelOptions {
  takes(): boolean;
  busy(): boolean;
  scrolls(side: Side): boolean;
  turn(side: Side, event: WheelEvent): void;
}

// a wheel or a trackpad turns one leaf a gesture. nothing marks where a gesture ends or what
// is momentum after it: a gesture is a run of events with no long quiet in it, and after its
// leaf the run counts again only once it has slowed and picks up, or has gone back as far.
// its pace is told over time: a browser kept waiting hands over many events as one
function createWheel({ takes, busy, scrolls, turn }: WheelOptions) {
  let last = -Infinity;
  let x = 0;
  let y = 0;
  let count = 0;
  let went = 0;
  let back = 0;
  let peak = 0;
  let low = 0;
  let pace = 0;
  let ran = false;
  let heading = 0;
  let alone: ReturnType<typeof setTimeout> | undefined;

  const begin = () => {
    x = y = count = went = back = peak = low = 0;
  };

  const spend = (way: number, speed: number) => {
    went = way;
    back = 0;
    peak = Math.max(peak, speed);
    low = speed;
  };

  const go = (way: number, speed: number, event: WheelEvent) => {
    spend(way, speed);
    turn(way > 0 ? 'right' : 'left', event);
  };

  const gather = (dx: number, dy: number, speed: number, event: WheelEvent) => {
    x += dx;
    y += dy;
    count++;
    peak = Math.max(peak, speed);
    const far = Math.abs(x) > Math.abs(y) ? x : y;
    if (Math.abs(far) >= PULL) go(Math.sign(far), speed, event);
    // one click of a wheel can be worth less than a pull: left alone, it is a gesture whole
    else if (count === 1 && Math.abs(far) >= NOTCH) {
      alone = setTimeout(() => {
        alone = undefined;
        if (count === 1 && went === 0 && !busy()) go(Math.sign(far), speed, event);
      }, ALONE);
    }
  };

  return {
    roll(event: WheelEvent) {
      if (!takes() || event.ctrlKey) return;
      const el = event.currentTarget as HTMLElement;
      const unit = event.deltaMode === 1 ? LINE : event.deltaMode === 2 ? el.clientHeight : 1;
      const dx = event.deltaX * unit;
      const dy = event.deltaY * unit;
      const across = Math.abs(dx) > Math.abs(dy);
      const along = across ? dx : dy;
      const size = Math.abs(along);
      if (size === 0) return;
      clearTimeout(alone);
      alone = undefined;
      const since = event.timeStamp - last;
      last = event.timeStamp;
      // a wait that brings what the run would have covered was no quiet
      const kept = ran && since > QUIET && since <= KEPT && size / since >= CARRIES * pace;
      const runs = since <= QUIET || kept;
      if (!runs) begin();
      if (!runs || Math.sign(along) !== heading) pace = 0;
      ran = runs;
      heading = Math.sign(along);
      const took = runs ? Math.max(BRIEF, since) : FRAME;
      const now = size / took;
      pace = pace === 0 ? now : pace + (now - pace) * (1 - Math.exp(-took / EVEN));

      // the spread scrolls sideways first, and what scrolled it turns no leaf
      if (across && scrolls(along > 0 ? 'right' : 'left')) {
        spend(Math.sign(along), pace);
        return;
      }
      event.preventDefault();
      if (busy()) {
        spend(Math.sign(along), pace);
        return;
      }
      if (went === 0) {
        gather(dx, dy, pace, event);
        return;
      }
      if (Math.sign(along) !== went) {
        back += along;
        if (Math.abs(back) >= PULL) {
          peak = 0;
          go(Math.sign(back), pace, event);
        }
        return;
      }
      back = 0;
      if (pace > peak) peak = low = pace;
      else low = Math.min(low, pace);
      if (low <= peak * EBB && pace >= low * RISE + SLACK) {
        begin();
        gather(dx, dy, pace, event);
      }
    },

    reset() {
      clearTimeout(alone);
      alone = undefined;
      last = -Infinity;
      pace = heading = 0;
      ran = false;
      begin();
    },
  };
}

export { createWheel };
