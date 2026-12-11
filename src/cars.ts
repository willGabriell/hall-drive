/** Player car models. Only the hatch exists; the menu shows a model picker once there are two. */
export interface CarModel {
  id: string;
  label: string;
}
export const CARS: CarModel[] = [{ id: 'hatch', label: 'Hatch' }];

/** Cozy paints, picked to sit well against the golden-hour palette. */
export const PAINTS = [
  { name: 'Terracota', hex: 0xe07a5f },
  { name: 'Mostarda', hex: 0xe3a93f },
  { name: 'Sálvia', hex: 0x8fae8b },
  { name: 'Petróleo', hex: 0x2f6f73 },
  { name: 'Céu', hex: 0x6d9dc5 },
  { name: 'Ameixa', hex: 0x7b4b6a },
  { name: 'Creme', hex: 0xefe3cf },
  { name: 'Grafite', hex: 0x45424a },
];
