import Image from 'next/image';

import PhotoSrc from '~/public/home/me-desk.jpg';

// Photo fills the top of the bio card (it's extended wide enough to cover it at any size) and
// fades out just as the text starts.
// Eased fade over the bottom --fade px, so it melts into the card instead of stopping on a line.
const FADE_UP =
  'linear-gradient(to top, transparent 0, rgba(0,0,0,0.04) calc(var(--fade) * 0.1), rgba(0,0,0,0.12) calc(var(--fade) * 0.2), rgba(0,0,0,0.25) calc(var(--fade) * 0.32), rgba(0,0,0,0.42) calc(var(--fade) * 0.45), rgba(0,0,0,0.6) calc(var(--fade) * 0.58), rgba(0,0,0,0.78) calc(var(--fade) * 0.72), rgba(0,0,0,0.92) calc(var(--fade) * 0.86), #000 var(--fade))';

export default function BioPhoto() {
  return (
    // the photo's area: from the top of the card to just under the start of the text
    <div
      className="absolute inset-x-0 top-0 -bottom-[24px] [--fade:100px] md:-bottom-[32px] md:[--fade:140px]"
      style={{ maskImage: FADE_UP, WebkitMaskImage: FADE_UP }}
    >
      <Image
        src={PhotoSrc}
        alt="Marijana sitting at her desk"
        fill
        placeholder="blur"
        priority
        quality={90}
        sizes="(max-width: 768px) 100vw, 800px"
        // keeps her face in frame as the card changes shape
        className="object-cover object-[34%_30%]"
      />
      <div className="bg-panel-overlay absolute inset-0 transition-colors duration-200" />
    </div>
  );
}
