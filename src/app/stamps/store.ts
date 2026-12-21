import { create } from 'zustand';

import { afterNextPaint } from '~/src/util';

import { CollectionType } from './constants';

function restLoupe() {
  return {
    loupeCoords: { x: 0, y: 0 },
    loupeScale: 2,
  };
}

function deselected() {
  return {
    selectedStampId: '',
    isZoomed: false,
    ...restLoupe(),
  };
}

function clearedSelection() {
  return {
    ...deselected(),
    shownStampId: '',
  };
}

interface StampStore {
  selectedStampId: string;
  shownStampId: string;
  collection: CollectionType;
  isZoomed: boolean;
  loupeCoords: { x: number; y: number };
  loupeScale: number;
  stampsDrawerOpen: boolean;
  overlayOpen: boolean;
  selectStamp: (selectedStampId: string) => void;
  deselectStamp: () => void;
  setZoomed: (isZoomed: boolean) => void;
  setLoupeCoords: (loupeCoords: { x: number; y: number }) => void;
  setLoupeScale: (loupeScale: number) => void;
  setCollection: (collection: CollectionType) => void;
  setStampsDrawerOpen: (stampsDrawerOpen: boolean) => void;
  setOverlayOpen: (overlayOpen: boolean) => void;
}

export const useStampStore = create<StampStore>((set) => {
  const showSelectionAfterItsMotionStarts = () =>
    afterNextPaint(() => set((state) => ({ shownStampId: state.selectedStampId })));

  return {
    selectedStampId: '',
    shownStampId: '',
    collection: 'typographic' as CollectionType,
    isZoomed: false,
    ...restLoupe(),
    stampsDrawerOpen: false,
    overlayOpen: false,
    selectStamp: (selectedStampId) => {
      set({
        selectedStampId,
        isZoomed: false,
        ...restLoupe(),
      });
      showSelectionAfterItsMotionStarts();
    },
    deselectStamp: () => {
      set(deselected());
      showSelectionAfterItsMotionStarts();
    },
    setZoomed: (isZoomed) => set({ isZoomed }),
    setLoupeCoords: (loupeCoords) => set({ loupeCoords }),
    setLoupeScale: (loupeScale) => set({ loupeScale }),
    setCollection: (collection) => set({ collection, ...clearedSelection() }),
    setStampsDrawerOpen: (stampsDrawerOpen) => {
      if (stampsDrawerOpen) {
        set({ stampsDrawerOpen: true });
        return;
      }
      set({ stampsDrawerOpen: false, ...clearedSelection() });
    },
    setOverlayOpen: (overlayOpen) => set({ overlayOpen }),
  };
});
