import * as THREE from 'three';
import type { GameMap } from './maps/map';
import { ROAD_HALF, SHOULDER, place } from './road';
import { liftAt, toWorld } from './track';

const TILE = 60; // m of road per scenery tile
const TILES = 8; // 480 m, past the fog

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/**
 * Props beside the road as one InstancedMesh per prop part (a handful of draw calls for
 * hundreds of trees). Tiles recycle like road chunks: a tile that falls behind is re-rolled
 * ahead, inside the fog.
 */
export function createScenery(parent: THREE.Object3D, map: GameMap) {
  const material = new THREE.MeshLambertMaterial({ flatShading: true }); // color comes per instance
  const edge = ROAD_HALF + SHOULDER;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const color = new THREE.Color();
  const dummy = new THREE.Object3D(); // road-space -> world via place()

  const kinds = map.props.map((prop) => {
    const count = prop.perTile * TILES;
    const meshes = prop.parts.map((part) => {
      const im = new THREE.InstancedMesh(part.geo, material, count);
      im.frustumCulled = false; // instances span the whole road; the box of the base geometry lies
      parent.add(im);
      return im;
    });
    return { prop, meshes };
  });

  function roll(tile: number, k: number) {
    const s0 = k * TILE;
    for (const { prop, meshes } of kinds) {
      for (let i = 0; i < prop.perTile; i++) {
        const idx = tile * prop.perTile + i;
        const side = Math.random() < 0.5 ? -1 : 1;
        const t = Math.random();
        const x = side * (edge + prop.near + (prop.far - prop.near) * t * t); // denser near the road
        const s = s0 + Math.random() * TILE;
        place(dummy, s, x, liftAt(Math.abs(x)));
        pos.copy(dummy.position);
        q.setFromAxisAngle(up, Math.random() * Math.PI * 2);
        const size = rand(prop.scale[0], prop.scale[1]);
        scl.set(size, size * rand(0.85, 1.15), size);
        m.compose(pos, q, scl);
        prop.parts.forEach((part, p) => {
          meshes[p].setMatrixAt(idx, m);
          meshes[p].setColorAt(idx, color.setHex(pick(part.colors)));
        });
      }
      for (const im of meshes) {
        im.instanceMatrix.needsUpdate = true;
        im.instanceColor!.needsUpdate = true;
      }
    }
  }
  const tiles = Array.from({ length: TILES }, (_, i) => i - 1);
  tiles.forEach((k, tile) => roll(tile, k));

  return {
    update(s: number) {
      const first = Math.floor(s / TILE) - 1;
      tiles.forEach((k, tile) => {
        if (k >= first) return;
        tiles[tile] = k + TILES;
        roll(tile, tiles[tile]);
      });
    },
  };
}

/** Gradient sky dome with a low sun and the map's lights, following the player. */
export function createSky(parent: THREE.Object3D, map: GameMap) {
  const R = 900;
  const geo = new THREE.SphereGeometry(R, 24, 12);
  const top = new THREE.Color(map.skyTop);
  const horizon = new THREE.Color(map.horizon);
  const c = new THREE.Color();
  const p = geo.attributes.position;
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const h = Math.max(0, p.getY(i) / R); // 0 at horizon, 1 at zenith
    c.copy(horizon).lerp(top, Math.pow(h, 0.6));
    c.toArray(colors, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const dome = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  dome.renderOrder = -1;

  const sunDir = new THREE.Vector3(...map.sun.dir).normalize();
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(38, 20),
    new THREE.MeshBasicMaterial({ color: 0xfff0d0, fog: false, depthWrite: false }),
  );
  sun.position.copy(sunDir).multiplyScalar(R * 0.9);
  sun.lookAt(0, 0, 0);
  dome.add(sun);
  parent.add(dome);

  parent.add(new THREE.HemisphereLight(map.hemi.sky, map.hemi.ground, map.hemi.intensity));
  const light = new THREE.DirectionalLight(map.sun.color, map.sun.intensity);
  light.position.copy(sunDir); // directional: only the direction matters
  parent.add(light);

  return {
    update(s: number, x: number) {
      toWorld(s, x, 0, dome.position); // position only: the sun stays put in the world
    },
  };
}
