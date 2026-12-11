import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameMap } from './maps/map';
import { curveAt, liftAt, place, toWorld } from './track';
import { boxAt, vertexColored } from './mesh';

// Road-space: s = distance along the road (m), x = lateral offset from center (m, + = right).
// Gameplay only ever touches (s, x). Rendering converts through place().
export const LANE_W = 3.5;
export const LANES = 3;
export const ROAD_HALF = (LANES * LANE_W) / 2;
export const SHOULDER = 1.8;

/** Center x of lane i (0 = leftmost). */
export const laneX = (i: number) => (i - (LANES - 1) / 2) * LANE_W;

// Oncoming lanes sit left of ours, past a double yellow line. x = 0 stays the middle of our
// side, so the player, camera and our traffic never notice the road got wider.
export const ONCOMING = 2;
const MEDIAN = 0.6; // between our left lane edge and theirs: the double yellow line
/** Distance from x = 0 to the left edge of the asphalt. */
export const ROAD_LEFT = ROAD_HALF + MEDIAN + ONCOMING * LANE_W;
/** Center x of oncoming lane i (0 = next to the yellow line). */
export const oncomingX = (i: number) => -ROAD_HALF - MEDIAN - LANE_W / 2 - i * LANE_W;
const LEDGE = 3; // elevated roads: m of walkway past the shoulder before the drop

/**
 * Sea maps: the seafront on the right, as (m past the shoulder, height) points.
 * A promenade at road level, a low wall, then a wide beach sloping into the water.
 * The road is flat on these maps, so the waterline always lands at SEA_Y.
 */
export const SEA_Y = -1.6;
export const PROMENADE = 6; // m of paving before the wall
export const WATERLINE = 38; // m past the shoulder where sand meets sea
const BEACH: [number, number][] = [[0, 0], [PROMENADE, 0], [PROMENADE + 0.05, -0.8], [16, -1], [28, -1.3], [WATERLINE, SEA_Y - 0.02], [46, -2.4], [70, -4.5]];
function beachY(d: number) {
  for (let i = 1; i < BEACH.length; i++) {
    const [d1, y1] = BEACH[i];
    if (d <= d1) {
      const [d0, y0] = BEACH[i - 1];
      return y0 + ((y1 - y0) * (d - d0)) / (d1 - d0);
    }
  }
  return BEACH[BEACH.length - 1][1];
}

/** Ground height beside the road at x: the gentle valley, the beach, or the drop beside an elevated road. */
export function groundY(map: GameMap, x: number) {
  if (map.sea !== undefined && x > 0) return beachY(x - ROAD_HALF - SHOULDER);
  const d = away(x);
  if (map.elevated && d > ROAD_HALF + SHOULDER + LEDGE) return -map.elevated.drop;
  return liftAt(d);
}

/** Off the asphalt, on either shoulder. */
export const onShoulder = (x: number) => x > ROAD_HALF || x < -ROAD_LEFT;
/** Distance from the road as if it were symmetric: the left side measures from its own edge. */
export const away = (x: number) => (x < 0 ? -x - (ROAD_LEFT - ROAD_HALF) : x);

export { place };

