/**
 * Automatic quality: watches frame times while driving and steps down when the 95th percentile
 * misses the budget. Steps: lower resolution, then no mirror, then no wind streaks, then lowest resolution.
 * ponytail: only steps down, never back up (no oscillation); a 30 Hz display will step down needlessly.
 */
const BUDGET = 1 / 45; // s: p95 above this (under ~45 fps) is too slow
const WINDOW = 180; // frames per verdict, ~3 s

export function createQuality(setPixelRatio: (r: number) => void) {
  const base = Math.min(devicePixelRatio, 2);
  const steps = [
    { ratio: base, mirror: true, streaks: true },
    { ratio: base * 0.75, mirror: true, streaks: true },
    { ratio: base * 0.75, mirror: false, streaks: true },
    { ratio: base * 0.75, mirror: false, streaks: false },
    { ratio: Math.max(0.5, base * 0.5), mirror: false, streaks: false },
  ];
  let level = 0;
  const times: number[] = [];
  setPixelRatio(base);

  return {
    get mirror() {
      return steps[level].mirror;
    },
    get streaks() {
      return steps[level].streaks;
    },
    get level() {
      return level;
    },
    /** Feed one frame; only frames while driving count, and hitches (tab switch) are dropped. */
    sample(dt: number, driving: boolean) {
      if (!driving || dt > 0.2 || level === steps.length - 1) return;
      times.push(dt);
      if (times.length < WINDOW) return;
      times.sort((a, b) => a - b);
      const p95 = times[Math.floor(times.length * 0.95)];
      times.length = 0;
      if (p95 <= BUDGET) return;
      level++;
      setPixelRatio(steps[level].ratio);
      console.info(`[quality] p95 ${(p95 * 1000).toFixed(1)} ms -> level ${level}`, steps[level]);
    },
  };
}
