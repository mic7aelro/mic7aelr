'use client';

import { useEffect, useRef } from 'react';
import { seededRandom } from '@/lib/paper-tear';
import styles from './Christmas.module.css';

/** Warm white, gold, red and green, as on a real string of lights */
const COLORS = ['255, 214, 150', '255, 190, 104', '255, 226, 178', '232, 84, 74', '120, 206, 150'];

/** Draws lights of a Christmas tree far behind the presents. A camera does not focus on them, so they are large soft discs. */
function paint(canvas: HTMLCanvasElement, layer: number) {
  const context = canvas.getContext('2d');
  const [width, height] = [canvas.clientWidth, canvas.clientHeight];
  if (!context || !width || !height) return;
  const scale = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.scale(scale, scale);
  context.globalCompositeOperation = 'lighter';
  const random = seededRandom(100 + layer * 13);
  const count = Math.round(Math.min(46, 16 + (width * height) / 24_000));
  const unit = Math.min(1.5, Math.max(0.8, Math.min(width, height) / 420));
  for (let i = 0; i < count; i += 1) {
    const [x, y] = [random() * width, height * (0.04 + random() * 0.96)];
    const radius = (7 + random() ** 2 * 25) * unit;
    const color = COLORS[Math.floor(random() ** 1.4 * COLORS.length)];
    // The words are at the top left, so the lights there are weak.
    const calm = 1 - 0.82 * Math.max(0, 1 - Math.hypot(x / width, (y / height) * 1.7) / 1.05);
    const strength = (0.1 + random() * 0.24) * calm;
    const disc = context.createRadialGradient(x, y, 0, x, y, radius);
    disc.addColorStop(0, `rgba(${color}, ${strength * 0.62})`);
    disc.addColorStop(0.8, `rgba(${color}, ${strength * 0.8})`);
    // The edge of a disc is brighter, as in a real lens.
    disc.addColorStop(0.92, `rgba(${color}, ${strength * 1.25})`);
    disc.addColorStop(1, `rgba(${color}, 0)`);
    context.fillStyle = disc;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
}

export function TreeLights() {
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new ResizeObserver(() => [...root.children].forEach((canvas, i) => paint(canvas as HTMLCanvasElement, i)));
    observer.observe(root);
    return () => observer.disconnect();
  }, []);
  return <div ref={rootRef} className={styles.lights} aria-hidden="true"><canvas /><canvas /><canvas /></div>;
}
