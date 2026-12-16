import type { StaticImageData } from 'next/image';

import wineGlass from '~/public/home/sketchbook/sketch_1_left.webp';
import armchair from '~/public/home/sketchbook/sketch_1_right.webp';
import figuresInBlue from '~/public/home/sketchbook/sketch_2_left.webp';
import figuresInPink from '~/public/home/sketchbook/sketch_2_right.webp';
import portrait from '~/public/home/sketchbook/sketch_3_left.webp';
import outfits from '~/public/home/sketchbook/sketch_3_right.webp';
import kettle from '~/public/home/sketchbook/sketch_4_left.webp';
import mokaPot from '~/public/home/sketchbook/sketch_4_right.webp';
import markerPortrait from '~/public/home/sketchbook/sketch_5_left.webp';
import markerTesting from '~/public/home/sketchbook/sketch_5_right.webp';
import jug from '~/public/home/sketchbook/sketch_6_left.webp';
import curls from '~/public/home/sketchbook/sketch_6_right.webp';
import housePlants from '~/public/home/sketchbook/sketch_7_left.webp';
import orchids from '~/public/home/sketchbook/sketch_7_right.webp';
import offsiteLettering from '~/public/home/sketchbook/sketch_8_left.webp';
import beachLaptop from '~/public/home/sketchbook/sketch_8_right.webp';
import seasideCafe from '~/public/home/sketchbook/sketch_9_left.webp';
import coffeeBySea from '~/public/home/sketchbook/sketch_9_right.webp';
import catInBag from '~/public/home/sketchbook/sketch_10_left.webp';
import catsOnCushions from '~/public/home/sketchbook/sketch_10_right.webp';
import gooseneckKettle from '~/public/home/sketchbook/sketch_11_left.webp';
import waterFilter from '~/public/home/sketchbook/sketch_11_right.webp';
import daisyPiggyBank from '~/public/home/sketchbook/sketch_12_left.webp';
import piggyBanks from '~/public/home/sketchbook/sketch_12_right.webp';
import flaredCoat from '~/public/home/sketchbook/sketch_13_left.webp';
import flaredOutfits from '~/public/home/sketchbook/sketch_13_right.webp';
import oliveTiles from '~/public/home/sketchbook/sketch_14_left.webp';
import muranoInventory from '~/public/home/sketchbook/sketch_14_right.webp';
import sneakers from '~/public/home/sketchbook/sketch_15_left.webp';
import sneakerShadows from '~/public/home/sketchbook/sketch_15_right.webp';

export type Sketch = { image: StaticImageData; alt: string };

const sketchSpreads = [
  { left: wineGlass, right: armchair, alt: 'A glass of red wine and a bentwood armchair' },
  { left: figuresInBlue, right: figuresInPink, alt: 'Figure studies in blue and pink pen' },
  { left: portrait, right: outfits, alt: 'A portrait and outfit studies in blue and orange' },
  { left: kettle, right: mokaPot, alt: 'A kettle, a moka pot and a mug' },
  {
    left: markerPortrait,
    right: markerTesting,
    alt: 'Marker portraits of a woman in pink and blue',
  },
  { left: jug, right: curls, alt: 'A man drinking from a jug and a portrait with curly hair' },
  { left: housePlants, right: orchids, alt: 'House plants on stands and bathroom orchids' },
  {
    left: offsiteLettering,
    right: beachLaptop,
    alt: 'Lettering for a Supabase offsite in Thailand and a laptop on a beach',
  },
  {
    left: seasideCafe,
    right: coffeeBySea,
    alt: 'A man in sunglasses at a seaside café on Rab, Croatia, and a coffee on a table by the water',
  },
  {
    left: catInBag,
    right: catsOnCushions,
    alt: 'A cat peeking out of a paper bag and another asleep on a pile of cushions, lettered “do not disturb”',
  },
  {
    left: gooseneckKettle,
    right: waterFilter,
    alt: 'A gooseneck kettle and a fried egg with bacon, a water filter jug, a glass of water and a milk pitcher, lettered “stuff in the kitchen”',
  },
  {
    left: daisyPiggyBank,
    right: piggyBanks,
    alt: 'Piggy banks painted with daisies and flowers, lettered “štedionica” and “kasica prasica”',
  },
  {
    left: flaredCoat,
    right: flaredOutfits,
    alt: 'Fashion sketches of flared coats and wide-brimmed hats in olive green and orange marker, lettered “flared fabrics are fun”, with swatches named “apricot peel” and “wasabi mist”',
  },
  {
    left: oliveTiles,
    right: muranoInventory,
    alt: 'Olive branch tile designs in green, coral and black marker, with colour tests and swatches, lettered “murano tiles inventory”',
  },
  {
    left: sneakers,
    right: sneakerShadows,
    alt: 'Looking down at light blue jeans and white sneakers with dark red trim, their shadows scribbled across the floor',
  },
];

export const sketches: Sketch[] = sketchSpreads.flatMap(({ left, right, alt }) => [
  { image: left, alt },
  { image: right, alt: '' },
]);

export const SKETCHBOOK_PATH = '/sketchbook';

const blankLeaves = 3;

export const blankPages = blankLeaves * 2;

const pagesBefore = ['cover', 'endpaper', 'owner'].length;

const bookmarked = sketches.findIndex((sketch) => sketch.image === mokaPot);

export const defaultBookmark = pagesBefore + bookmarked;

const firstSketchPage = pagesBefore + 1;

export function sketchesBy(page: number, spreadsPast = 0) {
  const spread = Math.floor((page - firstSketchPage) / 2);

  return Math.max(0, (spread + 1 + spreadsPast) * 2);
}
