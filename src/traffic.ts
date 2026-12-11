import * as THREE from 'three';
import { LANES, LANE_W, laneX, place } from './road';
import { player, CAR_LEN, CAR_WID } from './player';

// ---- vehicle look -------------------------------------------------------

const mats = new Map<number, THREE.MeshLambertMaterial>();
const mat = (color: number) => {
  let m = mats.get(color);
  if (!m) mats.set(color, (m = new THREE.MeshLambertMaterial({ color, flatShading: true })));
  return m;
};
const TAIL_OFF = new THREE.MeshLambertMaterial({ color: 0x8a2a2a });
const TAIL_ON = new THREE.MeshBasicMaterial({ color: 0xff4a3a });
const GLASS = 0x4b5a6a;
const TYRE = 0x2e2a30;

const boxAt = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  return b;
};

function wheels(g: THREE.Group, wid: number, zs: number[]) {
  for (const z of zs)
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 8), mat(TYRE));
      w.rotation.z = Math.PI / 2;
      w.position.set((side * wid) / 2, 0.34, z);
      g.add(w);
    }
}

/** Two tail lights at the rear (+z). Returned so braking can swap their material. */
function tailLights(g: THREE.Group, wid: number, len: number, y: number) {
  return [-1, 1].map((side) => {
    const t = boxAt(0.35, 0.16, 0.06, TAIL_OFF, side * wid * 0.33, y, len / 2 + 0.01);
    g.add(t);
    return t;
  });
}

interface Kind {
  len: number;
  wid: number;
  /** cruise speed range, m/s */
  vMin: number;
  vMax: number;
  /** lanes it may drive in (0 = leftmost) */
  lanes: number[];
  build(color: number): { group: THREE.Group; tails: THREE.Mesh[] };
}

const CAR: Kind = {
  len: 4.3,
  wid: 1.8,
  vMin: 22, // ~80 km/h
  vMax: 30, // ~110 km/h
  lanes: [0, 1, 2],
  build(color) {
    const { len, wid } = CAR;
    const g = new THREE.Group();
    g.add(
      boxAt(wid, 0.7, len, mat(color), 0, 0.6, 0), // body
      boxAt(wid * 0.84, 0.5, len * 0.5, mat(GLASS), 0, 1.2, len * 0.06), // cabin
      boxAt(wid * 0.86, 0.08, len * 0.46, mat(color), 0, 1.48, len * 0.06), // roof
    );
    wheels(g, wid, [-len * 0.32, len * 0.32]);
    return { group: g, tails: tailLights(g, wid, len, 0.75) };
  },
};

const TRUCK: Kind = {
  len: 12,
  wid: 2.5,
  vMin: 17, // ~60 km/h
  vMax: 22, // ~80 km/h
  lanes: [1, 2], // trucks keep right
  build(color) {
    const { len, wid } = TRUCK;
    const g = new THREE.Group();
    const cabZ = -len / 2 + 1.3;
    const trailerLen = len - 3;
    g.add(
      boxAt(wid, 2.2, 2.4, mat(color), 0, 1.55, cabZ), // cab
      boxAt(wid * 0.9, 0.9, 0.05, mat(GLASS), 0, 2.05, cabZ - 1.21), // windshield
      boxAt(wid, 2.9, trailerLen, mat(TRAILER), 0, 2.1, len / 2 - trailerLen / 2), // trailer
      boxAt(wid * 0.9, 0.3, len - 0.4, mat(TYRE), 0, 0.6, 0), // chassis
    );
    wheels(g, wid, [cabZ, len / 2 - 3.2, len / 2 - 1.8]);
    return { group: g, tails: tailLights(g, wid, len, 0.9) };
  },
};

const PALETTE = [0xe07a5f, 0xf2cc8f, 0x81b29a, 0x3d405b, 0xf4f1de, 0x6d9dc5, 0xb56576];
const TRAILER = 0xefe6d8;
const TRUCK_EVERY = 5; // 1 in 5 vehicles is a truck

// ---- simulation ---------------------------------------------------------

interface Vehicle {
  kind: Kind;
  group: THREE.Group;
  tails: THREE.Mesh[];
  active: boolean;
  lane: number;
  s: number;
  ps: number;
  speed: number;
  target: number;
  braking: boolean;
}

