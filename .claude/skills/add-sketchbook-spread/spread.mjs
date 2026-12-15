#!/usr/bin/env node
import { mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

import sharp from 'sharp';

const usage = `Crop a sketchbook spread inside its drawn black frame and split it into two pages.

  spread.mjs SOURCE.png --out DIR                 crop, split, write previews only
  spread.mjs SOURCE.png --out DIR --write N       also write public/home/sketchbook/sketch_N_{left,right}.webp
  spread.mjs SOURCE.png --out DIR --box L,T,R,B   skip detection and crop this box
  spread.mjs ... --repo DIR                       the repo root, when not the current folder

Previews in DIR: frame.png (the source with the crop box drawn on it), edges.png (the four
crop edges, magnified, on green) and spread.png (the two pages side by side on paper).`;

const SKETCHES = 'public/home/sketchbook';
const WEBP = { quality: 82, effort: 6, alphaQuality: 62 };
const PAPER = { r: 250, g: 248, b: 242 };
const INSET = 3;
const LEAN = 7;
const LONG = 0.4;
const REACH = 30;
const DEEP = 80;
const UNBROKEN = 0.6;
const STRIP = 14;
const ZOOM = 6;
const GAP = 12;

class NoFrame extends Error {}

async function frameInk(source) {
  const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const ink = new Uint8Array(info.width * info.height);
  for (let at = 0; at < ink.length; at++) {
    const red = data[at * 4];
    const green = data[at * 4 + 1];
    const blue = data[at * 4 + 2];
    const alpha = data[at * 4 + 3];
    const grey = Math.abs(red - green) < 35 && Math.abs(green - blue) < 35;
    ink[at] = alpha > 12 && red + green + blue < 420 && grey ? 1 : 0;
  }

  return { ink, width: info.width, height: info.height };
}

const byRow = ({ ink, width, height }) => ({
  lines: height,
  span: width,
  at: (row, column) => ink[row * width + column],
});

const byColumn = ({ ink, width, height }) => ({
  lines: width,
  span: height,
  at: (column, row) => ink[row * width + column],
});

function profile(grid) {
  return Array.from({ length: grid.lines }, (_, line) => {
    let inked = 0;
    for (let across = 0; across < grid.span; across++) inked += grid.at(line, across);

    return inked / grid.span;
  });
}

function bands(darkness) {
  const reach = (LEAN - 1) / 2;
  const found = [];
  let start = null;
  darkness.forEach((_, at) => {
    let near = 0;
    for (let other = at - reach; other <= at + reach; other++) near += darkness[other] ?? 0;
    if (near > LONG && start === null) start = at;
    if (near <= LONG && start !== null) {
      found.push([start, at - 1]);
      start = null;
    }
  });
  if (start !== null) found.push([start, darkness.length - 1]);

  return found;
}

function outerLines(grid, name) {
  const found = bands(profile(grid));
  if (found.length < 2) throw new NoFrame(`fewer than two long dark ${name} lines`);

  return [found[0], found.at(-1)];
}

function percentile(sorted, share) {
  const rank = share * (sorted.length - 1);
  const below = Math.floor(rank);
  const above = Math.min(sorted.length - 1, below + 1);

  return sorted[below] + (sorted[above] - sorted[below]) * (rank - below);
}

function innerEdge(grid, band, inward, [from, to]) {
  const outside = inward > 0 ? band[0] : band[1];
  const low = Math.max(0, outside - (inward > 0 ? REACH : DEEP));
  const high = Math.min(grid.lines - 1, outside + (inward > 0 ? DEEP : REACH));
  const within = (line) => line >= low && line <= high;

  const ends = [];
  for (let across = from; across < to; across++) {
    let end = inward > 0 ? low : high;
    while (within(end) && !grid.at(end, across)) end += inward;
    if (!within(end)) continue;
    while (within(end + inward) && grid.at(end + inward, across)) end += inward;
    ends.push(end);
  }
  ends.sort((a, b) => a - b);
  if (!ends.length) return null;

  const middle = percentile(ends, 0.5);
  const line = ends.filter((end) => Math.abs(end - middle) <= LEAN);
  if (line.length < UNBROKEN * Math.max(1, to - from)) return null;

  return Math.round(percentile(line, inward > 0 ? 0.99 : 0.01));
}

function findFrame(inked) {
  const rows = byRow(inked);
  const columns = byColumn(inked);
  const [top, bottom] = outerLines(rows, 'horizontal');
  const [left, right] = outerLines(columns, 'vertical');
  const across = [left[0] + DEEP, right[1] - DEEP];
  const down = [top[0] + DEEP, bottom[1] - DEEP];

  const edges = {
    left: innerEdge(columns, left, 1, down),
    top: innerEdge(rows, top, 1, across),
    right: innerEdge(columns, right, -1, down),
    bottom: innerEdge(rows, bottom, -1, across),
  };

  return Object.entries(edges).map(([name, edge]) => {
    if (edge === null) throw new NoFrame(`no unbroken line on the ${name}`);
    const cut = name === 'left' || name === 'top' ? edge + INSET + 1 : edge - INSET;
    console.log(`${name}: the frame line ends at ${edge}, cropping at ${cut}`);

    return cut;
  });
}

const png = (image) => image.png().toBuffer();
const on = (colour, image) => png(sharp(image).flatten({ background: colour }));
const cut = (image, left, top, width, height) => png(sharp(image).extract({ left, top, width, height }));

async function previews(source, crop, [left, top, right, bottom], out) {
  const { width, height } = await sharp(crop).metadata();
  const half = width / 2;

  const sheet = await sharp(source).metadata();
  const outline = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${sheet.width}" height="${sheet.height}">` +
      `<rect x="${left + 0.5}" y="${top + 0.5}" width="${right - left - 1}" height="${bottom - top - 1}"` +
      ` fill="none" stroke="rgb(255,0,160)"/></svg>`,
  );
  await sharp(await on('#fff', source))
    .composite([{ input: outline }])
    .toFile(path.join(out, 'frame.png'));

  const green = await on('#0f0', crop);
  const tall = STRIP * ZOOM;
  const stretched = (strip) => png(sharp(strip).resize(width, tall, { fit: 'fill', kernel: 'nearest' }));
  const turned = async (strip) => stretched(await png(sharp(strip).rotate(270)));
  const strips = [
    await stretched(await cut(green, 0, 0, width, STRIP)),
    await stretched(await cut(green, 0, height - STRIP, width, STRIP)),
    await turned(await cut(green, 0, 0, STRIP, height)),
    await turned(await cut(green, width - STRIP, 0, STRIP, height)),
  ];
  await sharp({
    create: { width, height: (tall + 10) * strips.length, channels: 3, background: '#fff' },
  })
    .composite(strips.map((input, row) => ({ input, left: 0, top: row * (tall + 10) })))
    .toFile(path.join(out, 'edges.png'));

  const paper = await on(PAPER, crop);
  await sharp({ create: { width: width + GAP, height, channels: 3, background: '#3c3c3c' } })
    .composite([
      { input: await cut(paper, 0, 0, half, height), left: 0, top: 0 },
      { input: await cut(paper, half, 0, half, height), left: half + GAP, top: 0 },
    ])
    .toFile(path.join(out, 'spread.png'));
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      out: { type: 'string' },
      box: { type: 'string' },
      write: { type: 'string' },
      repo: { type: 'string', default: '.' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const [source] = positionals;
  const number = values.write === undefined ? null : Number(values.write);
  if (values.help || !source || !values.out || Number.isNaN(number)) {
    console.log(usage);
    process.exit(values.help ? 0 : 2);
  }

  const inked = await frameInk(source);
  console.log(`source: ${inked.width}x${inked.height}`);
  const box = values.box ? values.box.split(',').map(Number) : findFrame(inked);
  box[2] -= (box[2] - box[0]) % 2;
  const [left, top, right, bottom] = box;
  const width = right - left;
  const height = bottom - top;
  const half = width / 2;
  console.log(`box: ${box.join(',')}`);
  console.log(`pages: two of ${half}x${height}`);

  const crop = await cut(await png(sharp(source).ensureAlpha()), left, top, width, height);
  await mkdir(values.out, { recursive: true });
  await previews(source, crop, box, values.out);
  console.log(`previews: ${values.out}/frame.png, edges.png, spread.png`);

  if (number === null) return;
  for (const [side, from] of [
    ['left', 0],
    ['right', half],
  ]) {
    const page = path.join(values.repo, SKETCHES, `sketch_${number}_${side}.webp`);
    const written = await sharp(crop)
      .extract({ left: from, top: 0, width: half, height })
      .webp(WEBP)
      .toFile(page);
    const { size } = await stat(page);
    console.log(`wrote: ${page} ${written.width}x${written.height} ${Math.floor(size / 1024)} KB`);
  }
}

main().catch((error) => {
  if (!(error instanceof NoFrame)) throw error;
  console.error(`no frame found: ${error.message}. Pass --box L,T,R,B.`);
  process.exit(1);
});
