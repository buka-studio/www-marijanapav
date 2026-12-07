import type { CoverLabel } from './look';

type Size = { width: number; height: number };
type Box = Size & { left: number; top: number };

// a cover's label, white on clear at the sheet's size, set in the sheet's own css font
export default class Lettering {
  public stamp?: HTMLCanvasElement;
  public version = 0;
  // font, words and place: two sheets set alike are lettered alike
  public set = '';

  private sheet?: HTMLCanvasElement;
  private fresh = false;
  private font = '';
  private glyphs: string[] = [];
  private wide = 0;
  private awaited = '';

  public constructor(private readonly onFont: () => void) {}

  public fade() {
    this.fresh = false;
  }

  public write(styled: HTMLCanvasElement, label: CoverLabel | undefined, grid: Size, page: Box) {
    if (this.fresh) return;
    this.fresh = true;
    this.version++;
    this.stamp = undefined;
    this.set = '';
    if (!label?.text) return;

    const stamp = (this.sheet ??= document.createElement('canvas'));
    stamp.width = grid.width;
    stamp.height = grid.height;
    const pen = stamp.getContext('2d')!;
    const style = getComputedStyle(styled);
    const size = label.size * page.width;
    const font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
    const text = style.textTransform === 'uppercase' ? label.text.toUpperCase() : label.text;
    const spaced =
      (Number.parseFloat(style.letterSpacing) || 0) / Number.parseFloat(style.fontSize);
    const tracking = spaced * size;
    const across = page.left + (label.across ?? 0.5) * page.width;
    const down = page.top + label.height * page.height;
    const climbs = label.climbs ?? false;

    pen.font = font;
    pen.textBaseline = 'middle';
    pen.fillStyle = '#fff';
    this.font = font;
    this.glyphs = tracking === 0 ? [text] : [...text];
    this.wide = this.measured(pen);
    pen.translate(across, down);
    if (climbs) pen.rotate(-Math.PI / 2);
    let x = climbs ? 0 : -(this.wide + tracking * (this.glyphs.length - 1)) / 2;
    this.glyphs.forEach((glyph) => {
      pen.fillText(glyph, x, 0);
      x += pen.measureText(glyph).width + tracking;
    });

    this.stamp = stamp;
    this.set = [font, text, tracking, across, down, climbs].join('|');
    this.await(text);
  }

  private await(text: string) {
    const { font } = this;
    const key = `${font} ${text}`;
    if (this.awaited === key || document.fonts.check(font, text)) return;
    this.awaited = key;
    void document.fonts.load(font, text).then(this.fontCame, () => {});
  }

  // a font that was there all along measures the same: nothing to set again
  private fontCame = () => {
    const pen = this.sheet?.getContext('2d');
    if (!pen || !this.stamp) return;
    pen.font = this.font;
    if (Math.abs(this.measured(pen) - this.wide) < 0.01) return;
    this.fresh = false;
    this.onFont();
  };

  private measured(pen: CanvasRenderingContext2D) {
    return this.glyphs.reduce((sum, glyph) => sum + pen.measureText(glyph).width, 0);
  }
}
