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

// Morro do Careca (Natal, RN): the big dune at the end of the beach, green on its crown and
// flanks, with the famous bald strip of sand running down its face to the sea. Faceted and
// unlit like the sky layers, colors baked per triangle with a soft side light and the haze of
// distance, so it sits on the horizon like part of the painting.
function careca(horizon: THREE.Color) {
  const SAND = new THREE.Color(0xfbe9c4);
  const SAND_LOW = new THREE.Color(0xf0d29c);
  const GREEN = new THREE.Color(0x4a7a36);
  const GREEN_DARK = new THREE.Color(0x335e2a);
  const light = new THREE.Vector3(-0.55, 0.75, 0.45).normalize();
  const wob = (x: number, z: number) => Math.sin(x * 0.21) * Math.cos(z * 0.17) * 2.2 + Math.sin(x * 0.07 + z * 0.11) * 3;

  // A hill: a half ellipsoid with a lumpy surface. paint(x, y, z) picks each triangle's color.
  const hill = (w: number, h: number, d: number, paint: (x: number, y: number, z: number) => THREE.Color) => {
    const g = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(w, h, d).toNonIndexed();
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const y = p.getY(i);
      // a rounder, taller crown (dunes pile up to a point), then lumps
      const rr = Math.min(1, Math.hypot(x / w, z / d));
      if (y > 0.5) p.setY(i, y + h * 0.18 * (1 - rr) ** 1.3 + wob(x, z) * (y / h));
    }
    g.computeVertexNormals();
    const col: number[] = [];
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const n = new THREE.Vector3();
    const out = new THREE.Color();
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i);
      b.fromBufferAttribute(p, i + 1);
      c.fromBufferAttribute(p, i + 2);
      n.subVectors(c, b).cross(a.clone().sub(b)).normalize();
      const m = a.clone().add(b).add(c).divideScalar(3);
      out.copy(paint(m.x, m.y, m.z)).multiplyScalar(0.74 + 0.36 * Math.max(0, n.dot(light))).lerp(horizon, 0.18);
      for (let k = 0; k < 3; k++) col.push(out.r, out.g, out.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };

  const W = 80;
  const H = 70;
  const D = 52;
  const dune = hill(W, H, D, (x, y, z) => {
    const t = y / (H * 1.18); // 0 at the beach, 1 at the crown
    const phi = Math.atan2(x, z); // 0 = facing the bay
    // The bald strip: wide at the foot, narrowing up the face, ragged at its edges.
    const half = 0.95 - 0.8 * t + Math.sin(y * 0.35 + x * 0.2) * 0.06;
    if (z > 0 && Math.abs(phi) < half && t < 0.9) return SAND_LOW.clone().lerp(SAND, t);
    return Math.sin(x * 0.5) * Math.cos(z * 0.4) > 0.2 ? GREEN_DARK : GREEN;
  });
  const geos: THREE.BufferGeometry[] = [];
  // The morro closes the bay, its sand face turned toward the water and the road.
  const MORRO = new THREE.Vector3(235, 0, -420);
  const morro = new THREE.Object3D();
  morro.position.copy(MORRO);
  morro.lookAt(0, 0, -60); // face toward the road, so the sand strip is what you see
  morro.updateMatrix();
  geos.push(dune.applyMatrix4(morro.matrix));
  // A green shoulder behind it, so it grows out of the coast instead of floating.
  const back = hill(90, 34, 60, (x, _y, z) => (Math.sin(x * 0.6 + z * 0.3) > 0 ? GREEN : GREEN_DARK));
  geos.push(back.applyMatrix4(morro.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(-40, 0, -45))));

  // The bay: our beach runs ahead and curves right, out to the foot of the morro.
  const A = new THREE.Vector2(46, -200);
  const C = new THREE.Vector2(62, -470);
  const B = new THREE.Vector2(205, -385);
  const N = 36;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    pts.push(new THREE.Vector2().addScaledVector(A, (1 - u) ** 2).addScaledVector(C, 2 * u * (1 - u)).addScaledVector(B, u * u));
  }
  // land side = left of the direction of travel along the curve
  const left = pts.map((_p, i) => {
    const q = pts[Math.min(i + 1, N)];
    const o = pts[Math.max(i - 1, 0)];
    const dx = q.x - o.x;
    const dz = q.y - o.y;
    const l = Math.hypot(dx, dz);
    return new THREE.Vector2(dz / l, -dx / l);
  });
  // A strip along the curve from offset a to b (m toward land), heights ya -> yb, one color per quad.
  const strip = (a: number, b: number, ya: (i: number) => number, yb: (i: number) => number, color: (i: number) => THREE.Color) => {
    const pos: number[] = [];
    const col: number[] = [];
    for (let i = 0; i < N; i++) {
      const v = (j: number, off: number, y: number) => [pts[j].x + left[j].x * off, y, pts[j].y + left[j].y * off];
      const q = [v(i, a, ya(i)), v(i, b, yb(i)), v(i + 1, a, ya(i + 1)), v(i + 1, b, yb(i + 1))];
      pos.push(...q[0], ...q[2], ...q[1], ...q[1], ...q[2], ...q[3]);
      const c = color(i).clone().lerp(horizon, 0.18);
      for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };
  const bump = (i: number) => 3 + 2.5 * Math.sin(i * 1.7) + 1.5 * Math.sin(i * 0.6 + 1);
  // the land behind the bay climbs toward the morro, so the coast reads as one line ending in it
  const ridge = (i: number) => 14 + 38 * (i / N) ** 1.4 + 4 * Math.sin(i * 0.9);
  geos.push(
    strip(-2, 3, () => 0.12, () => 0.12, () => new THREE.Color(0xffffff)), // foam
    strip(3, 34, () => 0.2, () => 1.4, (i) => (i % 2 ? SAND_LOW : SAND)), // the beach
    strip(34, 44, () => 1.4, bump, () => GREEN), // dune grass rising behind it
    strip(44, 90, bump, (i) => bump(i) + 3, (i) => (i % 3 ? GREEN_DARK : GREEN)), // coastal scrub
    strip(90, 170, (i) => bump(i) + 3, ridge, (i) => (i % 2 ? GREEN_DARK : GREEN)), // the green slope
  );
  // Hotels and houses along the seafront, white and pastel, thinning out toward the morro.
  const PASTEL = [0xfbf6ec, 0xf3e6d0, 0xf6dcc8, 0xe8eef0];
  for (let i = 1; i < N - 6; i += 2) {
    const h = 8 + ((i * 7919) % 13) * (i < N * 0.6 ? 2 : 0.8); // tall hotels on the open beach, houses near the morro
    const w = 10 + ((i * 104729) % 8);
    const box = new THREE.BoxGeometry(w, h, 9).translate(0, h / 2 + bump(i), 0).toNonIndexed();
    const yaw = Math.atan2(left[i].x, left[i].y);
    box.rotateY(yaw).translate(pts[i].x + left[i].x * 52, 0, pts[i].y + left[i].y * 52);
    const n = box.attributes.position.count;
    const c = new THREE.Color(PASTEL[i % PASTEL.length]);
    const col: number[] = [];
    for (let k = 0; k < n; k += 6) {
      const shade = k < 12 ? 0.92 : k < 24 ? 1 : k < 36 ? 0.82 : 0.95; // faces: sides, top, front/back
      const f = c.clone().multiplyScalar(shade).lerp(horizon, 0.22);
      for (let j = 0; j < 6; j++) col.push(f.r, f.g, f.b);
    }
    box.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    box.deleteAttribute('normal');
    box.deleteAttribute('uv');
    geos.push(box);
  }
  for (const g of geos) {
    if (g.getAttribute('normal')) g.deleteAttribute('normal');
    if (g.getAttribute('uv')) g.deleteAttribute('uv');
  }
  return new THREE.Mesh(mergeGeometries(geos), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
}

// The seafront on the right: beach umbrellas, towels, kiosks and promenade lamps.
const umbrellaPole = at(new THREE.CylinderGeometry(0.035, 0.035, 2.3, 4), 1.15).rotateZ(0.08);
const umbrella = mergeGeometries([at(new THREE.ConeGeometry(1.4, 0.45, 8), 2.35), at(new THREE.CylinderGeometry(1.42, 1.42, 0.08, 8), 2.1)]).rotateZ(0.08);
const towel = new THREE.BoxGeometry(0.9, 0.03, 1.8).translate(1.4, 0.02, 0.3);
const kiosk = mergeGeometries([at(new THREE.BoxGeometry(3.2, 2.2, 3), 1.1), new THREE.BoxGeometry(0.6, 1, 3.4).translate(1.9, 0.5, 0)]);
const kioskRoof = new THREE.CylinderGeometry(0.01, 3, 1.2, 4).rotateY(Math.PI / 4).translate(0, 2.8, 0);
const lampPole = mergeGeometries([at(new THREE.CylinderGeometry(0.07, 0.1, 4.6, 5), 2.3), new THREE.BoxGeometry(1.2, 0.08, 0.08).translate(0.55, 4.55, 0)]);
const lampHead = new THREE.BoxGeometry(0.45, 0.16, 0.3).translate(1.1, 4.45, 0);

const GREENS = [0x6f9a4e, 0x7fae58, 0x5e8a46];
const STONE = [0xc9b28e, 0xb8a07c, 0xd6c19c];

export const coast: GameMap = {
  id: 'coast',
  label: 'Litoral',
  mood: 'Orla de fim de tarde: areia larga e mar turquesa à direita, a praia curvando até o Morro do Careca.',
  traits: { curves: 2, hills: 1 },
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
  seaMark: careca,
  // Wide bends along the seafront, flat like a real beach road (so the sand meets the sea), hills inland.
  track: { maxCurve: 1 / 450, straight: [200, 500], curve: [250, 500], hills: 0, rise: 8 },
  props: [
    // seafront
    {
      parts: [{ geo: palmTrunk, colors: [0x8a6a4e, 0x7a5c44] }, { geo: palmCrown, colors: GREENS }, { geo: coconuts, colors: [0x6b4a2a] }],
      perTile: 6,
      near: 5,
      far: 24,
      scale: [0.9, 1.35],
      side: 'right',
    },
    { parts: [{ geo: lampPole, colors: [0x3e4a52] }, { geo: lampHead, colors: [0xf4efe4] }], perTile: 2, near: 0.6, far: 0.7, scale: [1, 1], face: true, side: 'right' },
    {
      parts: [{ geo: umbrellaPole, colors: [0xf4f0e8] }, { geo: umbrella, colors: [0xe9573f, 0xf2c45a, 0x3fa7b5, 0xf6f1e6, 0x5a8adf, 0xe07aa0] }, { geo: towel, colors: [0xe9573f, 0x3fa7b5, 0xf2c45a, 0xffffff] }],
      perTile: 9,
      near: 12,
      far: 30,
      scale: [0.9, 1.1],
      side: 'right',
    },
    {
      parts: [{ geo: kiosk, colors: [0xf6f1e6, 0x3fa7b5, 0xf2c45a] }, { geo: kioskRoof, colors: [0xc9a06a, 0xb8905a] }],
      perTile: 0.6,
      near: 9,
      far: 12,
      scale: [1, 1.15],
      face: true,
      side: 'right',
    },
    // land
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
