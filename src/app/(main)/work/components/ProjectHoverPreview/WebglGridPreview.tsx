'use client';

import { useReducedMotion } from 'framer-motion';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useErrorBoundary } from 'react-error-boundary';

import { gridMetrics, type HoverPreviewRendererProps } from './grid';
import { PREVIEW_CELL_WIDTH, PREVIEW_GAP } from './params';
import { Preview } from './Preview';
import { usePreviewCenter } from './usePreviewCenter';

export default function WebglGridPreview({
  projects,
  centerIndex,
  active = true,
}: HoverPreviewRendererProps) {
  const { cellWidth, cellHeight } = gridMetrics(PREVIEW_CELL_WIDTH, PREVIEW_GAP);
  const center = usePreviewCenter(centerIndex);
  const reduceMotion = Boolean(useReducedMotion());
  const hostRef = useRef<HTMLDivElement>(null);
  const { showBoundary } = useErrorBoundary();
  const [preview] = useState(() => new Preview(center));

  useLayoutEffect(() => {
    preview.listen(showBoundary);
  }, [preview, showBoundary]);

  useLayoutEffect(() => {
    preview.mount(hostRef.current!);

    return () => preview.unmount();
  }, [preview]);

  useEffect(() => {
    preview.tune({ projects, reduceMotion });
  }, [preview, projects, reduceMotion]);

  useEffect(() => {
    preview.play(active);
  }, [preview, active]);

  return (
    <div
      ref={hostRef}
      className="relative overflow-hidden"
      style={{ width: cellWidth, height: cellHeight }}
    />
  );
}
