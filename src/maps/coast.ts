import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameMap } from './map';

const at = (g: THREE.BufferGeometry, y: number) => g.translate(0, y, 0);

// Palm: a leaning trunk and a crown of drooping fronds.
const palmTrunk = at(new THREE.CylinderGeometry(0.18, 0.3, 7, 5), 3.5).rotateZ(0.12);
const frond = (a: number) => new THREE.BoxGeometry(3.2, 0.12, 0.7).translate(1.5, 0, 0).rotateZ(-0.35).rotateY(a).translate(0.85, 7, 0);
const palmCrown = mergeGeometries([0, 1, 2, 3, 4, 5].map((i) => frond((i / 6) * Math.PI * 2)));
const bluff = at(new THREE.DodecahedronGeometry(6, 0).scale(1.4, 1, 1), 2);
const rock = new THREE.DodecahedronGeometry(1, 0).scale(1.3, 0.7, 1);
const bush = at(new THREE.IcosahedronGeometry(0.9, 0), 0.5);

const GREENS = [0x6f9a4e, 0x7fae58, 0x5e8a46];
const STONE = [0xc9b28e, 0xb8a07c, 0xd6c19c];

export const coast: GameMap = {
  id: 'coast',
  label: 'Litoral',
  mood: 'Tarde de sol à beira das falésias, mar turquesa à direita. Curvas abertas.',
  traits: { curves: 2, hills: 2 },
  skyTop: 0x6fb3e0,
  horizon: 0xf3dcb4,
  fogNear: 110,
  fogFar: 480,
  ground: 0x8fae5e,
  asphalt: 0x5a5660,
  shoulder: 0xc8b48e,
  lines: 0xf7f2e4,
  hemi: { sky: 0xfff0d8, ground: 0x5a6a44, intensity: 1.3 },
  sun: { color: 0xffd8a0, intensity: 1.5, dir: [0.5, 0.25, -1] }, // low over the sea
  sea: 0x3fa7b5,
  // Wide bends hugging the coast, gentle rolls (the cliff stays above the sea), hills inland.
  track: { maxCurve: 1 / 450, straight: [200, 500], curve: [250, 500], hills: 3, rise: 8 },
  props: [
    { parts: [{ geo: palmTrunk, colors: [0x8a6a4e, 0x7a5c44] }, { geo: palmCrown, colors: GREENS }], perTile: 8, near: 3, far: 60, scale: [0.8, 1.3] },
    { parts: [{ geo: bluff, colors: STONE }], perTile: 2, near: 40, far: 160, scale: [0.8, 2] },
    { parts: [{ geo: bush, colors: GREENS }], perTile: 16, near: 1.5, far: 50, scale: [0.6, 1.4] },
    { parts: [{ geo: rock, colors: STONE }], perTile: 6, near: 1.5, far: 60, scale: [0.4, 1.2] },
  ],
};
