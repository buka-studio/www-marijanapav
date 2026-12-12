import { drawPage, type PageRecipe } from './draw-page';

addEventListener('message', async ({ data }: MessageEvent<{ job: number; recipe: PageRecipe }>) => {
  const page = await drawPage(data.recipe).catch(() => undefined);
  postMessage({ job: data.job, page }, { transfer: page ? [page] : [] });
});
