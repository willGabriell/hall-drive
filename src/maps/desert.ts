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
// Ocotillo: a sheaf of thin wands spreading from the ground, red tips.
const wands = Array.from({ length: 9 }, (_, i) => {
  const a = (i / 9) * Math.PI * 2;
  const lean = 0.25 + (i % 3) * 0.1;
  return at(new THREE.CylinderGeometry(0.03, 0.06, 3.4, 4), 1.7).rotateZ(lean).rotateY(a);
});
const ocotillo = mergeGeometries(wands);
const ocotilloTips = mergeGeometries(
  Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2;
    const lean = 0.25 + (i % 3) * 0.1;
    return new THREE.OctahedronGeometry(0.12, 0).translate(0, 3.35, 0).rotateZ(lean).rotateY(a);
  }),
);
// Joshua-style yucca: a forked trunk with spiky pompoms.
const fork = (a: number, lean: number) => at(new THREE.CylinderGeometry(0.14, 0.2, 1.8, 5), 0.9).rotateZ(lean).rotateY(a).translate(0, 2.2, 0);
const yuccaTrunk = mergeGeometries([at(new THREE.CylinderGeometry(0.22, 0.3, 2.4, 5), 1.2), fork(0, 0.6), fork(2.2, 0.7), fork(4.3, 0.5)]);
const pom = (a: number, lean: number) => {
  const tip = new THREE.Vector3(0, 1.8, 0).applyEuler(new THREE.Euler(0, a, lean, 'YXZ'));
  return new THREE.ConeGeometry(0.45, 0.8, 6).translate(tip.x, tip.y + 2.6, tip.z);
};
const yuccaLeaves = mergeGeometries([pom(0, 0.6), pom(2.2, 0.7), pom(4.3, 0.5)]);

// Flat-topped buttes far from the road, with a darker band of strata; hoodoos stack nearer.
const butte = at(new THREE.CylinderGeometry(6, 9, 10, 7), 5);
const strata = at(new THREE.CylinderGeometry(7.05, 7.9, 1.6, 7), 4.2);
const hoodoo = mergeGeometries([
  at(new THREE.CylinderGeometry(0.9, 1.4, 3, 6), 1.5),
  at(new THREE.CylinderGeometry(0.7, 0.9, 2.2, 6), 4.1),
  at(new THREE.CylinderGeometry(0.55, 0.7, 1.6, 6), 6),
]);
const hoodooCap = at(new THREE.DodecahedronGeometry(0.9, 0).scale(1.3, 0.55, 1.3), 7.1);
const rock = new THREE.DodecahedronGeometry(1, 0).scale(1.4, 0.6, 1);
const scrub = at(new THREE.IcosahedronGeometry(0.6, 0).scale(1.3, 0.7, 1.3), 0.3);
// Tumbleweed: a ball of crossed twigs.
const tumble = mergeGeometries(
  Array.from({ length: 10 }, (_, i) => new THREE.BoxGeometry(1.2, 0.05, 0.05).rotateZ(i * 0.9).rotateY(i * 1.7)),
).translate(0, 0.6, 0);
// Telegraph poles: two crossarms with insulators, all leaning a little after decades of wind.
const pole = mergeGeometries([
  at(new THREE.CylinderGeometry(0.12, 0.16, 8, 5), 4),
  new THREE.BoxGeometry(2.4, 0.16, 0.16).translate(0, 7.4, 0),
  new THREE.BoxGeometry(1.8, 0.14, 0.14).translate(0, 6.7, 0),
]).rotateX(0.04);
const insulators = mergeGeometries(
  [-1, -0.4, 0.4, 1].map((x) => new THREE.CylinderGeometry(0.06, 0.06, 0.2, 5).translate(x, 7.58, 0)),
).rotateX(0.04);
// A lone water tower on stilts, far out: the landmark you see coming for a minute.
const towerLegs = mergeGeometries(
  [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]].map(([x, z]) => at(new THREE.CylinderGeometry(0.15, 0.2, 9, 4), 4.5).translate(x, 0, z)),
);
const towerTank = mergeGeometries([at(new THREE.CylinderGeometry(2.6, 2.6, 3.6, 10), 10.8), at(new THREE.ConeGeometry(2.9, 1.4, 10), 13.3)]);

