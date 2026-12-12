'use client';

import { createDialogController } from '@ui-sdk/react/dialog';
import { createContext, use, useState, type ReactNode } from 'react';

import { defaultBookmark } from './pages';
import RestingBook from './RestingBook';
import SketchbookCardFrame from './SketchbookCardFrame';
import SketchbookDialog from './SketchbookDialog';

const RestContext = createContext<RestingBook | null>(null);

function bringIntoView(scene: HTMLDivElement | null) {
  scene?.scrollIntoView({ block: 'center', behavior: 'instant' });
}

// the sketchbook's own page: its book is open as the page arrives, over everything on it
function SketchbookRoom({ children }: { children?: ReactNode }) {
  const [rest] = useState(() => new RestingBook());
  const [dialog] = useState(() => createDialogController());

  return (
    <RestContext value={rest}>
      {children}
      <SketchbookDialog arrived bookmark={defaultBookmark} rest={rest} controller={dialog} />
    </RestContext>
  );
}

export default function SketchbookCardOpen() {
  const rest = use(RestContext);
  if (!rest) throw new Error('<SketchbookCardOpen> must be inside <SketchbookRoom>.');

  return <SketchbookCardFrame rest={rest} sceneRef={bringIntoView} />;
}

export { SketchbookRoom };
