import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameMap } from './maps/map';
import { liftAt, toWorld } from './track';

// Road-space: s = distance along the road (m), x = lateral offset from center (m, + = right).
// Gameplay only ever touches (s, x). Rendering converts through place().
export const LANE_W = 3.5;
export const LANES = 3;
export const ROAD_HALF = (LANES * LANE_W) / 2;
export const SHOULDER = 1.8;

/** Center x of lane i (0 = leftmost). */
export const laneX = (i: number) => (i - (LANES - 1) / 2) * LANE_W;

export { place } from './track';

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
  return { asphalt, shoulders, lines: mergeGeometries(lines), ground };
}

type Part = 'asphalt' | 'shoulders' | 'lines' | 'ground';

export function createRoad(parent: THREE.Object3D, map: GameMap) {
  const mats: Record<Part, THREE.Material> = {
    asphalt: flat(map.asphalt, 1),
    shoulders: flat(map.shoulder, 1),
    lines: flat(map.lines, 2),
    ground: new THREE.MeshLambertMaterial({ color: map.ground }),
  };
  const parts: Part[] = ['asphalt', 'shoulders', 'lines', 'ground'];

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