// Sunset over the open desert: red rock, dusty sage, long straights into a huge sun.
const ROCK = [0xc0704a, 0xb5623f, 0xcf8556, 0xa95a3c];
const SAGE = [0x9a8a55, 0xb09a60, 0x7f7a4a];

export const desert: GameMap = {
  id: 'desert',
  label: 'Deserto',
  mood: 'Pôr do sol gigante entre mesas de pedra vermelha. Retas sem fim, quase ninguém na estrada.',
  traits: { curves: 1, hills: 1 },
  skyTop: 0x5b6aa6,
  horizon: 0xf6a46e,
  glow: 0xff8a4c,
  rays: true,
  sunSize: 58,
  fogNear: 120,
  fogFar: 500,
  ground: 0xd9a66b,
  groundMix: [0xe3b47a, 0xc89058, 0xd9a66b, 0xb87a4e, 0xe8c08a],
  asphalt: 0x4e4648,
  shoulder: 0xc9a27a,
  lines: 0xf5e6c8,
  hemi: { sky: 0xffcfa0, ground: 0x9a5a3c, intensity: 1.2 },
  sun: { color: 0xffa868, intensity: 1.9, dir: [0.35, 0.09, -1] }, // low, ahead-right: long shadows, everything rimmed orange
  skyline: 'mesas',
  // Long straights, rare wide bends, slow swells in the road, flat ground.
  track: { maxCurve: 1 / 900, straight: [600, 1400], curve: [200, 400], hills: 5, rise: 2 },
  props: [
    { parts: [{ geo: cactus, colors: [0x5f8a4e, 0x6e9455, 0x557a48] }], perTile: 5, near: 3, far: 80, scale: [0.7, 1.4] },
    { parts: [{ geo: ocotillo, colors: [0x6a6a3a, 0x7a7444] }, { geo: ocotilloTips, colors: [0xe0503a, 0xf06a3a] }], perTile: 4, near: 2, far: 50, scale: [0.8, 1.3] },
    { parts: [{ geo: yuccaTrunk, colors: [0x6b5a44, 0x5e4e3c] }, { geo: yuccaLeaves, colors: [0x7f8a4a, 0x8e9654] }], perTile: 3, near: 6, far: 90, scale: [0.9, 1.5] },
    { parts: [{ geo: butte, colors: ROCK }, { geo: strata, colors: [0x9a4a32, 0x8e4430] }], perTile: 1, near: 60, far: 220, scale: [0.8, 2.4] },
    { parts: [{ geo: hoodoo, colors: [0xd08a5a, 0xc47a4c] }, { geo: hoodooCap, colors: [0x8a4a34, 0x7a4230] }], perTile: 1.5, near: 15, far: 90, scale: [0.8, 1.6] },
    { parts: [{ geo: rock, colors: ROCK }], perTile: 8, near: 1.5, far: 70, scale: [0.4, 1.6] },
    { parts: [{ geo: scrub, colors: SAGE }], perTile: 16, near: 1, far: 60, scale: [0.6, 1.4] },
    { parts: [{ geo: tumble, colors: [0xb8955e, 0xa8854e] }], perTile: 3, near: 0.5, far: 20, scale: [0.6, 1.2] },
    { parts: [{ geo: pole, colors: [0x6b4a3a, 0x5a3e32] }, { geo: insulators, colors: [0x5fa6a0] }], perTile: 1, near: 3, far: 4, scale: [1, 1.05], face: true },
    { parts: [{ geo: towerLegs, colors: [0x6e5a4a] }, { geo: towerTank, colors: [0xb87a5a, 0xa8b0b0] }], perTile: 0.25, near: 70, far: 160, scale: [1, 1.2] },
  ],
};
