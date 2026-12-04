/**
 * Pure metric math. No database or network access, so it can be unit tested.
 *
 * A "point" is one hourly snapshot value. A delta over a window is the latest
 * reported value minus the latest value captured at or before (now - window).
 * If no snapshot exists that old, the delta is null ("collecting data").
 */

export interface Point {
  capturedAt: number; // epoch ms
  value: number | null;
}

export const HOUR_MS = 60 * 60 * 1000;

export function latestValue(points: Point[]): number | null {
  for (let i = points.length - 1; i >= 0; i--) {
    if (points[i].value !== null) return points[i].value;
  }
  return null;
}

/** Hours of history still needed before a delta over `windowHours` can be shown. */
export function hoursUntilWindowAvailable(points: Point[], now: number, windowHours: number): number {
  if (points.length === 0) return windowHours;
  const earliest = Math.min(...points.map((p) => p.capturedAt));
  const needed = earliest + windowHours * HOUR_MS - now;
  return Math.max(0, Math.ceil(needed / HOUR_MS));
}

export function delta(points: Point[], now: number, windowHours: number): number | null {
  const latest = latestValue(points);
  if (latest === null) return null;
  const cutoff = now - windowHours * HOUR_MS;
  let base: number | null = null;
  for (const p of points) {
    if (p.capturedAt <= cutoff && p.value !== null) base = p.value;
  }
  if (base === null) return null;
  return latest - base;
}

/** Floors a timestamp to the start of its hour. */
export function hourBucket(ms: number): number {
  return Math.floor(ms / HOUR_MS) * HOUR_MS;
}
