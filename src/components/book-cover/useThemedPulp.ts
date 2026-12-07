import { useEffect, useMemo } from 'react';

import useThemeKey from '~/src/hooks/useThemeKey';

import { srgb } from './CoverPress';
import { pulpLook, pulpTones, type CoverLook } from './look';
import { themed, type Theme } from './tint';

type ThemedPulp = { look: CoverLook; wash: string };

const PLAIN = '#1e1e1e';

const hex = (colour: string) =>
  `#${srgb(colour)
    .map((channel) =>
      Math.round(channel * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

export function readTheme(): Theme {
  const root = document.documentElement;
  const accent = getComputedStyle(root).getPropertyValue('--theme-1').trim();
  return {
    accent: accent ? hex(accent) : PLAIN,
    dark: Array.from(root.classList).some((name) => /^theme-(.+-)?dark$/.test(name)),
  };
}

let latest: ThemedPulp | undefined;

// one look per set of tones, so every cover on the page shares it and only a real change washes
function pulpNow(): ThemedPulp {
  const tones = themed(pulpTones, readTheme());
  const wash = Object.values(tones).join(' ');
  if (latest?.wash !== wash) latest = { look: pulpLook(tones), wash };
  return latest;
}

// the pulp in the site's theme, and its sheet colour published for whatever else is made of the board
export default function useThemedPulp(): Partial<ThemedPulp> {
  const themeKey = useThemeKey();
  const pulp = useMemo(
    () => (typeof document === 'undefined' ? undefined : pulpNow()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [themeKey],
  );
  const sheet = pulp?.look.dials.colour;
  useEffect(() => {
    if (sheet) document.documentElement.style.setProperty('--book-cover-sheet', String(sheet));
  }, [sheet]);

  return pulp ?? {};
}
