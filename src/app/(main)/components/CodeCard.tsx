'use client';

import { ArrowUpRight, FolderClosed, FolderLock, FolderOpen } from 'lucide-react';

import CardTitle from '~/src/components/ui/CardTitle';
import {
  Tree,
  TreeGroup,
  TreeItem,
  TreeItemHint,
  TreeItemIndicator,
  TreeItemLabel,
  TreeItemSpacer,
} from '~/src/components/ui/Tree';

import Card from './Card';

const directoryData: DirectoryItem[] = [
  {
    name: 'buka-studio',
    githubUrl: 'https://github.com/buka-studio',
    children: [
      {
        name: 'echotab',
        githubUrl: 'https://github.com/buka-studio/echotab',
      },
      {
        name: 'cfntd.site',
        githubUrl: 'https://github.com/buka-studio/cfntd',
        isPrivate: true,
      },
      {
        name: 'www-marijanapav',
        githubUrl: 'https://github.com/buka-studio/www-marijanapav',
        children: [
          {
            name: 'stamps',
            githubUrl: 'https://github.com/buka-studio/www-marijanapav/tree/main/src/app/stamps',
          },
          {
            name: 'playground',
            isLocked: true,
          },
          {
            name: 'sketchbook',
            isLocked: true,
          },
        ],
      },
    ],
  },
  {
    name: 'marijanapav',
    githubUrl: 'https://github.com/marijanapav?tab=repositories',
    children: [
      {
        name: 'text-to-ascii',
        githubUrl: 'https://github.com/marijanapav/text-to-ascii',
      },
      {
        name: 'cutting-mat',
        isPrivate: true,
      },
      {
        name: 'geist-pixel-icons',
        isPrivate: true,
      },
      {
        name: 'geist-impact',
        isPrivate: true,
      },
      {
        name: 'photo-gallery',
        isLocked: true,
      },
    ],
  },
];

type DirectoryItem = {
  name: string;
  isLocked?: boolean;
  isPrivate?: boolean;
  githubUrl?: string;
  children?: DirectoryItem[];
};

const tightlyNested = new Set(['www-marijanapav', 'marijanapav']);

function branchNames(items: DirectoryItem[]): string[] {
  return items.flatMap((item) => (item.children ? [item.name, ...branchNames(item.children)] : []));
}

function Directories({ items }: { items: DirectoryItem[] }) {
  return items.map((item) => {
    const href = item.isLocked ? undefined : item.githubUrl;

    return (
      <TreeItem
        key={item.name}
        value={item.name}
        disabled={!href && (item.isLocked || !item.children)}
      >
        <TreeItemLabel
          render={
            href ? (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${item.name} on GitHub`}
              />
            ) : undefined
          }
        >
          {({ expanded }) => (
            <>
              {item.children ? <TreeItemIndicator /> : <TreeItemSpacer />}
              <DirectoryIcon item={item} expanded={expanded} />
              <span className="min-w-0 flex-1 truncate">{item.name}</span>
              {href && (
                <TreeItemHint className="text-text-primary">
                  <ArrowUpRight className="size-4" />
                </TreeItemHint>
              )}
            </>
          )}
        </TreeItemLabel>
        {item.children && (
          <TreeGroup className={tightlyNested.has(item.name) ? 'ml-2 pl-2' : undefined}>
            <Directories items={item.children} />
          </TreeGroup>
        )}
      </TreeItem>
    );
  });
}

function DirectoryIcon({ item, expanded }: { item: DirectoryItem; expanded: boolean }) {
  const Icon =
    item.isPrivate || (item.isLocked && !expanded)
      ? FolderLock
      : expanded
        ? FolderOpen
        : FolderClosed;

  return <Icon aria-hidden className="mr-1.5 size-4 shrink-0" />;
}

export default function CodeCard() {
  return (
    <Card>
      <div className="flex h-full min-h-0 flex-col justify-between gap-3">
        <CardTitle variant="mono" className="shrink-0">
          Exploring code
        </CardTitle>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <Tree
            aria-label="Code repositories"
            mode="none"
            expandOnPress={false}
            defaultExpanded={branchNames(directoryData)}
            className="mt-auto pb-2"
          >
            <Directories items={directoryData} />
          </Tree>
        </div>
      </div>
    </Card>
  );
}
