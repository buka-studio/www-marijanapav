import type { DialConfig } from 'dialkit';

import { cloth, hides, leather, type HideName } from '~/src/components/Sketchbook/cover/grained';
import { pulp, pulpMaterial } from '~/src/components/Sketchbook/cover/pulp';
import { revealDefaults } from '~/src/components/Sketchbook/cover/reveal';
import { tintDefaults } from '~/src/components/Sketchbook/cover/tint';

export const materials = { leather, cloth, pulp: pulpMaterial };

export type MaterialName = keyof typeof materials;

export const materialLabels: Record<MaterialName, string> = {
  leather: 'Leather',
  cloth: 'Canvas',
  pulp: 'Pulp paper',
};

const colour = (value: string) => ({ type: 'color' as const, default: value });

const dyed = (hide: HideName): DialConfig => ({
  hide: { type: 'select', options: Object.keys(hides), default: hide },
  board: colour(hides[hide].board),
  inkColour: colour(hides[hide].ink),
});

const stamped: DialConfig = {
  deboss: [1, 0, 2, 0.01],
  bevel: [1, 0.5, 3, 0.01],
  pressed: [0.24, 0, 0.6, 0.01],
  ink: [0.15, 0, 1, 0.01],
};

export function coverDials(material: MaterialName, hide: HideName): DialConfig {
  if (material === 'leather') {
    return {
      ...dyed(hide),
      grain: [110, 30, 200, 1],
      relief: [1, 0, 2.5, 0.01],
      pebble: [0.075, 0, 0.2, 0.001],
      creases: [0.75, 0, 2, 0.01],
      creaseWidth: [0.06, 0.02, 0.2, 0.001],
      wrinkles: [1, 0, 2, 0.01],
      pores: [0.6, 0, 2, 0.01],
      mottle: [0.4, 0, 2, 0.01],
      roughness: [0.58, 0.2, 0.9, 0.01],
      sheen: [1.6, 0, 3, 0.01],
      glow: [0.3, 0, 1, 0.01],
      ambient: [0.58, 0.2, 0.8, 0.01],
      ...stamped,
      edge: [0.55, 0, 1.5, 0.01],
      lightAngle: [128, 0, 360, 1],
      lightHeight: [38.3, 10, 85, 0.1],
      follow: [0.45, 0, 1, 0.01],
    };
  }
  if (material === 'cloth') {
    return {
      ...dyed(hide),
      threads: [190, 50, 360, 1],
      picks: [0.93, 0.7, 1.3, 0.01],
      warp: [0.35, 0.2, 0.55, 0.01],
      weft: [0.44, 0.2, 0.55, 0.01],
      crimp: [0.48, 0.1, 0.8, 0.01],
      relief: [0.8, 0, 1.5, 0.01],
      slub: [0.5, 0, 1.5, 0.01],
      wander: [0.6, 0, 1.5, 0.01],
      size: [0.5, 0, 1, 0.01],
      twist: [0.6, 0, 1.5, 0.01],
      fuzz: [0.5, 0, 1.5, 0.01],
      heather: [0.6, 0, 2, 0.01],
      roughness: [0.8, 0.3, 0.95, 0.01],
      sheen: [0.6, 0, 3, 0.01],
      glow: [0.1, 0, 1, 0.01],
      ambient: [0.58, 0.2, 0.8, 0.01],
      ...stamped,
      edge: [0.55, 0, 1.5, 0.01],
      lightAngle: [128, 0, 360, 1],
      lightHeight: [38.3, 10, 85, 0.1],
      follow: [0.35, 0, 1, 0.01],
    };
  }
  const dial = (name: keyof typeof pulp, least: number, most: number, step = 0.01) =>
    [pulp[name] as number, least, most, step] as [number, number, number, number];
  return {
    colour: colour(pulp.colour),
    grainScale: dial('grainScale', 0.4, 4),
    grainDepth: dial('grainDepth', 0, 2),
    direction: dial('direction', 0, 1),
    felt: dial('felt', 0, 1),
    formation: dial('formation', 0, 1),
    mottling: dial('mottling', 0, 1),
    sheen: dial('sheen', 0, 1),
    contrast: dial('contrast', 0, 3),
    seed: dial('seed', 0, 999, 1),
    specks: dial('specks', 0, 1),
    dust: dial('dust', 0, 1),
    speckSize: dial('speckSize', 0.2, 2.5),
    shards: dial('shards', 0, 1),
    buried: dial('buried', 0, 1),
    speckTone: dial('speckTone', 0, 1),
    halo: dial('halo', 0, 1),
    speckShadow: dial('speckShadow', 0, 1),
    speckRelief: dial('speckRelief', 0, 1),
    speckColour: colour(pulp.speckColour),
    fleckColour: colour(pulp.fleckColour),
    colour2Share: dial('colour2Share', 0, 1),
    fibres: dial('fibres', 0, 1),
    strands: dial('strands', 0, 1),
    strandCurl: dial('strandCurl', 0, 1),
    paleStrands: dial('paleStrands', 0, 1),
    faintStrands: dial('faintStrands', 0, 1),
    strandRelief: dial('strandRelief', 0, 1),
    units: dial('units', 150, 1500, 1),
    inkColour: colour(pulp.inkColour),
    deboss: dial('deboss', 0, 2),
    bevel: dial('bevel', 0.5, 3),
    pressed: dial('pressed', 0, 0.6),
    ink: dial('ink', 0, 1),
    glint: dial('glint', 0, 2),
    lightAngle: dial('lightAngle', 0, 360, 1),
    lightHeight: dial('lightHeight', 5, 85, 1),
    follow: dial('follow', 0, 1),
  };
}

// the site's accents, to try a theme here without its switcher
export const themes = {
  light: { accent: '#1e1e1e', dark: false },
  dark: { accent: '#e9e9e2', dark: true },
  'red-light': { accent: '#f44e22', dark: false },
  'green-light': { accent: '#346135', dark: false },
  'blue-light': { accent: '#001aff', dark: false },
  'red-dark': { accent: '#ff4733', dark: true },
  'green-dark': { accent: '#a4d1a4', dark: true },
  'blue-dark': { accent: '#4f79ff', dark: true },
};

export type ThemeName = keyof typeof themes;

export const tintDials: DialConfig = {
  tint: [tintDefaults.tint, 0, 1, 0.01],
  saturation: [tintDefaults.saturation, 0, 4, 0.01],
  neutral: [tintDefaults.neutral, 0, 1, 0.01],
  darkSheet: [tintDefaults.darkSheet, 0.1, 0.5, 0.005],
  darkSpecks: [tintDefaults.darkSpecks, -0.2, 0.5, 0.005],
};

export const revealDials: DialConfig = {
  replay: { type: 'action', label: 'Replay' },
  duration: [revealDefaults.duration, 0, 4000, 10],
  angle: [revealDefaults.angle, 0, 360, 1],
  soft: [revealDefaults.soft, 0.01, 0.6, 0.01],
  bleed: [revealDefaults.bleed, 0, 1, 0.01],
  turbulence: [revealDefaults.turbulence, 0, 2, 0.01],
  scale: [revealDefaults.scale, 0.5, 12, 0.1],
  edge: [revealDefaults.edge, 0, 1, 0.01],
  grain: [revealDefaults.grain, 0, 2, 0.01],
  ease: [revealDefaults.ease, 1, 4, 0.01],
};
