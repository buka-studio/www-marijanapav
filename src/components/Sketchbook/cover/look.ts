import type { Material } from './shader';

// centred on a point of the page, or climbing the page from it
export type CoverLabel = {
  text: string;
  size: number;
  height: number;
  across?: number;
  climbs?: boolean;
};

export const sameLabel = (one?: CoverLabel, other?: CoverLabel) =>
  one?.text === other?.text &&
  one?.size === other?.size &&
  one?.height === other?.height &&
  one?.across === other?.across &&
  one?.climbs === other?.climbs;

export type CoverDials = Record<string, number | string> & {
  lightAngle: number;
  lightHeight: number;
  follow: number;
};

// two looks with one key are one look: the same picture, and no change to wash in
export type CoverLook = { key: string; material: Material; dials: CoverDials };

export function lookOf(material: Material, dials: CoverDials): CoverLook {
  const set = Object.keys(dials)
    .sort()
    .map((name) => `${name}=${dials[name]}`);

  return { key: [material.name, ...set].join(' '), material, dials };
}

// the flat colour of its sheet, and of what is pressed into that
export const sheetOf = ({ dials }: CoverLook) => String(dials.colour ?? dials.board ?? '#888');
export const inkOf = ({ dials }: CoverLook) => String(dials.inkColour ?? '#000');

const single = Math.fround;

// the pulp reference's seed offset, worked out in single precision as its compiler does
export function seeded(dials: CoverDials): CoverDials {
  const seed = dials.seed;
  if (typeof seed !== 'number') return dials;
  return {
    ...dials,
    seedAcross: single(seed * single(12.9898)) % 1000,
    seedDown: single(seed * single(78.233)) % 1000,
  };
}
