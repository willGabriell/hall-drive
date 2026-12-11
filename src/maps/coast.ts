import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameMap } from './map';

const at = (g: THREE.BufferGeometry, y: number) => g.translate(0, y, 0);

// Palm: a leaning trunk with ring bumps and a crown of drooping fronds, coconuts underneath.
const palmTrunk = mergeGeometries([
  at(new THREE.CylinderGeometry(0.18, 0.3, 7, 5), 3.5),
  ...[1.2, 2.6, 4, 5.4].map((y) => at(new THREE.CylinderGeometry(0.27, 0.27, 0.14, 5), y)),
]).rotateZ(0.12);
const frond = (a: number, droop: number) =>
  new THREE.BoxGeometry(3.4, 0.1, 0.8).translate(1.6, 0, 0).rotateZ(-droop).rotateY(a).translate(0.85, 7, 0);
const palmCrown = mergeGeometries(Array.from({ length: 8 }, (_, i) => frond((i / 8) * Math.PI * 2, 0.25 + (i % 2) * 0.25)));
const coconuts = mergeGeometries([0, 2.1, 4.2].map((a) => new THREE.IcosahedronGeometry(0.17, 0).translate(0.85 + Math.cos(a) * 0.25, 6.75, Math.sin(a) * 0.25)));
// Italian cypress: tall dark flames on the hillside.
const cypress = at(new THREE.CylinderGeometry(0.15, 0.9, 7, 6), 4.2);
const cypressTip = at(new THREE.ConeGeometry(0.42, 2, 6), 8.6);
// Whitewashed house with a terracotta roof, a dark door and a blue shutter.
const house = mergeGeometries([at(new THREE.BoxGeometry(5, 3.2, 4), 1.6), at(new THREE.BoxGeometry(2.6, 2, 2.4), 1).translate(3.4, 0, 0.6)]);
const roof = mergeGeometries([
  new THREE.CylinderGeometry(0.01, 3.4, 1.3, 4, 1).rotateY(Math.PI / 4).scale(1.08, 1, 0.86).translate(0, 3.85, 0),
  new THREE.BoxGeometry(2.8, 0.18, 2.6).translate(3.4, 2.05, 0.6),
]);
const openings = mergeGeometries([
  new THREE.BoxGeometry(0.06, 1.7, 0.9).translate(2.51, 0.85, -0.8), // door, on the road side (+x)
  new THREE.BoxGeometry(0.06, 0.8, 0.7).translate(2.51, 2.1, 1),
  new THREE.BoxGeometry(0.8, 0.8, 0.06).translate(-1, 2.1, 2.01),
]);
// Bougainvillea: a magenta mound spilling over the walls.
const bougain = at(new THREE.IcosahedronGeometry(1, 0).scale(1.4, 0.9, 1.1), 0.7);
const agave = mergeGeometries(
  Array.from({ length: 8 }, (_, i) => new THREE.ConeGeometry(0.16, 1.3, 4).translate(0, 0.6, 0).rotateZ(0.5 + (i % 2) * 0.3).rotateY((i / 8) * Math.PI * 2)),
);
const bluff = at(new THREE.DodecahedronGeometry(6, 0).scale(1.4, 1, 1), 2);
const rock = new THREE.DodecahedronGeometry(1, 0).scale(1.3, 0.7, 1);
const bush = at(new THREE.IcosahedronGeometry(0.9, 0), 0.5);

const GREENS = [0x6f9a4e, 0x7fae58, 0x5e8a46];
const STONE = [0xc9b28e, 0xb8a07c, 0xd6c19c];

export const coast: GameMap = {
  id: 'coast',
  label: 'Litoral',
  mood: 'Tarde de sol à beira das falésias, mar turquesa e veleiros à direita, vilas brancas no morro.',
  traits: { curves: 2, hills: 2 },
  skyTop: 0x5aa8de,
  horizon: 0xf2e2c4,
  glow: 0xffd9a0,
  sunSize: 36,
  fogNear: 120,
  fogFar: 520,
  ground: 0x8fae5e,
  groundMix: [0x9cb866, 0x7fa056, 0xb8b070, 0x8fae5e, 0xc4b07c],
  asphalt: 0x56525c,
  shoulder: 0xc8b48e,
  lines: 0xf7f2e4,
  hemi: { sky: 0xfff0d8, ground: 0x5a6a44, intensity: 1.3 },
  sun: { color: 0xffd8a0, intensity: 1.6, dir: [0.55, 0.2, -1] }, // low over the sea: a glitter path on the water
  sea: 0x2fa3b8,
  // Wide bends hugging the coast, gentle rolls (the cliff stays above the sea), hills inland.
  track: { maxCurve: 1 / 450, straight: [200, 500], curve: [250, 500], hills: 3, rise: 8 },
  props: [
    {
      parts: [{ geo: palmTrunk, colors: [0x8a6a4e, 0x7a5c44] }, { geo: palmCrown, colors: GREENS }, { geo: coconuts, colors: [0x6b4a2a] }],
      perTile: 7,
      near: 2.5,
      far: 50,
      scale: [0.8, 1.3],
    },
    { parts: [{ geo: cypress, colors: [0x2f5a3a, 0x355f40] }, { geo: cypressTip, colors: [0x2f5a3a, 0x355f40] }], perTile: 6, near: 12, far: 90, scale: [0.8, 1.4] },
    {
      parts: [{ geo: house, colors: [0xf6f1e6, 0xf2ead8, 0xfbf7ee] }, { geo: roof, colors: [0xc8643c, 0xb8583a, 0xd47448] }, { geo: openings, colors: [0x2f6fa8, 0x3a3a44, 0x2a8a8a] }],
      perTile: 1.6,
      near: 14,
      far: 110,
      scale: [0.9, 1.3],
      face: true,
    },
    { parts: [{ geo: bougain, colors: [0xd23a8a, 0xe04a9a, 0xc0307a] }], perTile: 5, near: 2, far: 40, scale: [0.6, 1.2] },
    { parts: [{ geo: agave, colors: [0x7aa088, 0x8ab098] }], perTile: 8, near: 1, far: 25, scale: [0.7, 1.3] },
    { parts: [{ geo: bluff, colors: STONE }], perTile: 2, near: 40, far: 160, scale: [0.8, 2] },
    { parts: [{ geo: bush, colors: GREENS }], perTile: 12, near: 1.5, far: 50, scale: [0.6, 1.4] },
    { parts: [{ geo: rock, colors: STONE }], perTile: 6, near: 1.5, far: 60, scale: [0.4, 1.2] },
  ],
};
