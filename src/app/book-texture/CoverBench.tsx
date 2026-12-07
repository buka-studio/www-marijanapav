'use client';

import { useDialKit, useDialKitController } from 'dialkit';
import { useEffect, useMemo, useState } from 'react';

import {
  BookCover,
  hides,
  materialLabels,
  materials,
  themed,
  useThemedPulp,
  type CoverDials,
  type CoverLook,
  type HideName,
  type Material,
  type PulpTones,
  type Reveal,
  type Tint,
} from '~/src/components/book-cover';
import { readTheme } from '~/src/components/book-cover/useThemedPulp';

import { coverDials, revealDials, themes, tintDials, type ThemeName } from './cover-dials';

// ?material=leather&hide=black&label=&theme=red-dark set what the page starts with
export type CoverStart = { material?: string; hide?: string; label?: string; theme?: string };

export default function CoverBench({ material: first, hide: firstHide, label, theme }: CoverStart) {
  const [replays, setReplays] = useState(0);
  const site = useThemedPulp();
  const cover = useDialKit('Cover', {
    material: {
      type: 'select',
      options: materials.map((value) => ({ value, label: materialLabels[value] })),
      default: materials.includes(first as Material) ? first : 'pulp',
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
  const material = cover.material as Material;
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
  const wash = [cover.theme, site.wash, tint, saturation, neutral, darkSheet, darkSpecks].join(' ');
  const look = useMemo<CoverLook | undefined>(() => {
    if (!site.look) return undefined;
    if (material !== 'pulp') return { material, dials };
    const picked = themes[cover.theme as ThemeName] ?? readTheme();
    const toned = themed(dials as unknown as PulpTones, picked, {
      tint,
      saturation,
      neutral,
      darkSheet,
      darkSpecks,
    });
    return { material, dials: { ...dials, ...toned } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [material, dials, wash]);
  const lettered = useMemo(
    () => ({ text: cover.label, size: cover.labelSize, height: cover.labelHeight }),
    [cover.label, cover.labelSize, cover.labelHeight],
  );

  return (
    <BookCover
      key={replays}
      look={look}
      label={lettered}
      reveal={reveal}
      wash={wash}
      className="font-libertinus"
    />
  );
}