const POOL = 60;
const AHEAD = 550; // spawn window around the player, m
const BEHIND = 300;
const HIDDEN_AHEAD = 420; // past the fog: safe to pop in/out
const MIN_GAP = 15; // m between bumpers when spawning

// Intelligent Driver Model: smooth following without collisions.
const IDM_A = 1.6; // comfy acceleration, m/s²
const IDM_B = 3; // comfy braking, m/s²
const IDM_S0 = 4; // standstill gap, m
const IDM_T = 1.3; // time headway, s
const IDM_MIN = -9; // hardest braking, m/s²

function idm(v: number, v0: number, gap: number, dv: number) {
  const sStar = IDM_S0 + v * IDM_T + (v * dv) / (2 * Math.sqrt(IDM_A * IDM_B));
  const a = IDM_A * (1 - (v / v0) ** 4 - (Math.max(0, sStar) / Math.max(gap, 0.1)) ** 2);
  return Math.max(IDM_MIN, a);
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export function createTraffic(scene: THREE.Scene) {
  const pool: Vehicle[] = Array.from({ length: POOL }, (_, i) => {
    const kind = i % TRUCK_EVERY === TRUCK_EVERY - 1 ? TRUCK : CAR;
    const { group, tails } = kind.build(PALETTE[(i * 3) % PALETTE.length]); // *3: trucks don't all share a color
    group.visible = false;
    scene.add(group);
    return { kind, group, tails, active: false, lane: 0, s: 0, ps: 0, speed: 0, target: 0, braking: false };
  });

  /** Which lanes the player's car overlaps, so traffic behind it slows down. */
  const playerInLane = (lane: number) => Math.abs(player.x - laneX(lane)) < (LANE_W + CAR_WID) / 2 - 0.4;

  /** vehicles per km, all lanes together */
  let density = 20;
  let filled = false;

  /**
   * Speed a new vehicle can enter (lane, s) at without anyone crashing, or null if the spot is bad.
   * Slows down to fit behind a queue; refuses spots where the car behind couldn't brake in time.
   */
  function entrySpeed(lane: number, s: number, len: number, target: number): number | null {
    if (Math.abs(player.s - s) < 20) return null; // never pop in next to the player
    const others = pool
      .filter((o) => o.active && o.lane === lane)
      .map((o) => ({ s: o.s, len: o.kind.len, speed: o.speed }));
    if (playerInLane(lane)) others.push({ s: player.s, len: CAR_LEN, speed: player.speed });

    let speed = target;
    let follower: { gap: number; speed: number } | null = null;
    for (const o of others) {
      const gap = Math.abs(o.s - s) - (o.len + len) / 2;
      if (gap < MIN_GAP) return null;
      if (o.s > s) speed = Math.min(speed, o.speed + Math.sqrt(2 * IDM_B * (gap - IDM_S0)));
      else if (!follower || gap < follower.gap) follower = { gap, speed: o.speed };
    }
    if (follower && (follower.speed - speed) ** 2 / (2 * IDM_B) > follower.gap - IDM_S0) return null;
    return speed;
  }

  function spawn(v: Vehicle, sMin: number, sMax: number) {
    for (let tries = 0; tries < 4; tries++) {
      const lane = v.kind.lanes[Math.floor(Math.random() * v.kind.lanes.length)];
      const s = rand(sMin, sMax);
      const target = rand(v.kind.vMin, v.kind.vMax) + (LANES - 1 - lane) * 2; // left lane is faster
      const speed = entrySpeed(lane, s, v.kind.len, target);
      if (speed === null) continue;
      v.active = v.group.visible = true;
      v.lane = lane;
      v.s = v.ps = s;
      v.target = target;
      v.speed = speed;
      return;
    }
  }

  function despawn(v: Vehicle) {
    v.active = v.group.visible = false;
  }

  return {
    setDensity(perKm: number) {
      density = perKm;
    },

    update(dt: number) {
      const wanted = Math.min(POOL, Math.round((density * (AHEAD + BEHIND)) / 1000));
      const active = pool.filter((v) => v.active);

      if (!filled) {
        // First frame: fill the whole window at once, nobody has seen it yet.
        for (const v of pool.slice(0, wanted)) spawn(v, player.s - BEHIND, player.s + AHEAD);
        filled = true;
      } else if (active.length < wanted) {
        // Pop in hidden: ahead in the fog, or behind the camera.
        const v = pool.find((v) => !v.active)!;
        if (Math.random() < 0.5) spawn(v, player.s + HIDDEN_AHEAD, player.s + AHEAD);
        else spawn(v, player.s - BEHIND, player.s - 60);
      } else if (active.length > wanted) {
        const v = active.find((v) => v.s - player.s > HIDDEN_AHEAD || v.s < player.s - 30);
        if (v) despawn(v);
      }

      // Leader per lane: sort each lane by s, follow the next one (or the player).
      const lanes: Vehicle[][] = Array.from({ length: LANES }, () => []);
      for (const v of active) lanes[v.lane].push(v);
      for (let l = 0; l < LANES; l++) {
        const list = lanes[l].sort((a, b) => a.s - b.s);
        const pIn = playerInLane(l);
        for (let i = 0; i < list.length; i++) {
          const v = list[i];
          let gap = Infinity;
          let leadSpeed = v.speed;
          const next = list[i + 1];
          if (next) {
            gap = next.s - v.s - (next.kind.len + v.kind.len) / 2;
            leadSpeed = next.speed;
          }
          if (pIn && player.s > v.s) {
            const pg = player.s - v.s - (CAR_LEN + v.kind.len) / 2;
            if (pg < gap) {
              gap = pg;
              leadSpeed = player.speed;
            }
          }
          const a = gap === Infinity ? idm(v.speed, v.target, 1e9, 0) : idm(v.speed, v.target, gap, v.speed - leadSpeed);
          v.ps = v.s;
          v.speed = Math.max(0, v.speed + a * dt);
          v.s += v.speed * dt;
          v.braking = a < -1;
        }
      }

      for (const v of active) if (v.s < player.s - BEHIND - 50 || v.s > player.s + AHEAD + 100) despawn(v);
    },

    /**
     * Player vs traffic, axis-aligned boxes in road-space. No game over: a bump costs speed.
     * Returns the impact speed (m/s) so the camera can shake.
     */
    /** Closest vehicle to the player, for the pass-by sound. dx > 0: it's on the right. */
    nearest() {
      let best: { dist: number; dx: number; truck: boolean; rel: number } | null = null;
      for (const v of pool) {
        if (!v.active) continue;
        const dx = laneX(v.lane) - player.x;
        const dist = Math.hypot(v.s - player.s, dx);
        if (!best || dist < best.dist) best = { dist, dx, truck: v.kind === TRUCK, rel: Math.abs(v.speed - player.speed) };
      }
      return best;
    },

    collide(): number {
      let impact = 0;
      for (const v of pool) {
        if (!v.active) continue;
        const ds = v.s - player.s;
        const dx = laneX(v.lane) - player.x;
        const overS = (v.kind.len + CAR_LEN) / 2 - Math.abs(ds);
        const overX = (v.kind.wid + CAR_WID) / 2 - Math.abs(dx);
        if (overS <= 0 || overX <= 0) continue;

        if (overS < overX) {
          // Nose to tail: separate along the road, the faster one gives up speed.
          const closing = Math.abs(player.speed - v.speed);
          impact = Math.max(impact, closing);
          if (ds > 0) {
            player.s -= overS;
            player.speed = Math.min(player.speed, v.speed) * 0.85;
          } else {
            v.s -= overS;
            player.speed = Math.max(player.speed, v.speed * 0.7); // shoved forward
            v.speed = Math.min(v.speed, player.speed) * 0.85;
          }
        } else {
          // Side swipe: push the player out sideways and bounce a little.
          impact = Math.max(impact, Math.abs(player.lateralVel));
          player.x -= Math.sign(dx) * overX;
          player.lateralVel = -Math.sign(dx) * 2;
          player.speed *= 0.97;
        }
      }
      return impact;
    },

    render(alpha: number) {
      for (const v of pool) {
        if (!v.active) continue;
        place(v.group, v.ps + (v.s - v.ps) * alpha, laneX(v.lane));
        for (const t of v.tails) t.material = v.braking ? TAIL_ON : TAIL_OFF;
      }
    },
  };
}
