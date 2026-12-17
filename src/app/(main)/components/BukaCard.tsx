import { CfntdIcon, LinkIcon } from '~/src/components/icons';
import CardTitle from '~/src/components/ui/CardTitle';

import Card from './Card';

export default function BukaCard() {
  return (
    <Card className="h-full overflow-visible" containerClassName="overflow-visible">
      <div className="flex h-full flex-col justify-between gap-5 overflow-visible">
        <div className="flex justify-between">
          <CardTitle variant="mono" className="border-panel-border">
            Latest side-project
          </CardTitle>
        </div>
        {/* icon tile matches the height of the name; the arrow shows on hover */}
        <a
          className="group font-archivo flex w-fit items-center gap-3 overflow-visible rounded-lg text-2xl md:text-3xl"
          href="https://cfntd.site"
          target="_blank"
          rel="noopener noreferrer"
        >
          <span className="border-theme-2 bg-theme-4 relative isolate flex size-9 shrink-0 items-center justify-center overflow-visible rounded-[9px] border md:size-10 md:rounded-[10px]">
            <CfntdIcon
              className="text-theme-1 [&_.ping]:animate-cfntd-pulse-soft size-6 shrink-0 overflow-visible **:origin-center **:transform-fill md:size-7"
              aria-hidden
            />
          </span>
          cfntd.site
          <LinkIcon className="h-7 w-7 rounded-full p-1 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 md:h-8 md:w-8" />
        </a>
        <p className="text-text-primary text-sm">
          A small coffee archive for specialty coffee enthusiasts—keeping track of roasters, beans,
          and brews in one place. Still brewing.
        </p>
      </div>
    </Card>
  );
}
