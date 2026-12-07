export type Light = { x: number; y: number };

const RESTING: Light = { x: -0.5, y: -0.65 };
const GLIDE = 140;

// where the light comes from: -1..1 across and down the window, following the pointer
export function watchLight(onLight: (light: Light) => void) {
  let aim = RESTING;
  let at = RESTING;
  let frame = 0;
  let glided = 0;

  const glide = (now: number) => {
    const step = 1 - Math.exp(-Math.min(64, now - glided) / GLIDE);
    glided = now;
    const settled = Math.hypot(aim.x - at.x, aim.y - at.y) < 1e-3;
    at = settled ? aim : { x: at.x + (aim.x - at.x) * step, y: at.y + (aim.y - at.y) * step };
    frame = settled ? 0 : requestAnimationFrame(glide);
    onLight(at);
  };

  const point = (to: Light) => {
    aim = to;
    if (frame === 0) {
      glided = performance.now();
      frame = requestAnimationFrame(glide);
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    point({
      x: (event.clientX / window.innerWidth) * 2 - 1,
      y: (event.clientY / window.innerHeight) * 2 - 1,
    });
  };
  const onPointerGone = () => point(RESTING);

  const root = document.documentElement;
  root.addEventListener('pointermove', onPointerMove, { passive: true });
  root.addEventListener('pointerleave', onPointerGone);
  onLight(at);

  return () => {
    root.removeEventListener('pointermove', onPointerMove);
    root.removeEventListener('pointerleave', onPointerGone);
    cancelAnimationFrame(frame);
  };
}