const CHUNK = 54; // multiple of the dash period so dashes tile
const CHUNKS = 10; // 540 m, past the fog
const YELLOW = 0xf2c45a;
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
function ribbon(
  xs: number[],
  s0: number,
  len: number,
  lift: boolean | ((x: number) => number) = false,
  tint?: (s: number, x: number, out: THREE.Color) => THREE.Color,
) {
  const n = Math.max(1, Math.round(len / STEP));
  const pos: number[] = [];
  const col: number[] = [];
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i <= n; i++) {
    const s = s0 + (len * i) / n;
    for (const x of xs) {
      toWorld(s, x, typeof lift === 'function' ? lift(x) : lift ? liftAt(Math.abs(x)) : 0, v);
      pos.push(v.x, v.y, v.z);
      if (tint) tint(s, x, c).toArray(col, col.length);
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
  if (tint) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Smooth value noise in road space (s, x), so ground patches stay put whatever the rebase does.
const hash = (i: number, j: number) => {
  const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return h - Math.floor(h);
};
function noise(u: number, w: number) {
  const i = Math.floor(u);
  const j = Math.floor(w);
  const fu = u - i;
  const fw = w - j;
  const su = fu * fu * (3 - 2 * fu);
  const sw = fw * fw * (3 - 2 * fw);
  const a = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * su;
  const b = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * su;
  return a + (b - a) * sw;
}

/** Ground color at (s, x): the map's ground blended with its groundMix in soft patches. */
function groundTint(map: GameMap) {
  const pal = [map.ground, ...(map.groundMix ?? [])].map((h) => new THREE.Color(h));
  return (s: number, x: number, out: THREE.Color) => {
    const t = Math.min(0.999, noise(s / 34, x / 22) * 0.7 + noise(s / 9, x / 7) * 0.3); // big patches, fine grain
    const f = t * (pal.length - 1);
    const k = Math.floor(f);
    return out.copy(pal[k]).lerp(pal[Math.min(k + 1, pal.length - 1)], f - k);
  };
}

const across = (x0: number, w: number) => [x0, x0 + w];

// Roadside furniture: speed reference posts and curve chevrons. Built in car-local space
// (-z forward, front faces +z toward the driver), baked per chunk with vertex colors.
const POST_EVERY = 18; // m: three per side per chunk, the beat that sells speed
const CHEVRON_EVERY = 27; // m
const CHEVRON_MIN_CURVE = 1 / 1100; // only real bends get signs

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
  place(dummy, s, x, liftAt(away(x)));
  dummy.updateMatrix();
  return src.clone().applyMatrix4(dummy.matrix);
}

function furniture(s0: number) {
  const out: THREE.BufferGeometry[] = [];
  const x = ROAD_HALF + SHOULDER + 0.4;
  const xl = ROAD_LEFT + SHOULDER + 0.4;
  for (let s = s0; s < s0 + CHUNK; s += POST_EVERY) out.push(baked(POST, s, -xl), baked(POST, s, x));
  for (let s = s0 + 9; s < s0 + CHUNK; s += CHEVRON_EVERY) {
    const k = curveAt(s);
    if (Math.abs(k) < CHEVRON_MIN_CURVE) continue;
    const dir = k > 0 ? 1 : -1; // bends right: sign on the left (outside), arrow points right
    out.push(baked(CHEVRON[dir], s, dir > 0 ? -(xl + 0.8) : x + 0.8));
  }
  return mergeGeometries(out);
}

function buildChunk(s0: number, map: GameMap) {
  const edge = ROAD_HALF + SHOULDER;
  const edgeL = ROAD_LEFT + SHOULDER;
  const asphalt = ribbon(across(-ROAD_LEFT, ROAD_LEFT + ROAD_HALF), s0, CHUNK);
  const shoulders = mergeGeometries([
    ribbon(across(-edgeL, SHOULDER), s0, CHUNK),
    ribbon(across(ROAD_HALF, SHOULDER), s0, CHUNK),
  ]);
  const lines: THREE.BufferGeometry[] = [
    ribbon(across(-ROAD_LEFT + 0.2, LINE_W), s0, CHUNK),
    ribbon(across(ROAD_HALF - 0.2 - LINE_W, LINE_W), s0, CHUNK),
  ];
  const dashed = (x: number) => {
    for (let s = 0; s < CHUNK; s += DASH_PERIOD) lines.push(ribbon(across(x - LINE_W / 2, LINE_W), s0 + s, DASH));
  };
  for (let i = 1; i < LANES; i++) dashed(-ROAD_HALF + i * LANE_W);
  for (let i = 1; i < ONCOMING; i++) dashed(oncomingX(i) + LANE_W / 2);
  const mid = -ROAD_HALF - MEDIAN / 2; // double yellow: no crossing
  const center = mergeGeometries([ribbon(across(mid + 0.08, LINE_W), s0, CHUNK), ribbon(across(mid - 0.08 - LINE_W, LINE_W), s0, CHUNK)]);
  const out = [edge, edge + LEDGE, edge + LEDGE + 0.05, edge + 6, edge + 10, edge + 15, edge + 20, edge + 30, edge + 50, edge + 75, edge + 100, edge + GROUND_W];
  const outL = out.map((d) => -(d + edgeL - edge)).reverse();
  const ground_ = (x: number) => groundY(map, x);
  // Elevated: a concrete wall on each edge. Same strip trick as the ground: x barely steps,
  // y jumps, so the cross-section stands up.
  const WALL_H = 1.1;
  const wallAt = (x0: number) => {
    const xs = [x0, x0 + 0.01, x0 + 0.3, x0 + 0.31];
    return ribbon(xs, s0, CHUNK, (x) => (x > x0 + 0.005 && x < x0 + 0.305 ? WALL_H : 0));
  };
  const wall = map.elevated ? mergeGeometries([wallAt(-edgeL - 0.31), wallAt(edge)]) : new THREE.BufferGeometry();
  const tint = groundTint(map);
  const ground = mergeGeometries([
    ribbon(outL, s0, CHUNK, ground_, tint),
    map.sea === undefined ? ribbon(out, s0, CHUNK, ground_, tint) : seafront(s0, edge, map),
  ]);
  return { asphalt, shoulders, lines: mergeGeometries(lines), center, ground, wall, furniture: furniture(s0) };
}

const PAVING = [new THREE.Color(0xe8e0d2), new THREE.Color(0xb9a892)];
const DRY = new THREE.Color(0xf3e2bc);
const WET = new THREE.Color(0xcdb186);
const FOAM = new THREE.Color(0xffffff);

/** The seafront: patterned promenade, wall, beach going from dry to wet, and a line of foam. */
function seafront(s0: number, edge: number, map: GameMap) {
  const xs = [0, 1.5, 3, 4.5, PROMENADE, PROMENADE + 0.05, 10, 16, 22, 28, 33, WATERLINE, 46, 70].map((d) => edge + d);
  const ground = ribbon(xs, s0, CHUNK, (x) => groundY(map, x), (_s, x, c) => {
    const d = x - edge;
    if (d < PROMENADE + 0.02) return c.copy(PAVING[d > 4.6 ? 1 : 0]); // pale stone, a darker kerb along the wall
    return c.copy(DRY).lerp(WET, Math.min(1, Math.max(0, (d - 24) / (WATERLINE - 24))) ** 1.5);
  });
  // Foam: a thin bright band riding just above the water where the sand goes under.
  const foam = ribbon([edge + WATERLINE - 1.2, edge + WATERLINE - 0.4, edge + WATERLINE + 1.2], s0, CHUNK, () => SEA_Y + 0.08, (_s, x, c) =>
    c.copy(FOAM).lerp(WET, x < edge + WATERLINE - 1 ? 0.5 : 0),
  );
  return mergeGeometries([ground, foam]);
}

type Part = 'asphalt' | 'shoulders' | 'lines' | 'center' | 'ground' | 'wall' | 'furniture';

export function createRoad(parent: THREE.Object3D, map: GameMap) {
  const mats: Record<Part, THREE.Material> = {
    asphalt: flat(map.asphalt, 1),
    shoulders: flat(map.shoulder, 1),
    lines: flat(map.lines, 2),
    center: flat(YELLOW, 2),
    ground: new THREE.MeshLambertMaterial({ vertexColors: true }),
    wall: new THREE.MeshLambertMaterial({ color: map.elevated?.wall ?? 0, flatShading: true }),
    furniture: vertexColored(),
  };
  const parts: Part[] = ['asphalt', 'shoulders', 'lines', 'center', 'ground', 'wall', 'furniture'];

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
        const geo = buildChunk(want * CHUNK, map);
        parts.forEach((p, j) => {
          c.meshes[j].geometry.dispose();
          c.meshes[j].geometry = geo[p];
        });
      }
    },
  };
}
