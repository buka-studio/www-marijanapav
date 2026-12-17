import { cn } from '~/src/util';

// Viewfinder over the camera roll photos: accent-colour corners and a small + in the middle.
// On hover the corners close in.
const ease = 'transition-all duration-300 ease-out';

export default function CameraRollOverlay() {
  return (
    <div className="absolute inset-3">
      {/* corners */}
      <div className={cn('absolute inset-0', ease, 'group-hover:inset-3')}>
        {[
          'top-0 left-0 border-t border-l',
          'top-0 right-0 border-t border-r',
          'bottom-0 left-0 border-b border-l',
          'bottom-0 right-0 border-b border-r',
        ].map((c) => (
          <span key={c} className={cn('border-theme-1 absolute size-4', c)} />
        ))}
      </div>

      {/* + */}
      <span className="absolute top-1/2 left-1/2 size-3 -translate-x-1/2 -translate-y-1/2">
        <span className="absolute top-1/2 left-0 h-px w-full bg-white/80" />
        <span className="absolute top-0 left-1/2 h-full w-px bg-white/80" />
      </span>
    </div>
  );
}
