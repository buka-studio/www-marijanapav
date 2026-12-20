import Link from 'next/link';
import { ReactNode } from 'react';

import {
  ArrowRightIcon,
  BlueskyIcon,
  GithubIcon,
  LinkedinIcon,
  TwitterIcon,
} from '~/src/components/icons';
import Button from '~/src/components/ui/Button';
import TextLink from '~/src/components/ui/TextLink';
import { cn } from '~/src/util';

const social = [
  {
    url: 'https://twitter.com/marijanapav',
    Icon: TwitterIcon,
    attrs: { 'aria-label': 'Go to Twitter' },
  },
  {
    url: 'https://github.com/marijanapav',
    Icon: GithubIcon,
    attrs: { 'aria-label': 'Go to GithHub' },
  },
  {
    url: 'https://www.linkedin.com/in/marijana-pavlinic/',
    Icon: LinkedinIcon,
    attrs: { 'aria-label': 'Go to LinkedIn' },
  },
  {
    url: 'https://bsky.app/profile/marijanapav.com',
    Icon: BlueskyIcon,
    attrs: { 'aria-label': 'Go to Bluesky' },
  },
];

const linkClass =
  'hover:text-theme-1 font-semibold underline decoration-from-font underline-offset-2';

export function BioText({ className, avatar }: { className?: string; avatar?: ReactNode }) {
  return (
    <p className={cn('panel text-text-primary text-sm leading-6', className)}>
      I&apos;m{avatar ? <> {avatar}</> : null} a Brand Designer at{' '}
      <TextLink className={linkClass} href="https://vercel.com/home">
        Vercel
      </TextLink>
      , working across brand, web, and code in the devtools space. Before that, I was at{' '}
      <TextLink className={linkClass} href="https://livekit.com">
        LiveKit
      </TextLink>{' '}
      and{' '}
      <TextLink className={linkClass} href="https://supabase.com">
        Supabase
      </TextLink>
      , where I helped shape their brand and websites as they grew, which pulled me deeper into
      frontend and building what I design. I&apos;m based in Croatia, where I also co-run{' '}
      <TextLink className={linkClass} href="https://www.buka.studio">
        Buka Studio
      </TextLink>{' '}
      with my partner.
    </p>
  );
}

export function BioLinks({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'text-text-primary flex flex-col items-start justify-between gap-4 md:flex-row md:items-center',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm">See what I&apos;ve been doing on</span>
        <div className="flex gap-2">
          {social.map(({ url, Icon, attrs }) => (
            <a
              target="_blank"
              rel="noreferrer noopener"
              key={url}
              href={url}
              className="hover text-theme-2 hover:text-theme-1 cursor-pointer rounded-full transition-all duration-200"
              {...attrs}
            >
              <Icon />
            </a>
          ))}
        </div>
      </div>
      <Button
        className="mt-2 whitespace-nowrap lg:mt-0"
        iconRight={<ArrowRightIcon />}
        render={<Link href="/contact" />}
      >
        Let&apos;s talk
      </Button>
    </div>
  );
}
