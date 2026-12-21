const images = new Map<string, Promise<HTMLImageElement>>();

async function decode(src: string) {
  const image = new Image();

  image.src = src;
  try {
    await image.decode();
  } catch (cause) {
    throw new Error(`Could not load ${src}.`, { cause });
  }

  return image;
}

export function loadImage(src: string) {
  let image = images.get(src);
  if (!image) {
    image = decode(src);
    image.catch(() => images.delete(src));
    images.set(src, image);
  }

  return image;
}
