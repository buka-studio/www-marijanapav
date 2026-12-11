import { Caveat } from 'next/font/google';

import './SketchbookOwner.css';

const hand = Caveat({ subsets: ['latin', 'latin-ext'], weight: ['500'], preload: false });

const owner = ['Marijana Pavlinić', 'marijana@buka.studio'];
const lines = 4;

export default function SketchbookOwner() {
  return (
    <div className="sketchbook-card-owner font-libertinus">
      <p>In case of loss, please return to:</p>
      {Array.from({ length: lines }, (_, line) => (
        <p key={line} className="sketchbook-card-owner-line">
          {owner[line] && <span className={hand.className}>{owner[line]}</span>}
        </p>
      ))}
      <p className="sketchbook-card-owner-reward">
        As a reward: $ <span className="sketchbook-card-owner-line" />
      </p>
    </div>
  );
}
