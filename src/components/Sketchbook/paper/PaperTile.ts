import { pressTile, type PressedTile, type TileRecipe } from './tile-press';

export type Tile = { url: string; size: number; ground: string };

const idle = (run: () => void) =>
  'requestIdleCallback' in window ? requestIdleCallback(run, { timeout: 300 }) : setTimeout(run, 0);

function pressedAside(recipe: TileRecipe) {
  return new Promise<PressedTile | null>((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./tile-press.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      return resolve(null);
    }
    const settle = (tile: PressedTile | null) => {
      worker.terminate();
      resolve(tile);
    };
    worker.onmessage = (event: MessageEvent<PressedTile | null>) => settle(event.data);
    worker.onerror = () => settle(null);
    worker.postMessage(recipe);
  });
}

type Loan = { tile: PaperTile; users: number };

export default class PaperTile {
  private static lent = new Map<string, Loan>();

  public static borrow(recipe: TileRecipe) {
    const key = JSON.stringify(recipe);
    const loan = PaperTile.lent.get(key) ?? { tile: new PaperTile(), users: 0 };
    PaperTile.lent.set(key, loan);
    const settle = () => {
      if (loan.users > 0) return loan.tile.press(recipe);
      if (PaperTile.lent.get(key) === loan) PaperTile.lent.delete(key);
      loan.tile.release();
    };
    let held = true;
    loan.users++;
    setTimeout(settle, 0);
    return {
      tile: loan.tile,
      giveBack: () => {
        if (!held) return;
        held = false;
        loan.users--;
        setTimeout(settle, 0);
      },
    };
  }

  private tile: Tile | null = null;
  private wanted = '';
  private listeners = new Set<() => void>();

  public subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getTile = () => this.tile;

  public press(recipe: TileRecipe) {
    const key = JSON.stringify(recipe);
    if (key === this.wanted) return;
    this.wanted = key;
    const wanted = () => this.wanted === key;

    void pressedAside(recipe)
      .then(
        (tile) =>
          tile ??
          new Promise<PressedTile | null>((resolve) =>
            idle(() => resolve(wanted() ? pressTile(recipe).catch(() => null) : null)),
          ),
      )
      .then((tile) => {
        if (!wanted()) return;
        this.publish(
          tile && { url: URL.createObjectURL(tile.blob), size: tile.size, ground: tile.ground },
        );
      });
  }

  public release() {
    this.wanted = '';
    this.publish(null);
  }

  private publish(tile: Tile | null) {
    if (this.tile) URL.revokeObjectURL(this.tile.url);
    this.tile = tile;
    for (const listener of this.listeners) listener();
  }
}
