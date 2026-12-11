import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fade } from '../mesh';
import type { GameMap } from './map';

const at = (g: THREE.BufferGeometry, y: number) => g.translate(0, y, 0);

const trunk = at(new THREE.CylinderGeometry(0.22, 0.34, 2, 5), 1);
// Pine tiers, and snow resting on each: a flatter, wider cone just above every tier's base.
const TIERS: [number, number, number][] = [[2.2, 3.4, 3.4], [1.7, 3.0, 5.1], [1.1, 2.4, 6.7]];
const pine = mergeGeometries(TIERS.map(([r, h, y]) => at(new THREE.ConeGeometry(r, h, 6), y)));
const snowCaps = mergeGeometries(TIERS.map(([r, h, y]) => at(new THREE.ConeGeometry(r * 0.75, h * 0.35, 6), y + h * 0.18)));
// Bare birch: pale trunk and a few dark twigs, no leaves in winter.
const birch = mergeGeometries([
  at(new THREE.CylinderGeometry(0.12, 0.18, 5, 5), 2.5),
  ...[0, 2, 4].map((a, i) => at(new THREE.CylinderGeometry(0.03, 0.06, 1.8, 4), 0.9).rotateZ(0.7).rotateY(a).translate(0, 2.8 + i * 0.6, 0)),
]);
const drift = at(new THREE.IcosahedronGeometry(1.2, 0).scale(1.6, 0.45, 1.2), 0.15);
const rock = new THREE.DodecahedronGeometry(1, 0).scale(1.3, 0.8, 1);
const rockSnow = new THREE.DodecahedronGeometry(1.02, 0).scale(1.25, 0.3, 0.95).translate(0, 0.5, 0);
// Snow poles: red and white markers at the edge, so the plough finds the road in a storm.
const poleWhite = at(new THREE.CylinderGeometry(0.05, 0.05, 2, 5), 1);
const poleRed = mergeGeometries([1.2, 1.6, 1.95].map((y) => at(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 5), y)));
// Log cabin: dark timber, a steep roof under thick snow, warm windows and a stone chimney.
const cabin = at(new THREE.BoxGeometry(5, 2.8, 4), 1.4);
const roofSlope = (side: number) => new THREE.BoxGeometry(5.6, 0.35, 3).rotateX(side * 0.75).translate(0, 3.6, side * 1.05);
const cabinRoof = mergeGeometries([roofSlope(1), roofSlope(-1)]);
const cabinSnow = mergeGeometries([roofSlope(1).translate(0, 0.22, 0.12), roofSlope(-1).translate(0, 0.22, -0.12)]).scale(1.02, 1, 1);
const chimney = at(new THREE.BoxGeometry(0.7, 2, 0.7), 4.2).translate(1.6, 0, -0.8);
const cabinWindows = mergeGeometries([
  new THREE.BoxGeometry(0.06, 0.9, 1).translate(2.51, 1.5, -1),
  new THREE.BoxGeometry(0.06, 0.9, 1).translate(2.51, 1.5, 1),
  new THREE.BoxGeometry(1, 0.9, 0.06).translate(0, 1.5, 2.01),
]);
// Window light spilling on the snow in front of the cabin.
const cabinGlow = new THREE.PlaneGeometry(4, 6).rotateX(-Math.PI / 2).translate(4.2, 0.05, 0);

const PINES = [0x2f5a48, 0x3a6650, 0x264c40];
const SNOW = [0xf4f7fb, 0xe8eef6];

export const snow: GameMap = {
  id: 'snow',
  label: 'Serra Nevada',
  mood: 'Montanhas nevadas, cabanas acesas e neve caindo. A pista é lisa: o carro escorrega nas curvas.',
  traits: { curves: 2, hills: 3 },
  skyTop: 0x6c94cc,
  horizon: 0xe4e6ee,
  glow: 0xffd8b0,
  sunSize: 30,
  fogNear: 70,
  fogFar: 420,
  ground: 0xeef2f7,
  groundMix: [0xf6f8fb, 0xdde5f0, 0xeef2f7, 0xd2dcea, 0xf8f4ee],
  asphalt: 0x4e5264,
  shoulder: 0xcfd6df,
  lines: 0xf5f5f0,
  hemi: { sky: 0xe6eeff, ground: 0x8a96b0, intensity: 1.1 },
  sun: { color: 0xffdcb0, intensity: 1.5, dir: [-0.3, 0.22, -1] }, // late afternoon: warm sun on cold snow, blue shadows
  skyline: 'peaks',
  snowfall: true,
  // Mountain road: real climbs and drops, a valley rising steeply on both sides, and ice.
  track: { maxCurve: 1 / 350, straight: [150, 350], curve: [200, 450], hills: 12, rise: 12, grip: 0.55 },
  props: [
    { parts: [{ geo: trunk, colors: [0x5a3e32] }, { geo: pine, colors: PINES }, { geo: snowCaps, colors: SNOW }], perTile: 28, near: 4, far: 90, scale: [0.8, 1.7] },
    { parts: [{ geo: birch, colors: [0xe8e2d6, 0xdcd6ca] }], perTile: 6, near: 3, far: 40, scale: [0.8, 1.3] },
    { parts: [{ geo: drift, colors: SNOW }], perTile: 12, near: 0.5, far: 40, scale: [0.6, 1.6] },
    { parts: [{ geo: rock, colors: [0x6d707a, 0x5d606a, 0x7a7d86] }, { geo: rockSnow, colors: SNOW }], perTile: 5, near: 2, far: 60, scale: [0.5, 1.5] },
    { parts: [{ geo: poleWhite, colors: [0xf4f4f0] }, { geo: poleRed, colors: [0xd23a32] }], perTile: 5, near: 0.4, far: 0.6, scale: [1, 1.05] },
    {
      parts: [
        { geo: cabin, colors: [0x6b4632, 0x5e3e2c, 0x744c36] },
        { geo: cabinRoof, colors: [0x3e2c24] },
        { geo: cabinSnow, colors: SNOW },
        { geo: chimney, colors: [0x8a8580, 0x7a7570] },
        { geo: cabinWindows, colors: [0xffc86a, 0xffb050], glow: true },
        { geo: cabinGlow, colors: [0x7a5424], additive: true, map: fade('radial') },
      ],
      perTile: 0.5,
      near: 12,
      far: 70,
      scale: [0.9, 1.2],
      face: true,
    },
  ],
};
