import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameMap } from './map';

const at = (g: THREE.BufferGeometry, y: number) => g.translate(0, y, 0);

// Saguaro: a trunk and two arms, each arm a short elbow and an upright.
const arm = (side: number, y: number, h: number) => [
  new THREE.CylinderGeometry(0.22, 0.22, 0.9, 6).rotateZ(Math.PI / 2).translate(side * 0.6, y, 0),
  at(new THREE.CylinderGeometry(0.22, 0.24, h, 6), y + h / 2).translate(side * 1.0, 0, 0),
];
const cactus = mergeGeometries([
  at(new THREE.CylinderGeometry(0.32, 0.38, 5, 7), 2.5),
  ...arm(1, 2.2, 1.6),
  ...arm(-1, 2.9, 1.2),
]);

// Flat-topped buttes far from the road; the sky ridges are mesas too.
const butte = at(new THREE.CylinderGeometry(6, 9, 10, 7), 5);
const rock = new THREE.DodecahedronGeometry(1, 0).scale(1.4, 0.6, 1);
const scrub = at(new THREE.IcosahedronGeometry(0.6, 0).scale(1.3, 0.7, 1.3), 0.3);
const pole = mergeGeometries([
  at(new THREE.CylinderGeometry(0.12, 0.16, 8, 5), 4),
  new THREE.BoxGeometry(2.4, 0.16, 0.16).translate(0, 7.4, 0),
]);

// Sunset over the open desert: red rock, dusty sage, long straights into the sun.
const ROCK = [0xc0704a, 0xb5623f, 0xcf8556, 0xa95a3c];
const SAGE = [0x9a8a55, 0xb09a60, 0x7f7a4a];

export const desert: GameMap = {
  id: 'desert',
  label: 'Deserto',
  mood: 'Pôr do sol entre mesas de pedra vermelha. Retas sem fim, quase ninguém na estrada.',
  traits: { curves: 1, hills: 1 },
  skyTop: 0x86a9cc,
  horizon: 0xf7b27a,
  fogNear: 120,
  fogFar: 480,
  ground: 0xd9a66b,
  asphalt: 0x5e5658,
  shoulder: 0xc9a27a,
  lines: 0xf5e6c8,
  hemi: { sky: 0xffdcb0, ground: 0x9a6a44, intensity: 1.25 },
  sun: { color: 0xffb978, intensity: 1.7, dir: [0.4, 0.14, -1] }, // low, ahead-right
  skyline: 'mesas',
  // Long straights, rare wide bends, slow swells in the road, flat ground.
  track: { maxCurve: 1 / 900, straight: [600, 1400], curve: [200, 400], hills: 5, rise: 2 },
  props: [
    { parts: [{ geo: cactus, colors: [0x5f8a4e, 0x6e9455, 0x557a48] }], perTile: 6, near: 3, far: 80, scale: [0.7, 1.3] },
    { parts: [{ geo: butte, colors: ROCK }], perTile: 1, near: 60, far: 220, scale: [0.8, 2.2] },
    { parts: [{ geo: rock, colors: ROCK }], perTile: 8, near: 1.5, far: 70, scale: [0.4, 1.6] },
    { parts: [{ geo: scrub, colors: SAGE }], perTile: 18, near: 1, far: 60, scale: [0.6, 1.4] },
    { parts: [{ geo: pole, colors: [0x6b4a3a, 0x5a3e32] }], perTile: 1, near: 3, far: 4, scale: [1, 1.05] },
  ],
};
