import type { Metadata } from 'next';

import Home from '../Home';
import { SKETCHBOOK_TITLE } from '../titles';

export const metadata: Metadata = {
  title: SKETCHBOOK_TITLE,
  description: 'A collection of sketches, experiments and unfinished ideas',
};

export default function Page() {
  return <Home sketchbookOpen />;
}
