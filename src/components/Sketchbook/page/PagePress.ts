import type { BookPagePicture } from '~/src/components/Book';

import type { PageRecipe } from './draw-page';

type Drawn = { job: number; page?: ImageBitmap };

// draws pages off the main thread, each a whole face ready to be a texture
export default class PagePress {
  private static shared?: PagePress;
  private static blanks = new Map<boolean, BookPagePicture>();

  public static draw(recipe: PageRecipe) {
    return (PagePress.shared ??= new PagePress()).draw(recipe);
  }

  // every blank page of a kind is drawn by one picture: the book tells pictures apart by which they are
  public static blank(dotted: boolean) {
    let picture = PagePress.blanks.get(dotted);
    if (!picture) {
      picture = (size) => PagePress.draw({ dotted, ...size });
      PagePress.blanks.set(dotted, picture);
    }

    return picture;
  }

  private worker?: Worker;
  private waiting = new Map<number, (page: ImageBitmap | undefined) => void>();
  private jobs = 0;

  private draw(recipe: PageRecipe) {
    return new Promise<ImageBitmap | undefined>((resolve) => {
      const worker = this.hire();
      if (!worker) return resolve(undefined);
      const job = this.jobs++;
      this.waiting.set(job, resolve);
      worker.postMessage({ job, recipe });
    });
  }

  private hire() {
    if (this.worker) return this.worker;
    try {
      this.worker = new Worker(new URL('./draw-page.worker.ts', import.meta.url), {
        type: 'module',
      });
    } catch {
      return undefined;
    }
    this.worker.onmessage = ({ data }: MessageEvent<Drawn>) => this.settle(data.job, data.page);
    this.worker.onerror = () => {
      for (const job of [...this.waiting.keys()]) this.settle(job, undefined);
      this.worker?.terminate();
      this.worker = undefined;
    };

    return this.worker;
  }

  private settle(job: number, page: ImageBitmap | undefined) {
    this.waiting.get(job)?.(page);
    this.waiting.delete(job);
  }
}
