import type { Metadata } from 'next';

import Home from './Home';
import { HOME_TITLE } from './titles';

export const metadata: Metadata = {
  title: HOME_TITLE,
  description:
    'Designer and Illustrator working remotely from Croatia, deep diving into all things digital, crafting websites and brands.',
};

export default function Page() {
  return <Home />;
}
