import * as THREE from 'three';
import type { GameMap } from './maps/map';
import { ROAD_HALF, ROAD_LEFT, SEA_Y, SHOULDER, groundY, place } from './road';
import { frameAt, toWorld } from './track';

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
    const count = Math.ceil(prop.perTile) * TILES;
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
      const n = Math.ceil(prop.perTile);
      for (let i = 0; i < n; i++) {
        const idx = tile * n + i;
        const side = prop.side === 'right' ? 1 : prop.side === 'left' || map.sea !== undefined || Math.random() < 0.5 ? -1 : 1; // sea maps: the beach only gets props that ask for it
        const t = Math.random();
        const x = side * ((side < 0 ? edgeL : edge) + prop.near + (prop.far - prop.near) * t * t); // denser near the road
        const s = s0 + Math.random() * TILE;
        place(dummy, s, x, groundY(map, x));
        pos.copy(dummy.position);
        if (prop.face) q.copy(dummy.quaternion).multiply(turn.setFromAxisAngle(up, side > 0 ? Math.PI : 0)); // local +x toward the road
        else q.setFromAxisAngle(up, Math.random() * Math.PI * 2);
        const size = Math.random() < prop.perTile - i ? rand(prop.scale[0], prop.scale[1]) : 0; // fractional perTile: sometimes none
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
  const geo = new THREE.SphereGeometry(R, 48, 24);
  const top = new THREE.Color(map.skyTop);
  const horizon = new THREE.Color(map.horizon);
  const glowC = new THREE.Color(map.glow ?? map.horizon);
  const sunDir = new THREE.Vector3(...map.sun.dir).normalize();
  const c = new THREE.Color();
  const v = new THREE.Vector3();
  const p = geo.attributes.position;
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).divideScalar(R);
    const h = Math.max(0, v.y); // 0 at horizon, 1 at zenith
    c.copy(horizon).lerp(top, Math.pow(h, 0.6));
    // Golden hour: the sky warms toward the sun, strongest low and close to it, a wide soft lobe.
    const toward = Math.max(0, v.dot(sunDir));
    c.lerp(glowC, Math.min(1, Math.pow(toward, 4) * Math.pow(1 - h, 1.5) * 1.2));
    c.toArray(colors, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const dome = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  dome.renderOrder = -1;

  const night = !!map.night;
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(night ? 16 : (map.sunSize ?? 38), 24), // at night: a small cool moon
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
  if (map.rays) {
    // Sun shafts: long thin wedges from the sun, bright at the root and fading to nothing (additive).
    const pos: number[] = [];
    const col: number[] = [];
    const root = glowC.clone().lerp(new THREE.Color(0xffffff), 0.3).multiplyScalar(0.055);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + Math.random() * 0.25;
      const len = 180 + Math.random() * 320;
      const w = 0.06 + Math.random() * 0.08;
      pos.push(0, 0, 0, Math.cos(a - w) * len, Math.sin(a - w) * len, 0, Math.cos(a + w) * len, Math.sin(a + w) * len, 0);
      const k = 0.5 + Math.random() * 0.5;
      col.push(root.r * k, root.g * k, root.b * k, 0, 0, 0, 0, 0, 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const rays = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    rays.position.copy(sunDir).multiplyScalar(R * 0.905);
    rays.lookAt(0, 0, 0);
    rays.renderOrder = -1 + 0.02; // over the ridges: light spills across the hills
    dome.add(rays);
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
  // Peaks: slate rock under white caps (snow-white land would vanish into a pale sky).
  const landC = map.skyline === 'peaks' ? new THREE.Color(0x4f5d7a) : new THREE.Color(map.hemi.ground).lerp(new THREE.Color(map.ground), 0.5);
  const snowC = new THREE.Color(0xffffff);
  // Distant land. On sea maps it only fills the left half and turns with the road,
  // so the open sea always lies to the right.
  const land = new THREE.Group();
  dome.add(land);
  const leftOnly = (a: number) => {
    const d = Math.min(a - Math.PI, Math.PI * 2 - a); // 0 at straight ahead/behind, peaks at the left
    return d <= 0 ? 0 : Math.min(1, d / 0.7) ** 2;
  };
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
      // peaks: a triangle wave rides on the rolling base, sharp summits with valleys between.
      const tri = 1 - Math.abs((((a * (5 + i * 2)) / Math.PI + l.seed) % 2) - 1);
      const h =
        l.height *
        (map.skyline === 'mesas'
          ? n > 0.62 ? 0.85 + 0.05 * Math.sin(a * 5) : 0.18
          : map.skyline === 'city'
            ? 0.12 + (tower > 0.85 ? 0.9 : 0.45) * tower * n
            : map.skyline === 'peaks'
              ? 0.35 + 1.5 * n * n + 0.7 * tri * tri * n
              : n);
      return map.sea === undefined ? h : -30 + (h + 30) * leftOnly(a);
    };
    // Three rows per column: foot, snowline, summit. Peaks get white caps above the snowline;
    // every skyline gets a faint haze lift at the foot (lighter where it meets the horizon).
    const rock = landC.clone().lerp(horizonC, (1 - l.mix) * (map.skyline === 'peaks' ? 0.6 : 1)); // peaks: less haze, they tower
    const foot = rock.clone().lerp(horizonC, 0.35);
    const cap = snowC.clone().lerp(glowC, 0.25).lerp(horizonC, 0.35 - l.mix * 0.5); // caps catch the warm sun
    const cols: number[] = [];
    for (let k = 0; k <= N; k++) {
      const a = (k / N) * Math.PI * 2;
      const h = heightAt(a + 1e-6);
      const x = Math.sin(a) * l.radius;
      const z = -Math.cos(a) * l.radius;
      const snowy = map.skyline === 'peaks' && h > l.height * 0.95;
      const line = snowy ? l.height * 0.95 + (h - l.height * 0.95) * 0.35 : -30 + (h + 30) * 0.5; // caps on the summits only
      pos.push(x, -30, z, x, line, z, x, h, z);
      const top = snowy ? cap : rock;
      cols.push(foot.r, foot.g, foot.b, rock.r, rock.g, rock.b, top.r, top.g, top.b);
    }
    const idx: number[] = [];
    for (let k = 0; k < N; k++)
      for (let r = 0; r < 2; r++) {
        const a = 3 * k + r;
        idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.setIndex(idx);
    const ridgeMat = flatMat(0xffffff);
    ridgeMat.vertexColors = true;
    const ridge = new THREE.Mesh(g, ridgeMat);
    ridge.renderOrder = -1 + (3 - i) * 0.01; // far ridges first, near ones paint over them
    land.add(ridge);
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
      land.add(lights);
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
  let sea: THREE.Group | null = null;
  let boats: THREE.Group | null = null;
  let glitter: THREE.Points | null = null;
  let glitterBase: number[] = [];
  if (map.sea !== undefined) {
    sea = new THREE.Group();
    // Shallow turquoise near the cliffs, deepening farther out; the fog melts it into the sky.
    const disc = new THREE.RingGeometry(0.1, 700, 64, 14).rotateX(-Math.PI / 2);
    // No fog on the sea (the fog would swallow it whole from up on the cliff): its own ramp instead,
    // shallow -> deep -> a pale band at the horizon, lighter toward the sun.
    const shallow = new THREE.Color(map.sea).lerp(new THREE.Color(0xffffff), 0.15);
    const deep = new THREE.Color(map.sea).multiplyScalar(0.7);
    const dc: number[] = [];
    const dp = disc.attributes.position;
    const sunFlat = new THREE.Vector2(sunDir.x, sunDir.z).normalize();
    for (let i = 0; i < dp.count; i++) {
      const x = dp.getX(i);
      const z = dp.getZ(i);
      const r = Math.hypot(x, z);
      c.copy(shallow).lerp(deep, Math.min(1, r / 220));
      const toSun = r > 1 ? Math.max(0, (x * sunFlat.x + z * sunFlat.y) / r) : 0;
      c.lerp(horizonC, Math.min(1, Math.max(0, (r - 280) / 420)) * (0.65 + 0.35 * toSun));
      c.toArray(dc, i * 3);
    }
    disc.setAttribute('color', new THREE.Float32BufferAttribute(dc, 3));
    sea.add(new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));
    // Glitter: a path of sparks on the water under the sun, widening with distance, twinkling.
    const gp: number[] = [];
    glitterBase = [];
    const flat = new THREE.Vector2(sunDir.x, sunDir.z).normalize();
    for (let j = 0; j < 900; j++) {
      const d = 30 + Math.random() ** 0.7 * 620;
      const side = (Math.random() - 0.5) * (6 + d * 0.22) * (Math.random() + 0.3);
      gp.push(flat.x * d - flat.y * side, 0.05, flat.y * d + flat.x * side);
      glitterBase.push(1 - (d / 700) ** 1.5); // fades into the haze far out (no fog on additive dots)
    }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
    gg.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(gp.length).fill(1), 3));
    glitter = new THREE.Points(
      gg,
      new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, color: map.sun.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    );
    sea.add(glitter);
    dome.add(sea);
    // Sailboats far out on the right, turning with the road like the land does.
    boats = new THREE.Group();
    const hull = new THREE.BoxGeometry(1.4, 0.8, 6).translate(0, 0.4, 0);
    const sail = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1, -1.8), new THREE.Vector3(0, 9, 0.2), new THREE.Vector3(0, 1, 2.2)]);
    const haze = (h: number, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(h).lerp(horizonC, k), fog: false, side: THREE.DoubleSide });
    for (let j = 0; j < 6; j++) {
      const a = 0.75 + Math.random() * 1.9; // right side, clear of the far coast ahead
      const d = 160 + Math.random() * 300;
      const k = 0.35 + (d / 550) * 0.4;
      const b = new THREE.Group();
      b.add(new THREE.Mesh(hull, haze(0x2f3f55, k)), new THREE.Mesh(sail, haze(0xfffaf0, k * 0.8)));
      b.position.set(Math.sin(a) * d, 0, -Math.cos(a) * d);
      b.rotation.y = Math.random() * Math.PI;
      boats.add(b);
    }
    if (map.seaMark) boats.add(map.seaMark(horizonC));
    dome.add(boats);
  }
  parent.add(dome);

  parent.add(new THREE.HemisphereLight(map.hemi.sky, map.hemi.ground, map.hemi.intensity));
  const light = new THREE.DirectionalLight(map.sun.color, map.sun.intensity);
  light.position.copy(sunDir); // directional: only the direction matters
  parent.add(light);

  return {
    dome,
    update(s: number, x: number) {
      toWorld(s, x, 0, dome.position); // position only: the sun stays put in the world
      if (sea && boats && glitter) {
        sea.position.y = boats.position.y = SEA_Y - dome.position.y;
        land.rotation.y = boats.rotation.y = -frameAt(s).heading; // land left, sea right, whatever the bend
        const col = glitter.geometry.attributes.color as THREE.BufferAttribute;
        for (let j = 0; j < 90; j++) {
          const i = Math.floor(Math.random() * col.count);
          const v = (Math.random() < 0.35 ? 1 : Math.random() * 0.25) * glitterBase[i];
          col.setXYZ(i, v, v, v);
        }
        col.needsUpdate = true;
      }
    },
  };
}
