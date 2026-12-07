import { pressTile, type TileRecipe } from './tile-press';

addEventListener('message', async (event: MessageEvent<TileRecipe>) => {
  postMessage(await pressTile(event.data).catch(() => null));
});
