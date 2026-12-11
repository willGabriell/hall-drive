import { coast } from './coast';
import { desert } from './desert';
import { forest } from './forest';
import { snow } from './snow';
import { tokyo } from './tokyo';
import type { GameMap } from './map';

export const MAPS: GameMap[] = [forest, desert, tokyo, coast, snow];

/** Shown as disabled "em breve" cards. Name and mood only: no palette until the map exists. */
export const UPCOMING: { label: string; mood: string; traits: GameMap['traits'] }[] = [];

export const mapById = (id: string) => MAPS.find((m) => m.id === id) ?? MAPS[0];
