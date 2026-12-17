import { Fragment } from 'react';

import MousePositionVarsSetter from '~/src/components/MousePositionVarsSetter';

import {
  AboutCard,
  BioCard,
  BukaCard,
  CodeCard,
  ColorThemeCard,
  ExperienceCard,
  NotesCard,
  PantoneCard,
  PhotosCardWebgl,
  SketchbookCard,
  SketchbookCardOpen,
  SketchbookRoom,
  SkewedStampsCard,
  SneakPeekCard,
  StatusCard,
} from './components';
import Header from './components/Header';
import Heading from './components/Heading';
import MouseGlow from './components/MouseGlow';
import SectionDivider from './components/SectionDivider';

import './page.css';

import SystemMetricsCollector from '~/src/lib/SystemMetricsCollector';
import { preloadImage } from '~/src/util';

import { photosAtlas } from './components/PhotosCardWebgl/atlas';

const getCards = (sketchbookOpen: boolean) => [
  { gridArea: '👋', Component: BioCard },
  { gridArea: '👔', Component: ExperienceCard },
  { gridArea: '💯', Component: BukaCard },
  { gridArea: '💬', Component: StatusCard },
  { gridArea: '📌', Component: AboutCard },
  { gridArea: '🖌️', Component: PantoneCard },
  { gridArea: '🎨', Component: ColorThemeCard },
  { gridArea: '👀', Component: SneakPeekCard },
  { gridArea: '🖼️', Component: PhotosCardWebgl },
  { gridArea: '🧪', Component: CodeCard },

  { gridArea: '👩‍💻', Component: sketchbookOpen ? SketchbookCardOpen : SketchbookCard },
  { gridArea: '💌', Component: SkewedStampsCard },
  { gridArea: '📝', Component: NotesCard },
];

type HomeProps = { sketchbookOpen?: boolean };

export default async function Home({ sketchbookOpen = false }: HomeProps) {
  preloadImage(photosAtlas.src, 'anonymous');
  const metrics = await SystemMetricsCollector.collect();

  const Room = sketchbookOpen ? SketchbookRoom : Fragment;

  return (
    <Room>
      <div>
        <Header />
        <MousePositionVarsSetter />
        <MouseGlow />
        <div className="flex flex-col px-5 py-5 md:py-12">
          <main className="pb-12">
            <Heading className="mb-16 md:mb-20" />
            <div className="home-cards">
              {getCards(sketchbookOpen).map(({ gridArea, Component }, i) => (
                <div key={i} style={{ gridArea }}>
                  <Component currentCount={metrics.counters.sneakPeekActions} metrics={metrics} />
                </div>
              ))}
              {/* splits the work cards above from the playground below */}
              <div style={{ gridArea: '🎪' }}>
                <SectionDivider />
              </div>
            </div>
          </main>
        </div>
      </div>
    </Room>
  );
}
