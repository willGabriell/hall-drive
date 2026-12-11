import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameMap } from './map';

const at = (g: THREE.BufferGeometry, y: number) => g.translate(0, y, 0);

const trunk = at(new THREE.CylinderGeometry(0.22, 0.34, 2, 5), 1);
// Pine tiers, and snow resting on each: a flatter, wider cone just above every tier's base.
const TIERS: [number, number, number][] = [[2.2, 3.4, 3.4], [1.7, 3.0, 5.1], [1.1, 2.4, 6.7]];
const pine = mergeGeometries(TIERS.map(([r, h, y]) => at(new THREE.ConeGeometry(r, h, 6), y)));
const snowCaps = mergeGeometries(TIERS.map(([r, h, y]) => at(new THREE.ConeGeometry(r * 0.75, h * 0.35, 6), y + h * 0.18)));
const drift = at(new THREE.IcosahedronGeometry(1.2, 0).scale(1.6, 0.45, 1.2), 0.15);
const rock = new THREE.DodecahedronGeometry(1, 0).scale(1.3, 0.8, 1);

const PINES = [0x2f5a48, 0x3a6650, 0x264c40];
const SNOW = [0xf4f7fb, 0xe8eef6];

export const snow: GameMap = {
  id: 'snow',
  label: 'Serra Nevada',
  mood: 'Pinheiros na neve e pista lisa: o carro escorrega nas curvas. Subidas fortes.',
  traits: { curves: 2, hills: 3 },
  skyTop: 0x7fa8d8,
  horizon: 0xe2e9f2,
  fogNear: 80,
  fogFar: 440,
  ground: 0xeef2f7,
  asphalt: 0x55586a,
  shoulder: 0xcfd6df,
  lines: 0xf5f5f0,
  hemi: { sky: 0xeaf2ff, ground: 0x8a96a8, intensity: 1.15 },
  sun: { color: 0xffe2b8, intensity: 1.4, dir: [-0.3, 0.3, -1] },
  // Mountain road: real climbs and drops, a valley rising steeply on both sides, and ice.
  track: { maxCurve: 1 / 350, straight: [150, 350], curve: [200, 450], hills: 12, rise: 12, grip: 0.55 },
  props: [
    { parts: [{ geo: trunk, colors: [0x5a3e32] }, { geo: pine, colors: PINES }, { geo: snowCaps, colors: SNOW }], perTile: 30, near: 4, far: 90, scale: [0.8, 1.6] },
    { parts: [{ geo: drift, colors: SNOW }], perTile: 12, near: 0.5, far: 40, scale: [0.6, 1.6] },
    { parts: [{ geo: rock, colors: [0x7d808a, 0x6d707a, 0x8a8d96] }], perTile: 5, near: 2, far: 60, scale: [0.5, 1.5] },
  ],
};
