'use client';
import { useEffect, useRef } from 'react';

type Props = {
  /** Share of sand still in the top bulb, 0 to 1. Leave out for a timer that runs and turns over by itself. */
  level?: number;
  flowing?: boolean;
  color?: string;
  accent?: string;
  /** Distance between dots, in pixels. */
  grid?: number;
  className?: string;
  label?: string;
};

const GLASS_END = 0.86;
const RUN_SECONDS = 18;
const TURN_SECONDS = 1.6;

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Half the width of the glass at height v, where -1 is the top, 0 the neck and 1 the bottom. */
const glass = (v: number) => {
  const a = Math.abs(v);
  return 0.028 + 0.47 * smooth(0, 0.6, a) - 0.05 * smooth(0.66, GLASS_END, a);
};

/** How bright the timer is at one point, 0 to 1, and whether that point is sand. */
function sample(u: number, v: number, level: number, flowing: boolean, time: number): [number, boolean] {
  const a = Math.abs(v);
  if (a > 1.0 || Math.abs(u) > 0.58) return [0, false];
  if (a > GLASS_END + 0.03) return [Math.abs(u) < 0.56 ? 0.8 - 0.35 * Math.abs(u) : 0, false]; // the two caps
  const half = glass(v);
  const inside = half - Math.abs(u);
  if (inside < -0.02) return [0, false];

  const shade = 0.62 + 0.38 * Math.sin(u * 5 - v * 2.5 + time * 0.7); // slow light across the sand
  if (inside > 0.015) {
    if (v < 0) {
      const surface = -0.8 * Math.pow(level, 0.55) + (flowing ? 0.1 * Math.max(0, 1 - Math.abs(u) * 4) : 0);
      if (level > 0.001 && v > surface) return [0.55 + 0.45 * shade, true];
    } else {
      const surface = GLASS_END - 0.74 * Math.pow(1 - level, 0.6) + Math.abs(u) * 0.38;
      if (level < 0.999 && v > surface) return [0.55 + 0.45 * shade, true];
      if (flowing && Math.abs(u) < 0.02) return [0.6 + 0.4 * Math.sin(v * 60 - time * 22), true];
    }
  }
  const rim = Math.max(0, 1 - Math.abs(inside) / 0.035);
  const glint = u < 0 ? 0.35 * Math.max(0, 1 - Math.abs(inside - 0.08) / 0.03) * smooth(0.2, 0.5, a) : 0;
  return [Math.max(0.6 * rim, glint, 0.07), false];
}

/** A sand timer drawn in halftone dots. The sand left on top is the money not yet returned. */
export function SandTimer({ level, flowing = false, color = '#ffffff', accent, grid = 8, className, label }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef({ level, flowing });
  useEffect(() => { target.current = { level, flowing }; }, [level, flowing]);

  useEffect(() => {
    const element = canvas.current!;
    const draw = element.getContext('2d')!;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let visible = true;
    let last = 0;
    let shown = target.current.level ?? 1;

    const paint = (ms: number) => {
      const time = still ? 0 : ms / 1000;
      let { level: wanted, flowing: runs } = target.current;
      let angle = 0;
      if (wanted === undefined) {
        const t = still ? RUN_SECONDS * 0.4 : time % (RUN_SECONDS + TURN_SECONDS);
        shown = Math.max(0, 1 - t / RUN_SECONDS);
        runs = t < RUN_SECONDS;
        angle = Math.PI * smooth(RUN_SECONDS, RUN_SECONDS + TURN_SECONDS, t);
      } else {
        shown = still ? wanted : shown + (wanted - shown) * 0.12;
      }

      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const { clientWidth: width, clientHeight: height } = element;
      if (element.width !== Math.round(width * ratio) || element.height !== Math.round(height * ratio)) {
        element.width = Math.round(width * ratio);
        element.height = Math.round(height * ratio);
      }
      draw.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw.clearRect(0, 0, width, height);
      const size = Math.min(height / 2, width / 1.2) * 0.96;
      const [sin, cos] = [Math.sin(-angle), Math.cos(-angle)];
      for (let y = (height % grid) / 2; y < height; y += grid) {
        for (let x = (width % grid) / 2; x < width; x += grid) {
          const [dx, dy] = [(x - width / 2) / size, (y - height / 2) / size];
          const [light, sand] = sample(dx * cos - dy * sin, dx * sin + dy * cos, shown, runs, time);
          if (light < 0.04) continue;
          draw.fillStyle = sand && accent ? accent : color;
          draw.beginPath();
          draw.arc(x, y, Math.max(0.35, light * grid * 0.5), 0, Math.PI * 2);
          draw.fill();
        }
      }
    };
    const loop = (ms: number) => {
      if (visible && ms - last > 32) { last = ms; paint(ms); }
      frame = requestAnimationFrame(loop);
    };
    const watcher = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    watcher.observe(element);
    frame = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(frame); watcher.disconnect(); };
  }, [color, accent, grid]);

  return <canvas ref={canvas} className={className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}
