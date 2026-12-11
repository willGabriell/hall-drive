import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameMap } from './maps/map';
import { curveAt, liftAt, place, toWorld } from './track';

// Road-space: s = distance along the road (m), x = lateral offset from center (m, + = right).
// Gameplay only ever touches (s, x). Rendering converts through place().
export const LANE_W = 3.5;
export const LANES = 3;
export const ROAD_HALF = (LANES * LANE_W) / 2;
export const SHOULDER = 1.8;

/** Center x of lane i (0 = leftmost). */
export const laneX = (i: number) => (i - (LANES - 1) / 2) * LANE_W;

export { place };

const CHUNK = 54; // multiple of the dash period so dashes tile
const CHUNKS = 10; // 540 m, past the fog
const DASH = 3;
const DASH_PERIOD = 9;
const LINE_W = 0.15;

// Thin flat strips drawn on top of each other: polygonOffset instead of y gaps,
// so far-away lines don't z-fight.
const flat = (color: number, layer: number) =>
  new THREE.MeshLambertMaterial({
    color,
    polygonOffset: true,
    polygonOffsetFactor: -layer,
    polygonOffsetUnits: -layer * 4,
  });

const STEP = 3; // m between cross-sections: plenty for radius >= 300 m
const GROUND_W = 220; // m of ground each side, past the fog

/**
 * A strip lying on the road from (s0, xs[0]) to (s0+len, xs[last]), bent along the track.
 * xs lists the cross-section; extra points let the ground lift away from the road.
 */
function ribbon(xs: number[], s0: number, len: number, lift = false) {
  const n = Math.max(1, Math.round(len / STEP));
  const pos: number[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const s = s0 + (len * i) / n;
    for (const x of xs) {
      toWorld(s, x, lift ? liftAt(Math.abs(x)) : 0, v);
      pos.push(v.x, v.y, v.z);
    }
  }
  const idx: number[] = [];
  const w = xs.length;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < w - 1; j++) {
      const a = i * w + j;
      const c = a + w; // next cross-section, forward
      idx.push(a, a + 1, c, a + 1, c + 1, c); // counter-clockwise seen from above
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const across = (x0: number, w: number) => [x0, x0 + w];

// Roadside furniture: speed reference posts and curve chevrons. Built in car-local space
// (-z forward, front faces +z toward the driver), baked per chunk with vertex colors.
const POST_EVERY = 18; // m: three per side per chunk, the beat that sells speed
const CHEVRON_EVERY = 27; // m
const CHEVRON_MIN_CURVE = 1 / 1100; // only real bends get signs

function paint(g: THREE.BufferGeometry, hex: number) {
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g.toNonIndexed();
}
const boxAt = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number, rz = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rz) g.rotateZ(rz);
  return paint(g.translate(x, y, z), hex);
};
const POST = mergeGeometries([boxAt(0.12, 1, 0.12, 0, 0.5, 0, 0xf3ede2), boxAt(0.13, 0.14, 0.13, 0, 0.82, 0, 0xe9a04f)]);
const chevron = (dir: 1 | -1) =>
  mergeGeometries([
    boxAt(0.08, 1.3, 0.08, 0, 0.65, 0, 0x4a4350),
    boxAt(1.1, 0.72, 0.05, 0, 1.5, 0, 0x2f2a33),
    // ">" from two bars, pointing where the road turns
    boxAt(0.42, 0.1, 0.03, -0.05 * dir, 1.62, 0.04, 0xf2c45a, -0.6 * dir),
    boxAt(0.42, 0.1, 0.03, -0.05 * dir, 1.38, 0.04, 0xf2c45a, 0.6 * dir),
  ]);
const CHEVRON = { 1: chevron(1), [-1]: chevron(-1) } as Record<number, THREE.BufferGeometry>;

const dummy = new THREE.Object3D();
function baked(src: THREE.BufferGeometry, s: number, x: number) {
  place(dummy, s, x, liftAt(Math.abs(x)));
  dummy.updateMatrix();
  return src.clone().applyMatrix4(dummy.matrix);
}

