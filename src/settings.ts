// Player choices, remembered between visits. localStorage is user-editable: every field
// is checked on load and falls back to its default when the type is wrong.

export interface Settings {
  map: string;
  car: string;
  color: number;
  density: number; // vehicles/km
  master: number; // 0..1
  sfx: number;
  music: number;
  muted: boolean;
  /** reduce motion: no wind streaks, camera roll or shake */
  calm: boolean;
  /** automatic shifts, or E up / Q down */
  gearbox: 'auto' | 'manual';
}

const KEY = 'hall-drive:settings';

const DEFAULTS: Settings = {
  map: 'forest',
  car: 'hatch',
  color: 0xe07a5f,
  density: 20,
  master: 0.8,
  sfx: 0.8,
  music: 0.6,
  muted: false,
  calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
  gearbox: 'auto',
};

function load(): Settings {
  let raw: Record<string, unknown> = {};
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    // corrupt or blocked storage: defaults
  }
  const out = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS) as (keyof Settings)[]) {
    if (typeof raw[k] === typeof DEFAULTS[k]) (out as Record<string, unknown>)[k] = raw[k];
  }
  if (out.gearbox !== 'manual') out.gearbox = 'auto';
  return out;
}

export const settings: Settings = load();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // private mode or quota: choices just won't stick
  }
}
