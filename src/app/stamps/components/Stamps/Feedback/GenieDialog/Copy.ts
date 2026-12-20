import { Warp } from './Warp';

const PATIENCE = 150;

function mirror(from: Element, to: Element) {
  const copies = [to, ...to.querySelectorAll('*')];

  [from, ...from.querySelectorAll('*')].forEach((original, index) => {
    const copy = copies[index];

    if (original instanceof HTMLSelectElement && copy instanceof HTMLSelectElement) {
      copy.selectedIndex = original.selectedIndex;
    }

    if (original.scrollTop || original.scrollLeft) {
      copy.scrollTo(original.scrollLeft, original.scrollTop);
    }
  });
}

export class Copy {
  private clone: HTMLElement | undefined;
  private width = 0;
  private height = 0;
  private stale = false;
  private settle: ((drawn: boolean) => void) | undefined;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly warp: Warp,
  ) {
    canvas.setAttribute('content', 'drawable');
    canvas.addEventListener('paint', this.onPaint);
  }

  show(target: HTMLElement) {
    this.drop();

    const clone = target.cloneNode(true) as HTMLElement;

    this.width = target.offsetWidth;
    this.height = target.offsetHeight;

    clone.setAttribute('drawable', '');
    clone.setAttribute('aria-hidden', 'true');
    clone.inert = true;
    clone.style.width = `${this.width}px`;
    clone.style.height = `${this.height}px`;
    clone.style.margin = '0';

    for (const image of clone.querySelectorAll('img')) {
      image.loading = 'eager';
      image.decoding = 'sync';
    }

    this.canvas.appendChild(clone);
    mirror(target, clone);
    this.clone = clone;

    return new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => this.settle?.(false), PATIENCE);

      this.settle = (drawn) => {
        clearTimeout(timer);
        this.settle = undefined;

        if (!drawn) {
          this.drop();
        }

        resolve(drawn);
      };
      this.canvas.requestPaint();
    });
  }

  refresh() {
    if (this.clone) {
      this.stale = true;
      this.canvas.requestPaint();
    }
  }

  drop() {
    this.settle?.(false);
    this.clone?.remove();
    this.clone = undefined;
    this.stale = false;
  }

  dispose() {
    this.drop();
    this.canvas.removeEventListener('paint', this.onPaint);
  }

  private onPaint = (event: CanvasPaintEvent) => {
    const { clone } = this;

    if (!clone || !(this.settle || this.stale || event.changedElements.includes(clone))) {
      return;
    }

    const drawn = this.warp.element(clone, this.width, this.height);

    if (!drawn) {
      this.canvas.requestPaint();
      return;
    }

    this.stale = false;

    if (this.settle) {
      this.settle(true);
    } else {
      this.warp.draw();
    }
  };
}
