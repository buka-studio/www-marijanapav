'use client';

import type Lenis from 'lenis';
import { useLenis } from 'lenis/react';
import { useEffect, useMemo } from 'react';

import { RollGesture } from './RollGesture';

export default function LenisSync({
  lenisRef,
  stride,
  loopWidth,
  reduceMotion,
  onPhotoChange,
}: {
  lenisRef: React.MutableRefObject<Lenis | undefined>;
  stride: number;
  loopWidth: number;
  reduceMotion: boolean;
  onPhotoChange: (index: number) => void;
}) {
  const lenis = useLenis();
  const hasStride = stride > 1;
  const gesture = useMemo(
    () => (lenis && hasStride ? new RollGesture(lenis, onPhotoChange) : undefined),
    [lenis, hasStride, onPhotoChange],
  );

  useEffect(() => {
    lenis?.resize();
  }, [lenis, loopWidth]);

  useEffect(() => {
    gesture?.tune({ stride, reduceMotion });
  }, [gesture, stride, reduceMotion]);

  useEffect(() => gesture?.attach(), [gesture]);

  useLenis((instance) => {
    lenisRef.current = instance;
  });

  return null;
}
