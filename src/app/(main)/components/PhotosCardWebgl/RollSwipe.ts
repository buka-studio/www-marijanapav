import type { VirtualScrollData } from 'lenis';

const AXIS_SLOP_PX = 6;

type Axis = 'undecided' | 'roll' | 'page';

export class RollSwipe {
  private axis: Axis = 'undecided';
  private originX = 0;
  private originY = 0;

  scrollsRoll = (data: VirtualScrollData) => {
    const { event } = data;

    switch (event.type) {
      case 'touchstart':
        this.begin(event as TouchEvent);
        return true;
      case 'touchmove':
        return this.follows(data, event as TouchEvent);
      case 'touchend':
      case 'touchcancel':
        data.deltaX = 0;
        data.deltaY = 0;
        return true;
      default:
        return this.rolls(data);
    }
  };

  private begin(event: TouchEvent) {
    const { clientX, clientY } = event.targetTouches[0];

    this.axis = 'undecided';
    this.originX = clientX;
    this.originY = clientY;
  }

  private follows(data: VirtualScrollData, event: TouchEvent) {
    if (this.axis === 'undecided') {
      const { clientX, clientY } = event.targetTouches[0];
      const dx = Math.abs(clientX - this.originX);
      const dy = Math.abs(clientY - this.originY);

      if (dx < AXIS_SLOP_PX && dy < AXIS_SLOP_PX) {
        return false;
      }
      this.axis = dx >= dy ? 'roll' : 'page';
    }

    const pagePansNatively = !event.cancelable;
    if (pagePansNatively) {
      this.axis = 'page';
    }
    if (this.axis === 'page') {
      return false;
    }

    data.deltaY = 0;
    return true;
  }

  private rolls(data: VirtualScrollData) {
    const pageScrollsNatively = !data.event.cancelable;
    if (pageScrollsNatively || Math.abs(data.deltaX) < Math.abs(data.deltaY)) {
      return false;
    }

    data.deltaY = 0;
    return true;
  }
}
