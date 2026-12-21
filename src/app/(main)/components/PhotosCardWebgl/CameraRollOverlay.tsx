const corner =
  'border-theme-1 absolute size-4 in-[.theme-light:not(.theme-red,.theme-green,.theme-blue)]:border-theme-4';

export default function CameraRollOverlay() {
  return (
    <div className="absolute inset-3">
      <div className="absolute inset-0 transition-all duration-300 ease-out group-hover:inset-3">
        <span className={`${corner} top-0 left-0 border-t border-l`} />
        <span className={`${corner} top-0 right-0 border-t border-r`} />
        <span className={`${corner} bottom-0 left-0 border-b border-l`} />
        <span className={`${corner} right-0 bottom-0 border-r border-b`} />
      </div>

      <span className="absolute top-1/2 left-1/2 size-3 -translate-x-1/2 -translate-y-1/2">
        <span className="absolute top-1/2 left-0 h-px w-full bg-white/80" />
        <span className="absolute top-0 left-1/2 h-full w-px bg-white/80" />
      </span>
    </div>
  );
}
