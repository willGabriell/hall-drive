import { forest } from './forest';
import type { GameMap } from './map';

export const MAPS: GameMap[] = [forest];

/** Shown as disabled "em breve" cards. Name and mood only: no palette until the map exists. */
export const UPCOMING = [{ label: 'Colinas', mood: 'Subidas suaves entre campos dourados.' }];

export const mapById = (id: string) => MAPS.find((m) => m.id === id) ?? MAPS[0];
