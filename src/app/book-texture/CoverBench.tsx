'use client';

import { useDialKit, useDialKitController } from 'dialkit';
import { useEffect, useMemo, useState } from 'react';

import Cover from '~/src/components/Sketchbook/cover/Cover';
import { hides, type HideName } from '~/src/components/Sketchbook/cover/grained';
import {
  lookOf,
  sheetOf,
  type CoverDials,
  type CoverLook,
} from '~/src/components/Sketchbook/cover/look';
import type { PulpTones } from '~/src/components/Sketchbook/cover/pulp';
import type { Reveal } from '~/src/components/Sketchbook/cover/reveal';
import { themed, type Tint } from '~/src/components/Sketchbook/cover/tint';
import useThemedPulp, { readTheme } from '~/src/hooks/useThemedPulp';

import {
  coverDials,
  materialLabels,
  materials,
  revealDials,
  themes,
  tintDials,
  type MaterialName,
  type ThemeName,
} from './cover-dials';

// ?material=leather&hide=black&label=&theme=red-dark set what the page starts with
export type CoverStart = { material?: string; hide?: string; label?: string; theme?: string };

export default function CoverBench({ material: first, hide: firstHide, label, theme }: CoverStart) {
  const [replays, setReplays] = useState(0);
  const site = useThemedPulp();
  const cover = useDialKit('Cover', {
    material: {
      type: 'select',
      options: Object.entries(materialLabels).map(([value, label]) => ({ value, label })),
      default: first && first in materials ? first : 'pulp',
    },
    label: { type: 'text', default: label ?? 'Sketchbook' },
    labelSize: [0.09, 0.03, 0.2, 0.001],
    labelHeight: [0.5, 0.1, 0.9, 0.001],
    theme: {
      type: 'select',
      options: ['site', ...Object.keys(themes)],
      default: theme && theme in themes ? theme : 'site',
    },
    ...tintDials,
  });
  const reveal = useDialKitController('Reveal', revealDials, {
    onAction: () => setReplays((count) => count + 1),
  }).values as unknown as Reveal;
  const material = cover.material as MaterialName;
  const startHide = (firstHide && firstHide in hides ? firstHide : 'chalk') as HideName;
  const { values, setValues } = useDialKitController(
    materialLabels[material],
    coverDials(material, startHide),
  );
  const dials = values as CoverDials;
  const { hide } = dials;

  useEffect(() => {
    const dyed = hides[hide as HideName];
    if (dyed) setValues({ board: dyed.board, inkColour: dyed.ink });
  }, [hide, setValues]);

  const { tint, saturation, neutral, darkSheet, darkSpecks } = cover as unknown as Tint;
  const sheet = site && sheetOf(site);
  const wash = [cover.theme, sheet, tint, saturation, neutral, darkSheet, darkSpecks].join(' ');
  const look = useMemo<CoverLook | undefined>(() => {
    if (!sheet) return undefined;
    if (material !== 'pulp') return lookOf(materials[material], dials);
    const picked = themes[cover.theme as ThemeName] ?? readTheme();
    const toned = themed(dials as unknown as PulpTones, picked, {
      tint,
      saturation,
      neutral,
      darkSheet,
      darkSpecks,
    });
    return lookOf(materials.pulp, { ...dials, ...toned });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [material, dials, wash]);
  const lettered = useMemo(
    () => ({ text: cover.label, size: cover.labelSize, height: cover.labelHeight }),
    [cover.label, cover.labelSize, cover.labelHeight],
  );

  return (
    <Cover
      key={replays}
      look={look}
      label={lettered}
      reveal={reveal}
      wash={wash}
      className="font-libertinus"
    />
  );
}
