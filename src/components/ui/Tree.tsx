'use client';

import {
  TreeGroup as TreeBranch,
  TreeItemIndicator as TreeIndicator,
  TreeItemLabel as TreeLabel,
  TreeItem as TreeNode,
  Tree as TreeRoot,
} from '@ui-sdk/react/tree';
import { motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import * as React from 'react';

import { cn } from '~/src/util';

type Styled<Part extends React.ElementType> = Omit<React.ComponentProps<Part>, 'className'> & {
  className?: string;
};

function Tree({ className, ...props }: Styled<typeof TreeRoot>) {
  return <TreeRoot className={cn('flex flex-col gap-1 text-sm', className)} {...props} />;
}

function TreeItem({ className, ...props }: Styled<typeof TreeNode>) {
  return (
    <TreeNode
      className={cn(
        'outline-none select-none [&:focus-visible>[data-slot=tree-label]]:outline-2',
        className,
      )}
      {...props}
    />
  );
}

function TreeItemLabel({ className, ...props }: Styled<typeof TreeLabel>) {
  return (
    <TreeLabel
      className={cn(
        'group/tree-label text-text-secondary hover:bg-panel-border hover:text-text-primary outline-text-primary flex w-full min-w-0 items-center rounded-md px-2 py-1 text-left -outline-offset-1 transition-[color]',
        'data-branch:text-text-primary data-branch:hover:text-main-accent',
        className,
      )}
      {...props}
    />
  );
}

function TreeItemIndicator({ className, children, ...props }: Styled<typeof TreeIndicator>) {
  return (
    <TreeIndicator
      className={cn('mr-1 flex size-4 shrink-0 items-center justify-center', className)}
      {...props}
    >
      {children ?? ((state) => <TreeChevron expanded={state.expanded} />)}
    </TreeIndicator>
  );
}

function TreeChevron({ expanded }: { expanded: boolean }) {
  return (
    <motion.span
      aria-hidden
      className="flex"
      initial={false}
      animate={{ rotate: expanded ? 0 : -90 }}
      transition={{ type: 'spring', bounce: 0.5, duration: 0.6 }}
    >
      <ChevronDown className="size-4" />
    </motion.span>
  );
}

function TreeItemSpacer({ className, ...props }: React.ComponentProps<'span'>) {
  return <span aria-hidden className={cn('mr-1 w-4 shrink-0', className)} {...props} />;
}

function TreeItemHint({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      aria-hidden
      className={cn(
        'ml-2 flex shrink-0 opacity-0 transition-opacity group-hover/tree-label:opacity-100 [[data-slot=tree-item]:focus-visible>[data-slot=tree-label]>&]:opacity-100',
        className,
      )}
      {...props}
    />
  );
}

function TreeGroup({ className, ...props }: Styled<typeof TreeBranch>) {
  return (
    <TreeBranch
      className={cn('border-panel-overlay mt-1 ml-4 border-l pl-4', className)}
      {...props}
    />
  );
}

export {
  Tree,
  TreeGroup,
  TreeItem,
  TreeItemHint,
  TreeItemIndicator,
  TreeItemLabel,
  TreeItemSpacer,
};
