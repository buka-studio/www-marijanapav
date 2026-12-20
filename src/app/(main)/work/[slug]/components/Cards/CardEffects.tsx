'use client';

import { Dialog, DialogClose, DialogContent } from '@ui-sdk/react/dialog';

import { ExitIcon } from '~/src/components/icons';
import Button from '~/src/components/ui/Button';

import './CardEffects.css';

import Solitaire from './Solitaire';

export default function Effects({ onClose, effect }: { effect?: string; onClose?: () => void }) {
  return (
    <Dialog open={Boolean(effect)} onOpenChange={onClose} modal={false}>
      <DialogContent
        inline
        className="effects-content fixed top-1/2 left-1/2 z-10 h-full w-full -translate-x-1/2 -translate-y-1/2 bg-white/70 in-[.theme-dark]:bg-black/50"
      >
        <DialogClose
          className="fixed top-5 right-5 z-10 text-lg"
          render={<Button aria-label="Close" iconLeft={<ExitIcon />} />}
        />
        {effect === 'solitaire' && <Solitaire cardSrc="" />}
        {/* {effect === 'memory' && <Memory />} */}
        {/* {effect === 'house-of-cards' && <HouseOfCards />} */}
      </DialogContent>
    </Dialog>
  );
}
