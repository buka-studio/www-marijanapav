import { ArrowUpRight } from 'lucide-react';
import { ReactNode } from 'react';

import CardTitle from '~/src/components/ui/CardTitle';

import Card from './Card';

type Article = {
  publication: string;
  title: ReactNode;
  href: string;
  date: string; // e.g. 'Dec 2026'
};

// Add new articles/interviews here — newest first.
const articles: Article[] = [
  {
    publication: 'Codrops',
    title: (
      <>
        Matter of Making: <em>Just</em> a Designer
      </>
    ),
    href: 'https://tympanus.net/codrops/2026/12/01/marijana-pavlinic-just-a-designer/',
    date: 'Dec 2026',
  },
  {
    publication: 'Codrops',
    title: 'Building the Stamp site',
    href: 'https://tympanus.net/codrops/2026/06/09/building-an-interactive-digital-stamp-collection-with-shaders-postcards-and-playful-inspection/',
    date: 'Jun 2026',
  },
  {
    publication: 'workspaces.xyz',
    title: 'Marijana Pavlinić’s workspace',
    href: 'https://www.workspaces.xyz/p/489-marijana-pavlinic',
    date: 'Jun 2025',
  },
  {
    publication: 'Supabase blog',
    title: 'How design works at Supabase',
    href: 'https://supabase.com/blog/how-design-works-at-supabase',
    date: 'Dec 2023',
  },
];

export default function AboutCard() {
  return (
    <Card>
      <div className="flex flex-col justify-between px-2">
        <CardTitle variant="mono" className="mb-12">
          Featured in
        </CardTitle>
        <ul className="flex flex-col text-sm">
          {articles.map((a) => (
            <li key={a.href} className="border-panel-border border-t first:border-none">
              <a
                href={a.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group hover:text-main-accent flex items-center gap-2 py-2 transition-colors"
              >
                <span className="flex min-w-0 flex-1 items-center gap-1">
                  <span className="truncate">{a.title}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                </span>
                <span className="text-text-primary/50 hidden shrink-0 md:inline">
                  {a.publication} · <span className="tabular-nums">{a.date}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
