export const INFINITY_COUNT_DURATION_MS = 2200;

/**
 * Quartic ease-out curve for template star counters: ramps up quickly at the start
 * and visibly decelerates as it approaches the final count.
 */
export function easeOutCount(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 4);
}

/**
 * Computes wrapped marquee offset (px) for Infinity: bursts fast alongside the
 * initial counter ramp and smoothly decelerates into a calm steady glide as
 * the counter finishes.
 */
export function getInfinityScrollOffset(elapsedSec: number, totalWidth: number): number {
  if (totalWidth <= 0) return 0;
  const t = Math.max(0, elapsedSec);
  const rampSec = INFINITY_COUNT_DURATION_MS / 1000;
  const cruiseSpeedPx = 160;
  const burstDistancePx = 1210;
  const distance = cruiseSpeedPx * t + burstDistancePx * easeOutCount(t / rampSec);
  return distance % totalWidth;
}
