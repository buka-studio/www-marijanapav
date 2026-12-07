import type { StaticImageData } from 'next/image';

import wineGlass from '~/public/home/sketchbook/sketch_1_left.webp';
import armchair from '~/public/home/sketchbook/sketch_1_right.webp';
import figuresInBlue from '~/public/home/sketchbook/sketch_2_left.webp';
import figuresInPink from '~/public/home/sketchbook/sketch_2_right.webp';
import portrait from '~/public/home/sketchbook/sketch_3_left.webp';
import outfits from '~/public/home/sketchbook/sketch_3_right.webp';
import kettle from '~/public/home/sketchbook/sketch_4_left.webp';
import mokaPot from '~/public/home/sketchbook/sketch_4_right.webp';

type Side = 'left' | 'right';

type Sketch = { image: StaticImageData; side: Side; alt: string };

const sketchSpreads = [
  { left: wineGlass, right: armchair, alt: 'A glass of red wine and a bentwood armchair' },
  { left: figuresInBlue, right: figuresInPink, alt: 'Figure studies in blue and pink pen' },
  { left: portrait, right: outfits, alt: 'A portrait and outfit studies in blue and orange' },
  { left: kettle, right: mokaPot, alt: 'A kettle, a moka pot and a mug' },
];

export const sketches: Sketch[] = sketchSpreads.flatMap(({ left, right, alt }) => [
  { image: left, side: 'left', alt },
  { image: right, side: 'right', alt: '' },
]);

const pagesBefore = ['cover', 'endpaper', 'owner'].length;
const pagesAfter = ['blank', 'pocket', 'cover'].length;

export const pageCount = pagesBefore + sketches.length + pagesAfter;

export const defaultBookmark = pagesBefore + 3;

export const isPage = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= pageCount;
