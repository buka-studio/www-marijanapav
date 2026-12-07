export type Hide = { board: string; ink: string };

export const hides = {
  chalk: { board: '#d3d5d3', ink: '#a2a5a3' },
  black: { board: '#1c1c1f', ink: '#8f8f96' },
  cognac: { board: '#8a4b23', ink: '#d9a06a' },
  oxblood: { board: '#4a1517', ink: '#b9797b' },
  forest: { board: '#1f3a2c', ink: '#8fb39f' },
  navy: { board: '#1a2540', ink: '#8c9cc4' },
  linen: { board: '#c8bda6', ink: '#8b8068' },
} satisfies Record<string, Hide>;

export type HideName = keyof typeof hides;

export const materials = ['leather', 'cloth', 'pulp'] as const;

export type Material = (typeof materials)[number];

export const materialLabels: Record<Material, string> = {
  leather: 'Leather',
  cloth: 'Canvas',
  pulp: 'Pulp paper',
};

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

export type CoverLook = { material: Material; dials: CoverDials };

// what a theme turns: the pulp's colours
export type PulpTones = {
  colour: string;
  speckColour: string;
  fleckColour: string;
  inkColour: string;
};

export const pulpTones: PulpTones = {
  colour: '#d8cfc5',
  speckColour: '#3b2c22',
  fleckColour: '#a8763f',
  inkColour: '#8a8076',
};

export const pulp = {
  ...pulpTones,
  grainScale: 1.45,
  grainDepth: 0.55,
  direction: 0.3,
  felt: 0.35,
  formation: 0.4,
  mottling: 0,
  sheen: 0.3,
  contrast: 1.2,
  seed: 386,
  specks: 0.35,
  dust: 0.5,
  speckSize: 0.8,
  shards: 0.45,
  buried: 0.35,
  speckTone: 0.5,
  halo: 0.3,
  speckShadow: 0.4,
  speckRelief: 0.12,
  colour2Share: 0.18,
  fibres: 0.09,
  strands: 0.35,
  strandCurl: 0.6,
  paleStrands: 0.6,
  faintStrands: 0.3,
  strandRelief: 0.1,
  units: 530,
  deboss: 0.17,
  bevel: 1.53,
  pressed: 0.02,
  ink: 0.1,
  glint: 1.5,
  lightAngle: 125,
  lightHeight: 38,
  follow: 0,
} satisfies CoverDials;

export function pulpLook(tones: PulpTones = pulpTones): CoverLook {
  return { material: 'pulp', dials: { ...pulp, ...tones } };
}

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
