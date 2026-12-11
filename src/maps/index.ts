import { desert } from './desert';
import { forest } from './forest';
import type { GameMap } from './map';

export const MAPS: GameMap[] = [forest, desert];

/** Shown as disabled "em breve" cards. Name and mood only: no palette until the map exists. */
export const UPCOMING = [
  { label: 'Tóquio', mood: 'Neon ao anoitecer em viadutos que se enrolam.', traits: { curves: 3, hills: 2 } },
  { label: 'Litoral', mood: 'Falésias e mar turquesa numa tarde de sol.', traits: { curves: 2, hills: 2 } },
  { label: 'Serra Nevada', mood: 'Pinheiros na neve, subidas fortes e pista lisa.', traits: { curves: 2, hills: 3 } },
];

export const mapById = (id: string) => MAPS.find((m) => m.id === id) ?? MAPS[0];
