'use client';

import { useTheme } from 'next-themes';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

import './cards.css';

import useResizeRef from '~/src/hooks/useResizeRef';
import { cn, oklabToHex } from '~/src/util';

import useColorTheme from './useColorTheme';

const lerpFactor = 5;
const rafFPS = 10;
const cellsOnLongSide = 50;

type Pixels = Array<Array<number>>;

function addAlphaToHex(hex: string, alpha: number) {
  const hexAlpha = Math.round(alpha * 255).toString(16);
  return hex + hexAlpha;
}

function getCurrColorsForSteps() {
  const root = document.querySelector(':root')!;
  const styles = getComputedStyle(root);
  const alphas = [1, 1, 0.6, 0.4, 0.2, 0.1];

  const colors = [
    styles.getPropertyValue('--theme-1'),
    styles.getPropertyValue('--theme-2'),
    styles.getPropertyValue('--theme-2'),
    styles.getPropertyValue('--theme-3'),
    styles.getPropertyValue('--theme-3'),
    styles.getPropertyValue('--theme-3'),
  ].map((c, i) => addAlphaToHex(oklabToHex(c!)!, alphas[i]));

  return colors;
}

function channelToHex(channel: number) {
  const hex = channel.toString(16);
  return hex.length === 1 ? '0' + hex : hex;
}

const hexToRgb = (hex: string): [number, number, number, number] => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})?$/i.exec(hex);

  return result
    ? [
        parseInt(result[1], 16),
        parseInt(result[2], 16),
        parseInt(result[3], 16),
        parseInt(result[4], 16),
      ]
    : [0, 0, 0, 0];
};

function lerpColor(color1: string, color2: string, factor: number) {
  const [r1, g1, b1, a1] = hexToRgb(color1);
  const [r2, g2, b2, a2] = hexToRgb(color2);

  const r = Math.round(r1 + (r2 - r1) * factor);
  const g = Math.round(g1 + (g2 - g1) * factor);
  const b = Math.round(b1 + (b2 - b1) * factor);
  const a = Math.round(a1 + (a2 - a1) * factor);

  return '#' + [r, g, b, a].map(channelToHex).join('');
}

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function shuffle<T>(arr: T[]): T[] {
  return shuffleInPlace([...arr]);
}

function pickRandomIndices(arr: number[], amount: number): number[] {
  if (arr.length <= amount) return arr;

  const indices: number[] = [];
  while (indices.length < amount) {
    const index = Math.floor(Math.random() * arr.length);
    if (!indices.includes(index)) {
      indices.push(index);
    }
  }
  return indices;
}

function advancePixels(pixels: Pixels, steps: number, maxStep: number) {
  let wipPixels = structuredClone(pixels);

  const newPerStep = wipPixels[0].length / (maxStep - 3);

  for (let r = 0; r < wipPixels.length; r++) {
    let row = wipPixels[r];
    const uninit = row.filter((pixel) => pixel === 0).map((_, i) => i);
    const newlyInitIndices = pickRandomIndices(uninit, newPerStep);
    for (let c = 0; c < row.length; c++) {
      if (newlyInitIndices.includes(c) || row[c] > 0) {
        row[c] += steps % maxStep;
      }
    }
    wipPixels[r] = shuffle(row);
  }

  return wipPixels;
}

// Draws the grid so it fills the canvas exactly: a whole number of cells across and down, each
// cell's edges snapped to device pixels, so no half cells show at the edges.
function drawPixels(
  pixels: Pixels,
  canvas: HTMLCanvasElement,
  getColor?: (r: number, c: number) => string,
) {
  const rows = pixels.length;
  const cols = pixels[0]?.length ?? 0;
  if (!rows || !cols) return;

  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const colors = getColor ? null : getCurrColorsForSteps();
  const edge = (i: number, count: number, size: number) => Math.round((i * size) / count);

  for (let r = 0; r < rows; r++) {
    const y0 = edge(r, rows, canvas.height);
    const y1 = edge(r + 1, rows, canvas.height);
    for (let c = 0; c < cols; c++) {
      const x0 = edge(c, cols, canvas.width);
      const x1 = edge(c + 1, cols, canvas.width);
      ctx.fillStyle = getColor?.(r, c) || colors![pixels[r][c]];
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
  }
}

export default function PixelatedReveal({ step, maxSteps }: { step: number; maxSteps: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pixelsRef = useRef<Pixels>([]);

  const { colorTheme } = useColorTheme();
  const { resolvedTheme } = useTheme();

  function initPixels() {
    const canvas = canvasRef.current!;

    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const dpr = window.devicePixelRatio || 1;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    // about the same density as before (50 cells along the longer side), rounded so the cells
    // fit the card exactly in both directions
    const cell = Math.max(width, height) / cellsOnLongSide;
    const cols = Math.max(1, Math.round(width / cell));
    const rows = Math.max(1, Math.round(height / cell));

    pixelsRef.current = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
  }

  const currRaf = useRef<ReturnType<typeof requestAnimationFrame> | null>(null);
  const rafNTimes = useCallback((callback: (currN: number) => void, n: number, fps: number) => {
    let currN = 0;
    let lastFrameTime = 0;

    function loop(time: number) {
      const delta = time - lastFrameTime;
      if (delta > 1000 / fps) {
        callback(currN);
        currN++;
        lastFrameTime = time;
      }

      if (currN < n) {
        currRaf.current = requestAnimationFrame(loop);
      }
    }

    currRaf.current = requestAnimationFrame(loop);
  }, []);

  const drawPixelsTransition = useCallback(
    (from: Pixels, to: Pixels, canvas: HTMLCanvasElement) => {
      rafNTimes(
        (step) => {
          const colors = getCurrColorsForSteps();
          drawPixels(from, canvas, (r, c) => {
            return lerpColor(colors[from[r][c]], colors[to[r][c]], step / lerpFactor);
          });
        },
        lerpFactor,
        rafFPS,
      );
    },
    [rafNTimes],
  );

  const { ref, dimensions } = useResizeRef<HTMLDivElement>();
  useLayoutEffect(() => {
    const canvas = canvasRef.current!;
    if (!canvas) {
      return;
    }
    if (dimensions.width === 0 || dimensions.height === 0) {
      return;
    }

    initPixels();

    const newPixels = advancePixels(pixelsRef.current, step || 1, maxSteps);
    drawPixels(newPixels, canvas);

    pixelsRef.current = newPixels;
  }, [dimensions.width, dimensions.height, maxSteps]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    if (!(canvas && pixelsRef.current?.length)) {
      return;
    }

    if (step === 0) {
      initPixels();
    }

    let newPixels = advancePixels(pixelsRef.current, 1, maxSteps);
    cancelAnimationFrame(currRaf.current!);
    drawPixelsTransition(pixelsRef.current, newPixels, canvas);

    pixelsRef.current = newPixels;
  }, [step, maxSteps, drawPixelsTransition]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    if (!canvas) {
      return;
    }

    drawPixels(pixelsRef.current, canvas);
  }, [colorTheme, resolvedTheme]);

  const revealed = step === maxSteps;

  return (
    <div className="relative h-full w-full" ref={ref}>
      <div
        className={cn('bg-main-theme-overlay absolute top-0 left-0 h-full w-full opacity-50', {
          'opacity-0': revealed,
        })}
      />
      <canvas
        ref={canvasRef}
        className={cn('absolute inset-0 h-full w-full transition-all duration-300 ease-linear', {
          'opacity-0': revealed,
          'opacity-100': !revealed,
        })}
      />
    </div>
  );
}
