export type PageRecipe = {
  image?: string;
  // the same image at other widths, as an img is offered them
  srcSet?: string;
  // the edge its image is held to
  edge?: 'left' | 'right';
  dotted?: boolean;
  width: number;
  height: number;
};

// as sketchbook.css draws a dotted page
const PAPER = '#f6f0e4';
const DOT = 'rgb(70 60 40 / 0.34)';
const DOTS_ACROSS = 30;
const DOT_SIZE = 0.088;
const TILE = 0.998;

function dot(context: OffscreenCanvasRenderingContext2D, { width, height }: PageRecipe) {
  const pitch = width / DOTS_ACROSS;
  const tile = TILE * pitch;
  const radius = (DOT_SIZE * tile) / 2;
  const centres = (length: number) => {
    const room = length - pitch;
    const count = Math.floor(room / tile);
    const gap = count > 1 ? (room - count * tile) / (count - 1) : 0;

    return Array.from({ length: count }, (_, at) => pitch / 2 + tile / 2 + at * (tile + gap));
  };
  const rows = centres(height);
  context.fillStyle = DOT;
  context.beginPath();
  for (const x of centres(width)) {
    for (const y of rows) {
      context.moveTo(x + radius, y);
      context.arc(x, y, radius, 0, 2 * Math.PI);
    }
  }
  context.fill();
}

const ACCEPT = 'image/avif,image/webp,image/*,*/*;q=0.8';

// the narrowest offered that is no narrower than the page
function fileOf({ image, srcSet = '', width }: PageRecipe) {
  const offered = [...srcSet.matchAll(/(\S+)\s+(\d+)w/g)]
    .map(([, file, wide]) => ({ file, wide: Number(wide) }))
    .sort((a, b) => a.wide - b.wide);

  return (offered.find(({ wide }) => wide >= width) ?? offered.at(-1))?.file ?? image;
}

const files = new Map<string, Promise<Blob>>();

async function download(image: string) {
  const response = await fetch(image, { headers: { Accept: ACCEPT } });
  if (!response.ok) throw new Error(`sketchbook: ${image} answered ${response.status}`);

  return response.blob();
}

// a page is drawn again whenever its size changes: its file is only ever sent for once
function fileFor(image: string) {
  let file = files.get(image);
  if (!file) {
    file = download(image);
    files.set(image, file);
    file.catch(() => files.delete(image));
  }

  return file;
}

async function sketchOf(image: string) {
  return createImageBitmap(await fileFor(image));
}

export async function drawPage(recipe: PageRecipe) {
  const { edge, dotted, width, height } = recipe;
  const file = fileOf(recipe);
  const sketch = file ? await sketchOf(file) : undefined;

  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d', { alpha: false })!;
  context.fillStyle = PAPER;
  context.fillRect(0, 0, width, height);
  if (dotted) dot(context, recipe);
  if (!sketch) return canvas.transferToImageBitmap();

  const covers = Math.max(width / sketch.width, height / sketch.height);
  const across = sketch.width * covers;
  const down = sketch.height * covers;
  context.imageSmoothingQuality = 'high';
  context.drawImage(
    sketch,
    edge === 'right' ? width - across : 0,
    (height - down) / 2,
    across,
    down,
  );
  sketch.close();

  return canvas.transferToImageBitmap();
}
