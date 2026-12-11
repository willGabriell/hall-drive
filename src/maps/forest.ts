import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameMap } from './map';

const at = (g: THREE.BufferGeometry, y: number) => g.translate(0, y, 0);

const trunk = (h: number, r = 0.22) => at(new THREE.CylinderGeometry(r, r * 1.5, h, 5), h / 2);

const pine = mergeGeometries([
  at(new THREE.ConeGeometry(2.2, 3.4, 6), 3.4),
  at(new THREE.ConeGeometry(1.7, 3.0, 6), 5.1),
  at(new THREE.ConeGeometry(1.1, 2.4, 6), 6.7),
]);
// Tall slim fir for the back rows: height and rhythm against the sky.
const fir = mergeGeometries([
  at(new THREE.ConeGeometry(1.6, 4, 6), 4),
  at(new THREE.ConeGeometry(1.25, 3.6, 6), 6.4),
  at(new THREE.ConeGeometry(0.85, 3.2, 6), 8.8),
  at(new THREE.ConeGeometry(0.5, 2.4, 6), 10.8),
]);

const crown = mergeGeometries([
  at(new THREE.IcosahedronGeometry(2.1, 0), 4.2),
  at(new THREE.IcosahedronGeometry(1.5, 0).translate(1.2, 0, 0.4), 3.6),
  at(new THREE.IcosahedronGeometry(1.3, 0).translate(-1, 0, -0.6), 4.8),
]);
// Birch: a slim pale trunk with dark marks, and a loose golden crown.
const birchTrunk = trunk(4.4, 0.14);
const birchMarks = mergeGeometries(
  [1.1, 1.9, 2.6, 3.4].map((y, i) => new THREE.BoxGeometry(0.3, 0.07, 0.3).rotateY(i).translate(0, y, 0)),
);
const birchCrown = mergeGeometries([
  at(new THREE.IcosahedronGeometry(1.3, 0), 5),
  at(new THREE.IcosahedronGeometry(1, 0).translate(0.7, 0, 0.3), 4.2),
  at(new THREE.IcosahedronGeometry(0.9, 0).translate(-0.6, 0, -0.4), 5.6),
]);

const rock = new THREE.DodecahedronGeometry(1, 0).scale(1.3, 0.7, 1);
const moss = new THREE.DodecahedronGeometry(1.02, 0).scale(1.3, 0.25, 1).translate(0, 0.35, 0);
const bush = at(new THREE.IcosahedronGeometry(0.9, 0), 0.5);
// Fern: a fan of thin blades.
const fern = mergeGeometries(
  [0, 1, 2, 3, 4, 5, 6].map((i) => new THREE.BoxGeometry(0.12, 0.04, 1.1).translate(0, 0, 0.5).rotateX(-0.6).rotateY((i / 7) * Math.PI * 2)),
);
const log = new THREE.CylinderGeometry(0.28, 0.32, 4.5, 6).rotateZ(Math.PI / 2).translate(0, 0.28, 0);
// Leaves drifting in the low sun: a loose cloud of tiny glowing specks at head height.
const motes = mergeGeometries(
  Array.from({ length: 14 }, () =>
    new THREE.OctahedronGeometry(0.06, 0).translate((Math.random() - 0.5) * 7, 0.6 + Math.random() * 3.5, (Math.random() - 0.5) * 7),
  ),
);
// Old split-rail fence along the road: posts and two rails, running along local z.
const fence = mergeGeometries([
  at(new THREE.BoxGeometry(0.14, 1.1, 0.14), 0.55).translate(0, 0, -1.6),
  at(new THREE.BoxGeometry(0.14, 1.1, 0.14), 0.55).translate(0, 0, 1.6),
  new THREE.BoxGeometry(0.08, 0.1, 3.4).translate(0, 0.85, 0),
  new THREE.BoxGeometry(0.08, 0.1, 3.4).translate(0, 0.45, 0).rotateX(0.04),
]);

