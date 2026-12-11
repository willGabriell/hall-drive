import * as THREE from 'three';
import type { GameMap } from './maps/map';
import { ROAD_HALF, ROAD_LEFT, SHOULDER, groundY, place } from './road';
import { toWorld } from './track';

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
  const glow = new THREE.MeshBasicMaterial(); // neon and lit windows: unlit, still fogged
  const edge = ROAD_HALF + SHOULDER;
  const edgeL = ROAD_LEFT + SHOULDER;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const turn = new THREE.Quaternion();
  const color = new THREE.Color();
  const dummy = new THREE.Object3D(); // road-space -> world via place()

  const kinds = map.props.map((prop) => {
    const count = prop.perTile * TILES;
    const meshes = prop.parts.map((part) => {
      const mat =
        part.map || part.additive
          ? new THREE.MeshBasicMaterial({
              map: part.map ?? null,
              transparent: !!part.additive,
              blending: part.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
              depthWrite: !part.additive,
            })
          : part.glow
            ? glow
            : material;
      const im = new THREE.InstancedMesh(part.geo, mat, count);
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
        const side = map.sea !== undefined || Math.random() < 0.5 ? -1 : 1; // sea maps: right side is water
        const t = Math.random();
        const x = side * ((side < 0 ? edgeL : edge) + prop.near + (prop.far - prop.near) * t * t); // denser near the road
        const s = s0 + Math.random() * TILE;
        place(dummy, s, x, groundY(map, x));
        pos.copy(dummy.position);
        if (prop.face) q.copy(dummy.quaternion).multiply(turn.setFromAxisAngle(up, side > 0 ? Math.PI : 0)); // local +x toward the road
        else q.setFromAxisAngle(up, Math.random() * Math.PI * 2);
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
  const night = !!map.night;
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(night ? 16 : 38, 20), // at night: a small cool moon
    new THREE.MeshBasicMaterial({ color: night ? 0xeef0ff : 0xfff0d0, fog: false, depthWrite: false }),
  );
  sun.position.copy(sunDir).multiplyScalar(R * 0.9);
  sun.lookAt(0, 0, 0);
  dome.add(sun);

  // Painted layers, all unlit and fog-free, riding with the dome:
  // a soft halo around the sun, long cloud streaks, and 3 ridges of distant hills whose colors
  // fade toward the horizon the farther they are (atmospheric perspective).
  const flatMat = (color: THREE.ColorRepresentation, opacity = 1) =>
    new THREE.MeshBasicMaterial({ color, fog: false, depthWrite: false, transparent: opacity < 1, opacity, side: THREE.DoubleSide });
  for (const [r, o] of [[80, 0.22], [130, 0.1]] as const) {
    const halo = new THREE.Mesh(new THREE.CircleGeometry(night ? r * 0.5 : r, 28), flatMat(night ? 0xc8ccff : 0xfff0d0, night ? o * 0.5 : o));
    halo.position.copy(sunDir).multiplyScalar(R * 0.91);
    halo.lookAt(0, 0, 0);
    dome.add(halo);
  }
  const cloudColor = new THREE.Color(map.horizon).lerp(new THREE.Color(0xffffff), 0.55);
  for (let i = 0; i < 9; i++) {
    const cloud = new THREE.Mesh(new THREE.CircleGeometry(1, 16), flatMat(cloudColor, night ? 0.12 : 0.55));
    const az = (i / 9) * Math.PI * 2 + Math.random() * 0.5;
    const el = 0.12 + Math.random() * 0.22;
    cloud.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(R * 0.88);
    cloud.lookAt(0, 0, 0);
    cloud.scale.set(90 + Math.random() * 120, 10 + Math.random() * 8, 1); // long thin streaks
    dome.add(cloud);
  }
  const horizonC = new THREE.Color(map.horizon);
  const landC = new THREE.Color(map.hemi.ground).lerp(new THREE.Color(map.ground), 0.5);
  [
    { radius: 640, height: 85, mix: 0.55, seed: 1.7 },
    { radius: 720, height: 130, mix: 0.32, seed: 4.1 },
    { radius: 800, height: 175, mix: 0.16, seed: 8.3 },
  ].forEach((l, i) => {
    const N = map.skyline === 'city' ? 360 : 120; // city: narrower towers
    const pos: number[] = [];
    const heightAt = (a: number) => {
      const k = Math.floor((a / (Math.PI * 2)) * N);
      const n = 0.55 + 0.25 * Math.sin(a * 3 + l.seed) + 0.15 * Math.sin(a * 7 + l.seed * 2) + 0.05 * Math.sin(a * 17 + l.seed * 3);
      // mesas: the same noise snapped to two levels, so tops come out flat with steep sides.
      // city: a random tower height per pair of segments, on top of the same rolling base.
      const tower = Math.abs((Math.sin(Math.floor(k / 2) * 12.9898 + l.seed) * 43758.5453) % 1);
      return (
        l.height *
        (map.skyline === 'mesas'
          ? n > 0.62 ? 0.85 + 0.05 * Math.sin(a * 5) : 0.18
          : map.skyline === 'city'
            ? 0.12 + (tower > 0.85 ? 0.9 : 0.45) * tower * n
            : n)
      );
    };
    for (let k = 0; k <= N; k++) {
      const a = (k / N) * Math.PI * 2;
      const h = heightAt(a + 1e-6);
      const x = Math.sin(a) * l.radius;
      const z = -Math.cos(a) * l.radius;
      pos.push(x, -30, z, x, h, z);
    }
    const idx: number[] = [];
    for (let k = 0; k < N; k++) idx.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const ridge = new THREE.Mesh(g, flatMat(landC.clone().lerp(horizonC, 1 - l.mix)));
    ridge.renderOrder = -1 + (3 - i) * 0.01; // far ridges first, near ones paint over them
    dome.add(ridge);
    if (map.skyline === 'city' && night) {
      // A sea of lights: windows and streets as dots on the ridge, fading with distance like the ridge.
      const COUNT = [2600, 2000, 1400][i];
      const pts: number[] = [];
      const cols: number[] = [];
      const warm = [0xffd28a, 0xfff1d6, 0xffb36b, 0xff7a6a, 0xbfe3ff].map((h) => new THREE.Color(h));
      const c = new THREE.Color();
      for (let j = 0; j < COUNT; j++) {
        const a = Math.random() * Math.PI * 2;
        const top = heightAt(a);
        const y = -20 + (top + 18) * Math.random() ** 1.6; // denser low down: streets and lower floors
        pts.push(Math.sin(a) * (l.radius - 1), y, -Math.cos(a) * (l.radius - 1));
        c.copy(warm[Math.floor(Math.random() * warm.length)]).lerp(horizonC, 0.25 + (1 - l.mix) * 0.4);
        cols.push(c.r, c.g, c.b);
      }
      const g2 = new THREE.BufferGeometry();
      g2.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      g2.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      const lights = new THREE.Points(g2, new THREE.PointsMaterial({ size: [2.6, 2, 1.6][i], sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false }));
      lights.renderOrder = ridge.renderOrder + 0.001;
      dome.add(lights);
    }
  });
  if (night) {
    // Stars: faint dots high on the dome, none near the glow of the city.
    const pts: number[] = [];
    for (let j = 0; j < 700; j++) {
      const az = Math.random() * Math.PI * 2;
      const el = 0.25 + Math.random() * 1.3;
      pts.push(Math.sin(az) * Math.cos(el) * R * 0.95, Math.sin(el) * R * 0.95, -Math.cos(az) * Math.cos(el) * R * 0.95);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdcd8ff, size: 1.6, sizeAttenuation: false, fog: false, depthWrite: false, transparent: true, opacity: 0.75 }));
    stars.renderOrder = -1 + 0.005;
    dome.add(stars);
  }
  // Sea: a wide disc at a fixed height, riding with the dome but not with the hills.
  const SEA_Y = -10;
  const sea =
    map.sea === undefined ? null : new THREE.Mesh(new THREE.CircleGeometry(700, 32).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: map.sea }));
  if (sea) dome.add(sea);
  parent.add(dome);

  parent.add(new THREE.HemisphereLight(map.hemi.sky, map.hemi.ground, map.hemi.intensity));
  const light = new THREE.DirectionalLight(map.sun.color, map.sun.intensity);
  light.position.copy(sunDir); // directional: only the direction matters
  parent.add(light);

  return {
    dome,
    update(s: number, x: number) {
      toWorld(s, x, 0, dome.position); // position only: the sun stays put in the world
      if (sea) sea.position.y = SEA_Y - dome.position.y;
    },
  };
}
