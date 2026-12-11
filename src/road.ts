import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameMap } from './maps/map';

// Road-space: s = distance along the road (m), x = lateral offset from center (m, + = right).
// Gameplay only ever touches (s, x). Rendering converts through place().
export const LANE_W = 3.5;
export const LANES = 3;
export const ROAD_HALF = (LANES * LANE_W) / 2;
export const SHOULDER = 1.8;

/** Center x of lane i (0 = leftmost). */
export const laneX = (i: number) => (i - (LANES - 1) / 2) * LANE_W;

/** Puts a road-space point in the world. Straight road for v0: curves/hills only change this. */
export function place(obj: THREE.Object3D, s: number, x: number, y = 0) {
  obj.position.set(x, y, -s);
}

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

/** Strip in road-space: from (s0, x0) to (s0+len, x0+w), lying on the ground. */
function strip(x0: number, w: number, s0: number, len: number) {
  const g = new THREE.PlaneGeometry(w, len);
  g.rotateX(-Math.PI / 2);
  g.translate(x0 + w / 2, 0, -(s0 + len / 2));
  return g;
}

function buildChunkGeometries() {
  const asphalt = strip(-ROAD_HALF, ROAD_HALF * 2, 0, CHUNK);
  const shoulders = mergeGeometries([
    strip(-ROAD_HALF - SHOULDER, SHOULDER, 0, CHUNK),
    strip(ROAD_HALF, SHOULDER, 0, CHUNK),
  ]);
  const lines: THREE.BufferGeometry[] = [
    strip(-ROAD_HALF + 0.2, LINE_W, 0, CHUNK),
    strip(ROAD_HALF - 0.2 - LINE_W, LINE_W, 0, CHUNK),
  ];
  for (let i = 1; i < LANES; i++) {
    const x = -ROAD_HALF + i * LANE_W - LINE_W / 2;
    for (let s = 0; s < CHUNK; s += DASH_PERIOD) lines.push(strip(x, LINE_W, s, DASH));
  }
  return { asphalt, shoulders, lines: mergeGeometries(lines) };
}

export function createRoad(parent: THREE.Object3D, map: GameMap) {
  const geo = buildChunkGeometries();
  const mats = {
    asphalt: flat(map.asphalt, 1),
    shoulders: flat(map.shoulder, 1),
    lines: flat(map.lines, 2),
  };

  const chunks = Array.from({ length: CHUNKS }, (_, i) => {
    const g = new THREE.Group();
    g.add(
      new THREE.Mesh(geo.asphalt, mats.asphalt),
      new THREE.Mesh(geo.shoulders, mats.shoulders),
      new THREE.Mesh(geo.lines, mats.lines),
    );
    parent.add(g);
    return { group: g, k: i - 2 };
  });

  // Uniform ground that follows the player: moving it is invisible.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(2000, 2000),
    new THREE.MeshLambertMaterial({ color: map.ground }),
  );
  ground.rotation.x = -Math.PI / 2;
  parent.add(ground);

  return {
    /** Recycles chunks so the road never ends. s = player distance. */
    update(s: number) {
      const first = Math.floor(s / CHUNK) - 2; // keep 2 chunks behind
      for (const c of chunks) {
        if (c.k < first) c.k += CHUNKS;
        place(c.group, c.k * CHUNK, 0);
      }
      place(ground, s, 0);
    },
  };
}
