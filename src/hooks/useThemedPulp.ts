import { useSyncExternalStore } from 'react';

import {
  pulpLook,
  pulpTones,
  themed,
  type CoverLook,
  type Theme,
} from '~/src/components/Sketchbook';

const GREY = '#1e1e1e';

export function readTheme(): Theme {
  const root = document.documentElement;
  const accent = getComputedStyle(root).getPropertyValue('--theme-1').trim();

  return {
    accent: accent || GREY,
    dark: Array.from(root.classList).some((name) => /^theme-(.+-)?dark$/.test(name)),
  };
}

// the sketchbook's pulp in the site's theme, made once for each
class ThemedPulp {
  private theme = '';
  private look?: CoverLook;

  public subscribe = (changed: () => void) => {
    const observer = new MutationObserver(changed);
    observer.observe(document.documentElement, { attributeFilter: ['class'] });

    return () => observer.disconnect();
  };

  public read = () => {
    const theme = readTheme();
    const key = `${theme.accent} ${theme.dark}`;
    if (key !== this.theme) {
      this.theme = key;
      this.look = pulpLook(themed(pulpTones, theme));
    }

    return this.look;
  };
}

const site = new ThemedPulp();
const unknown = () => undefined;

// until the page's script has run only light or dark is known: the unthemed pulp of each
export const plainPulp = {
  light: pulpLook(themed(pulpTones, { accent: GREY, dark: false })),
  dark: pulpLook(themed(pulpTones, { accent: GREY, dark: true })),
};

// undefined on the server and until the page is the browser's
export default function useThemedPulp() {
  return useSyncExternalStore(site.subscribe, site.read, unknown);
}
