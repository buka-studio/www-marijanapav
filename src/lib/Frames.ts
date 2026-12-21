export class Frames {
  private frame = 0;
  private last = 0;

  constructor(private readonly step: (elapsed: number) => void) {}

  get running() {
    return this.frame !== 0;
  }

  start() {
    if (this.running) {
      return;
    }

    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private tick = () => {
    const now = performance.now();
    const elapsed = (now - this.last) / 1000;

    this.last = now;
    this.frame = requestAnimationFrame(this.tick);
    this.step(elapsed);
  };
}