function furniture(s0: number) {
  const out: THREE.BufferGeometry[] = [];
  const x = ROAD_HALF + SHOULDER + 0.4;
  for (let s = s0; s < s0 + CHUNK; s += POST_EVERY) out.push(baked(POST, s, -x), baked(POST, s, x));
  for (let s = s0 + 9; s < s0 + CHUNK; s += CHEVRON_EVERY) {
    const k = curveAt(s);
    if (Math.abs(k) < CHEVRON_MIN_CURVE) continue;
    const dir = k > 0 ? 1 : -1; // bends right: sign on the left (outside), arrow points right
    out.push(baked(CHEVRON[dir], s, -dir * (x + 0.8)));
  }
  return mergeGeometries(out);
}

function buildChunk(s0: number) {
  const edge = ROAD_HALF + SHOULDER;
  const asphalt = ribbon(across(-ROAD_HALF, ROAD_HALF * 2), s0, CHUNK);
  const shoulders = mergeGeometries([
    ribbon(across(-edge, SHOULDER), s0, CHUNK),
    ribbon(across(ROAD_HALF, SHOULDER), s0, CHUNK),
  ]);
  const lines: THREE.BufferGeometry[] = [
    ribbon(across(-ROAD_HALF + 0.2, LINE_W), s0, CHUNK),
    ribbon(across(ROAD_HALF - 0.2 - LINE_W, LINE_W), s0, CHUNK),
  ];
  for (let i = 1; i < LANES; i++) {
    const x = -ROAD_HALF + i * LANE_W - LINE_W / 2;
    for (let s = 0; s < CHUNK; s += DASH_PERIOD) lines.push(ribbon(across(x, LINE_W), s0 + s, DASH));
  }
  const out = [edge, edge + 6, edge + 20, edge + 50, edge + 100, edge + GROUND_W];
  const ground = mergeGeometries([
    ribbon(out.map((d) => -d).reverse(), s0, CHUNK, true),
    ribbon(out, s0, CHUNK, true),
  ]);
  return { asphalt, shoulders, lines: mergeGeometries(lines), ground, furniture: furniture(s0) };
}

type Part = 'asphalt' | 'shoulders' | 'lines' | 'ground' | 'furniture';

export function createRoad(parent: THREE.Object3D, map: GameMap) {
  const mats: Record<Part, THREE.Material> = {
    asphalt: flat(map.asphalt, 1),
    shoulders: flat(map.shoulder, 1),
    lines: flat(map.lines, 2),
    ground: new THREE.MeshLambertMaterial({ color: map.ground }),
    furniture: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  };
  const parts: Part[] = ['asphalt', 'shoulders', 'lines', 'ground', 'furniture'];

  // Each chunk owns its geometry, rebuilt for its new stretch of road when it recycles.
  const chunks = Array.from({ length: CHUNKS }, () => {
    const meshes = parts.map((p) => {
      const m = new THREE.Mesh(new THREE.BufferGeometry(), mats[p]);
      m.frustumCulled = false; // geometry moves every rebuild; bounds would go stale
      parent.add(m);
      return m;
    });
    return { meshes, k: -Infinity };
  });

  return {
    /** Recycles chunks so the road never ends. s = player distance. */
    update(s: number) {
      const first = Math.floor(s / CHUNK) - 2; // keep 2 chunks behind
      for (let i = 0; i < CHUNKS; i++) {
        const c = chunks[i];
        const want = first + ((i - first) % CHUNKS + CHUNKS) % CHUNKS; // slot i holds k = i mod CHUNKS
        if (c.k === want) continue;
        c.k = want;
        const geo = buildChunk(want * CHUNK);
        parts.forEach((p, j) => {
          c.meshes[j].geometry.dispose();
          c.meshes[j].geometry = geo[p];
        });
      }
    },
  };
}
