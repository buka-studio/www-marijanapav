const AJAR = '--sketchbook-card-ajar';
const OUT = 'data-sketchbook-out';

export default class RestingBook {
  private el: HTMLElement | null = null;
  private open?: () => void;
  private pressed = false;

  public bind = (el: HTMLElement | null) => {
    this.el = el;

    return () => {
      this.el = null;
    };
  };

  public get element() {
    return this.el;
  }

  public get button() {
    return this.el?.querySelector<HTMLElement>('.sketchbook-card-rest-button') ?? null;
  }

  // pressed before its dialog has loaded, it opens as soon as that is in
  public press = () => {
    this.hold();
    if (this.open) this.open();
    else this.pressed = true;
  };

  public opens(open: () => void) {
    this.open = open;
    if (this.pressed) open();
    this.pressed = false;

    return () => {
      this.open = undefined;
    };
  }

  // how far hovering has turned it, in degrees
  public get ajar() {
    if (!this.el) return 0;

    return Number.parseFloat(getComputedStyle(this.el).getPropertyValue(AJAR)) || 0;
  }

  // the dialog takes the hover away: it keeps its pose until the flyer has it
  public hold() {
    this.el?.style.setProperty(AJAR, `${this.ajar}deg`);
  }

  public settle() {
    this.el?.style.removeProperty(AJAR);
  }

  // the page hears of it on its root: a :has() up there would restyle everything at each turn
  public leave() {
    this.el?.setAttribute('data-away', '');
    document.documentElement.setAttribute(OUT, '');
    this.settle();
  }

  public land() {
    this.el?.removeAttribute('data-away');
    document.documentElement.removeAttribute(OUT);
  }
}
