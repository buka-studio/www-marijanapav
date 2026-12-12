import './SketchbookOwner.css';

const lines = 4;

export default function SketchbookOwner() {
  return (
    <div className="sketchbook-card-owner font-libertinus">
      <p>In case of loss, please return to:</p>
      {Array.from({ length: lines }, (_, line) => (
        <p key={line} className="sketchbook-card-owner-line" />
      ))}
      <p className="sketchbook-card-owner-reward">
        As a reward: $ <span className="sketchbook-card-owner-line" />
      </p>
    </div>
  );
}