// Golden-hour autumn: warm sky, pines in deep greens, maples and birches turning.
const PINE_GREENS = [0x3f6b4a, 0x4d7a52, 0x5a8a5c, 0x35604a];
const FIR = [0x2c5442, 0x335d48, 0x284c3e];
const AUTUMN = [0xe9a04f, 0xd9763f, 0xc9503a, 0xf2c45a, 0xb8462f];
const GOLD = [0xf2c45a, 0xe8b04a, 0xf6d77a];
const BARK = [0x6b4a3a, 0x5a3e32];

export const forest: GameMap = {
  id: 'forest',
  label: 'Floresta',
  mood: 'Fim de tarde de outono entre pinheiros, bétulas e bordos. Curvas preguiçosas, morros suaves.',
  traits: { curves: 1, hills: 1 },
  skyTop: 0x8fb4d4,
  horizon: 0xf3c9a4,
  glow: 0xffb070,
  rays: true,
  sunSize: 34,
  fogNear: 80,
  fogFar: 460,
  ground: 0x7d9a5a,
  groundMix: [0x8aa45e, 0x6e8d52, 0xa89a5a, 0xc0884a, 0x7d9a5a],
  asphalt: 0x524e58,
  shoulder: 0xa08c72,
  lines: 0xf5efe0,
  hemi: { sky: 0xffe2c0, ground: 0x4a5a3a, intensity: 1.2 },
  sun: { color: 0xffc888, intensity: 1.8, dir: [-0.45, 0.16, -1] }, // low, ahead-left: driving into the sunset
  // Lazy bends through the trees, small rolls in the road, ground rising a little into the woods.
  track: { maxCurve: 1 / 380, straight: [150, 450], curve: [180, 420], hills: 4, rise: 5 },
  props: [
    { parts: [{ geo: trunk(2), colors: BARK }, { geo: pine, colors: PINE_GREENS }], perTile: 26, near: 5, far: 90, scale: [0.8, 1.5] },
    { parts: [{ geo: trunk(2.4), colors: BARK }, { geo: fir, colors: FIR }], perTile: 18, near: 22, far: 110, scale: [0.9, 1.7] },
    { parts: [{ geo: trunk(2.6), colors: BARK }, { geo: crown, colors: AUTUMN }], perTile: 12, near: 4, far: 70, scale: [0.8, 1.4] },
    {
      parts: [{ geo: birchTrunk, colors: [0xefe9dc, 0xe4ddce] }, { geo: birchMarks, colors: [0x2f2a28] }, { geo: birchCrown, colors: GOLD }],
      perTile: 8,
      near: 3,
      far: 40,
      scale: [0.8, 1.2],
    },
    { parts: [{ geo: bush, colors: [...PINE_GREENS, 0xc0884a] }], perTile: 12, near: 1.5, far: 30, scale: [0.6, 1.4] },
    { parts: [{ geo: fern, colors: [0x6f9a4e, 0x8aa45e, 0xb8a050] }], perTile: 22, near: 1, far: 20, scale: [0.7, 1.4] },
    { parts: [{ geo: rock, colors: [0x9a948c, 0x8a857f, 0xa8a196] }, { geo: moss, colors: [0x6e8d52, 0x5a7a48] }], perTile: 5, near: 1.5, far: 50, scale: [0.4, 1.2] },
    { parts: [{ geo: log, colors: BARK }], perTile: 1.2, near: 2, far: 25, scale: [0.8, 1.2] },
    { parts: [{ geo: fence, colors: [0x8a6e58, 0x7a604c] }], perTile: 6, near: 0.9, far: 1.2, scale: [1, 1.05], face: true },
    { parts: [{ geo: motes, colors: [0xffe2a0, 0xffc870], additive: true }], perTile: 10, near: 0, far: 30, scale: [0.8, 1.3] },
  ],
};
