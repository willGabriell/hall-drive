import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameMap } from './map';

const at = (g: THREE.BufferGeometry, y: number) => g.translate(0, y, 0);

const trunk = (h: number) => at(new THREE.CylinderGeometry(0.22, 0.34, h, 5), h / 2);

const pine = mergeGeometries([
  at(new THREE.ConeGeometry(2.2, 3.4, 6), 3.4),
  at(new THREE.ConeGeometry(1.7, 3.0, 6), 5.1),
  at(new THREE.ConeGeometry(1.1, 2.4, 6), 6.7),
]);

const crown = mergeGeometries([
  at(new THREE.IcosahedronGeometry(2.1, 0), 4.2),
  at(new THREE.IcosahedronGeometry(1.5, 0).translate(1.2, 0, 0.4), 3.6),
]);

const rock = new THREE.DodecahedronGeometry(1, 0).scale(1.3, 0.7, 1);
const bush = at(new THREE.IcosahedronGeometry(0.9, 0), 0.5);

// Golden-hour autumn: warm sky, pines in deep greens, a few trees turning orange.
const PINE_GREENS = [0x3f6b4a, 0x4d7a52, 0x5a8a5c, 0x35604a];
const AUTUMN = [0xe9a04f, 0xd9763f, 0xf2c45a, 0x9bb562];
const BARK = [0x6b4a3a, 0x5a3e32];

export const forest: GameMap = {
  id: 'forest',
  label: 'Floresta',
  mood: 'Fim de tarde de outono entre pinheiros. Curvas preguiçosas, morros suaves.',
  traits: { curves: 1, hills: 1 },
  skyTop: 0x9cbfd6,
  horizon: 0xf6caa0,
  fogNear: 90,
  fogFar: 470,
  ground: 0x7d9a5a,
  asphalt: 0x58545e,
  shoulder: 0xa08c72,
  lines: 0xf5efe0,
  hemi: { sky: 0xffe6c8, ground: 0x4d5a3c, intensity: 1.25 },
  sun: { color: 0xffcf96, intensity: 1.6, dir: [-0.45, 0.22, -1] }, // low, ahead-left: driving into the sunset
  // Lazy bends through the trees, small rolls in the road, ground rising a little into the woods.
  track: { maxCurve: 1 / 380, straight: [150, 450], curve: [180, 420], hills: 4, rise: 5 },
  props: [
    { parts: [{ geo: trunk(2), colors: BARK }, { geo: pine, colors: PINE_GREENS }], perTile: 34, near: 4, far: 90, scale: [0.8, 1.5] },
    { parts: [{ geo: trunk(2.6), colors: BARK }, { geo: crown, colors: AUTUMN }], perTile: 12, near: 4, far: 70, scale: [0.8, 1.3] },
    { parts: [{ geo: bush, colors: PINE_GREENS }], perTile: 14, near: 1.5, far: 30, scale: [0.6, 1.4] },
    { parts: [{ geo: rock, colors: [0x9a948c, 0x8a857f, 0xa8a196] }], perTile: 5, near: 1.5, far: 50, scale: [0.4, 1.2] },
  ],
};
