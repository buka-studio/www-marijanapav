import Image from 'next/image';

import PhotoSrc from '~/public/home/me-desk.jpg';

import './BioPhoto.css';

export default function BioPhoto() {
  return (
    <div className="bio-photo absolute inset-x-0 top-0 -bottom-[24px] md:-bottom-[32px]">
      <Image
        src={PhotoSrc}
        alt="Marijana sitting at her desk"
        fill
        placeholder="blur"
        priority
        quality={90}
        sizes="(max-width: 768px) 100vw, 800px"
        className="object-cover object-[34%_30%]"
      />
      <div className="bg-panel-overlay absolute inset-0 transition-colors duration-200" />
    </div>
  );
}
