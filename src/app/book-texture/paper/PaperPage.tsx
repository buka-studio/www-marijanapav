import sketch from '~/public/home/sketchbook/sketch_1_right.webp';

const HATCHES = Array.from({ length: 14 }, (_, stroke) => stroke);

export default function PaperPage({ ink }: { ink: string }) {
  return (
    <article className="paper-texture-page" style={{ color: ink }}>
      <p className="paper-texture-plate font-mono">Plate I</p>
      <h3 className="font-libertinus">The grain of the sheet</h3>
      <p className="paper-texture-body font-libertinus">
        Uncoated paper is a felt of fibres. Held to the light it clouds where the pulp settled
        thick, and under a low lamp the surface rises in a fine tooth that takes ink unevenly, so a
        drawn line keeps a slightly broken edge.
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="paper-texture-sketch" src={sketch.src} alt="" draggable={false} />
      <svg className="paper-texture-marks" viewBox="0 0 200 36" aria-hidden>
        <rect x="1" y="4" width="28" height="28" fill="currentColor" />
        <g stroke="currentColor" strokeWidth="0.7" strokeLinecap="round" fill="none">
          {HATCHES.map((stroke) => (
            <path key={stroke} d={`M${42 + stroke * 3.6} 31 l9 -26`} />
          ))}
          <circle cx="126" cy="18" r="13.5" />
          <path d="M150 30 q8 -30 16 -12 t16 -8 t16 6" strokeWidth="1.3" />
          <path d="M150 33 h48" strokeWidth="0.35" />
        </g>
      </svg>
      <p className="paper-texture-folio font-libertinus">12</p>
    </article>
  );
}
