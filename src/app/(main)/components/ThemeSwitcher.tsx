'use client';

import { useTheme } from 'next-themes';
import { Fragment } from 'react';

import useDidMount from '~/src/hooks/useDidMount';

const controls = [
  {
    value: 'dark',
    label: 'Dark',
    icon: (
      <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
        <path d="M10.5 1.8A6.5 6.5 0 1 0 14.2 12 5.6 5.6 0 0 1 10.5 1.8Z" fill="currentColor" />
      </svg>
    ),
  },
  {
    value: 'light',
    label: 'Light',
    icon: (
      <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
        <circle cx="8" cy="8" r="6.5" fill="currentColor" />
      </svg>
    ),
  },
  {
    value: 'system',
    label: 'System',
    icon: (
      <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
        <rect x="1.5" y="2.5" width="13" height="11" fill="currentColor" />
      </svg>
    ),
  },
];

export default function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const didMount = useDidMount();

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className="border-panel-border bg-panel-background flex items-center gap-1 rounded-full border px-2 py-1"
    >
      {controls.map(({ icon, value, label }, i) => (
        <Fragment key={value}>
          {i > 0 && (
            <span aria-hidden className="text-text-muted opacity-40 select-none">
              /
            </span>
          )}
          <label className="text-text-muted has-checked:text-text-primary outline-text-primary relative rounded-full p-1 opacity-40 outline-offset-1 transition-[color,opacity] duration-150 hover:opacity-80 has-checked:opacity-100 has-focus-visible:outline-2">
            <input
              type="radio"
              name="theme"
              value={value}
              aria-label={label}
              checked={didMount && theme === value}
              onChange={() => setTheme(value)}
              className="sr-only"
            />
            {icon}
          </label>
        </Fragment>
      ))}
    </div>
  );
}
