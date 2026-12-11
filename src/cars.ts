/** Player car models: how they pull, rev and sound, and what you see from the seat. */
export interface CarModel {
  id: string;
  label: string;
  /** one line for the Carro tab */
  blurb: string;
  /** m/s² of push in 1st at peak torque */
  engine: number;
  /** m/s² at full brake */
  brake: number;
  /** m/s at the rev limiter in each of the 5 gears */
  gearTop: number[];
  idle: number;
  red: number;
  /** 1st gear slips up to this at full throttle when pulling away */
  launch: number;
  /** firing pulses per revolution: cylinders / 2 */
  pulses: number;
  /** eye height in the seat, m */
  eyeY: number;
  hood: { len: number; drop: number };
  /** twin stripes down the hood, if any */
  stripe?: number;
}

export const CARS: CarModel[] = [
  {
    id: 'hatch', label: 'Hatch', blurb: 'Quatro cilindros, banco alto, fácil de levar. Chega a uns 160 km/h.',
    engine: 10.5, brake: 11, gearTop: [12, 21, 29, 37, 50], idle: 850, red: 5600, launch: 2600, pulses: 2,
    eyeY: 1.2, hood: { len: 1.9, drop: 0.1 },
  },
  {
    id: 'coupe', label: 'Cupê', blurb: 'Seis cilindros, banco baixo e capô comprido. Gira alto e passa dos 180 km/h.',
    engine: 13.5, brake: 12.5, gearTop: [15, 26, 37, 48, 62], idle: 950, red: 7200, launch: 3400, pulses: 3,
    eyeY: 1.06, hood: { len: 2.4, drop: 0.16 }, stripe: 0xf3ede2,
  },
];

export const carById = (id: string) => CARS.find((c) => c.id === id) ?? CARS[0];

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
