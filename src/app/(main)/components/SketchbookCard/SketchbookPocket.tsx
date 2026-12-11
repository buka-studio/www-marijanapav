import { useRef, useState } from 'react';

import './SketchbookPocket.css';

const stickers = [
  { name: 'ticket', src: '/home/sketchbook/stickers/Zet.svg', width: 286, height: 295 },
  { name: 'key', src: '/home/sketchbook/stickers/Cmd-key.svg', width: 148, height: 153 },
  { name: 'stamp', src: '/home/sketchbook/stickers/Stamp1.svg', width: 165, height: 212 },
  { name: 'mark', src: '/home/sketchbook/stickers/Copyright.svg', width: 116, height: 136 },
];

export default function SketchbookPocket() {
  const [open, setOpen] = useState(false);
  const byFinger = useRef(false);

  return (
    <div
      className="sketchbook-card-pocket"
      aria-hidden="true"
      data-open={open ? '' : undefined}
      onPointerEnter={(event) => event.pointerType === 'mouse' && setOpen(true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && setOpen(false)}
      onPointerDown={(event) => {
        byFinger.current = event.pointerType !== 'mouse';
      }}
      onClick={() => byFinger.current && setOpen((was) => !was)}
    >
      <div className="sketchbook-card-pocket-inside" />
      {stickers.map(({ name, ...image }) => (
        // eslint-disable-next-line @next/next/no-img-element -- an SVG, which next/image doesn't optimise
        <img
          key={name}
          {...image}
          alt=""
          draggable={false}
          className={`sketchbook-card-pocket-slip sketchbook-card-pocket-${name}`}
        />
      ))}
      <div className="sketchbook-card-pocket-front">
        <div />
      </div>
    </div>
  );
}
