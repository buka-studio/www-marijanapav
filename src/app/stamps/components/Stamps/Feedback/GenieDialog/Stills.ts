interface Still {
  canvas: HTMLCanvasElement;
  raw: string;
  ratio: number;
}

function families(chain: string) {
  return chain.split(',').map((name) =>
    name
      .trim()
      .replace(/^["']|["']$/g, '')
      .toLowerCase(),
  );
}

function hasText(element: Element) {
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    return Boolean(element.value || element.placeholder);
  }

  return Array.from(element.childNodes).some(
    (node) => node.nodeType === Node.TEXT_NODE && node.nodeValue?.trim(),
  );
}

function hasContent({ content }: CSSStyleDeclaration) {
  return (
    content !== 'none' && content !== 'normal' && content !== '""' && !content.startsWith('url(')
  );
}

function writesInWebFonts(target: Element) {
  const loaded = new Set<string>();

  document.fonts.forEach((face) => loaded.add(families(face.family)[0]));

  if (!loaded.size) {
    return false;
  }

  const uses = (style: CSSStyleDeclaration) =>
    families(style.fontFamily).some((name) => loaded.has(name));

  return [target, ...target.querySelectorAll('*')].some(
    (element) =>
      (hasText(element) && uses(getComputedStyle(element))) ||
      ['::before', '::after'].some((pseudo) => {
        const style = getComputedStyle(element, pseudo);

        return hasContent(style) && uses(style);
      }),
  );
}

const QUIET = 900;

export class Stills {
  private kept: Still | undefined;
  private queue: Promise<unknown> = Promise.resolve();
  private unfollow: (() => void) | undefined;

  static warm() {
    void import('@zumer/snapdom');
  }

  follow(target: HTMLElement) {
    this.rest();

    let timer: ReturnType<typeof setTimeout>;
    const again = () => {
      clearTimeout(timer);
      timer = setTimeout(() => this.take(target).catch(() => undefined), QUIET);
    };
    const changes = new MutationObserver(again);

    changes.observe(target, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    });
    target.addEventListener('input', again);
    this.unfollow = () => {
      clearTimeout(timer);
      changes.disconnect();
      target.removeEventListener('input', again);
    };
    again();
  }

  rest() {
    this.unfollow?.();
    this.unfollow = undefined;
  }

  take(target: HTMLElement) {
    const taken = this.queue.then(() => this.capture(target));

    this.queue = taken.catch(() => undefined);

    return taken;
  }

  private async capture(target: HTMLElement) {
    const { snapdom } = await import('@zumer/snapdom');
    const ratio = window.devicePixelRatio || 1;
    const capture = await snapdom(target, {
      dpr: ratio,
      compress: false,
      embedFonts: writesInWebFonts(target) ? 'auto' : false,
    });
    const raw = capture.toRaw();

    if (this.kept?.raw !== raw || this.kept.ratio !== ratio) {
      this.kept = { raw, ratio, canvas: await capture.toCanvas() };
    }

    return this.kept.canvas;
  }
}
