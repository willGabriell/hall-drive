import * as THREE from 'three';
import { LANES, LANE_W, laneX, place } from './road';
import { boxAt, merge, paint, vertexColored } from './mesh';
import { player, CAR_LEN, CAR_WID } from './player';

// ---- vehicle look -------------------------------------------------------
// Each vehicle is two draw calls: a merged vertex-colored body (wheels, glass and a contact
// shadow included) and its tail lights, which swap material when braking.

const BODY = vertexColored();
const TAIL_OFF = new THREE.MeshLambertMaterial({ color: 0x8a2a2a });
const TAIL_ON = new THREE.MeshBasicMaterial({ color: 0xff4a3a });
const GLASS = 0x4b5a6a;
const TYRE = 0x2e2a30;
const SHADOW = 0x3f3b45; // a touch darker than asphalt: reads as contact shadow, no shadow map
const TRIM = 0x55505a;

function wheels(wid: number, zs: number[], r = 0.34) {
  const out: THREE.BufferGeometry[] = [];
  for (const z of zs)
    for (const side of [-1, 1]) {
      const g = new THREE.CylinderGeometry(r, r, 0.26, 8).rotateZ(Math.PI / 2).translate((side * wid) / 2, r, z);
      out.push(paint(g, TYRE));
    }
  return out;
}
const shadow = (wid: number, len: number) => paint(new THREE.PlaneGeometry(wid + 0.5, len + 0.6).rotateX(-Math.PI / 2).translate(0, 0.03, 0), SHADOW);

function tails(wid: number, len: number, y: number) {
  return merge([-1, 1].map((side) => boxAt(0.35, 0.16, 0.06, side * wid * 0.33, y, len / 2 + 0.01, 0xffffff)));
}

interface Kind {
  len: number;
  wid: number;
  /** cruise speed range, m/s */
  vMin: number;
  vMax: number;
  /** lanes it may drive in (0 = leftmost) */
  lanes: number[];
  tailY: number;
  /** body parts in vehicle space (-z forward), centered on the footprint */
  parts(color: number): THREE.BufferGeometry[];
}

const sedan: Kind = {
  len: 4.3, wid: 1.8, vMin: 22, vMax: 30, lanes: [0, 1, 2], tailY: 0.75,
  parts: (c) => [
    boxAt(1.8, 0.7, 4.3, 0, 0.6, 0, c),
    boxAt(1.5, 0.5, 2.1, 0, 1.2, 0.25, GLASS),
    boxAt(1.55, 0.08, 1.95, 0, 1.48, 0.25, c),
    ...wheels(1.8, [-1.38, 1.38]),
  ],
};
const wagon: Kind = {
  len: 4.6, wid: 1.8, vMin: 21, vMax: 28, lanes: [0, 1, 2], tailY: 0.8,
  parts: (c) => [
    boxAt(1.8, 0.7, 4.6, 0, 0.6, 0, c),
    boxAt(1.5, 0.52, 3.0, 0, 1.21, 0.55, GLASS), // long glasshouse to the tail
    boxAt(1.55, 0.08, 2.85, 0, 1.5, 0.6, c),
    boxAt(1.4, 0.06, 1.8, 0, 1.58, 0.7, TRIM), // roof rails
    ...wheels(1.8, [-1.5, 1.5]),
  ],
};
const van: Kind = {
  len: 4.9, wid: 1.95, vMin: 20, vMax: 26, lanes: [1, 2], tailY: 0.9,
  parts: (c) => [
    boxAt(1.95, 1.75, 4.1, 0, 1.2, 0.4, c), // tall box
    boxAt(1.95, 0.75, 0.8, 0, 0.7, -2.05, c), // short nose
    boxAt(1.7, 0.6, 0.06, 0, 1.6, -1.66, GLASS, 0, -0.35), // raked windshield
    boxAt(0.05, 0.5, 1.2, 0.98, 1.55, -0.9, GLASS),
    boxAt(0.05, 0.5, 1.2, -0.98, 1.55, -0.9, GLASS),
    ...wheels(1.95, [-1.6, 1.6], 0.36),
  ],
};
const pickup: Kind = {
  len: 5.2, wid: 1.9, vMin: 21, vMax: 28, lanes: [0, 1, 2], tailY: 0.85,
  parts: (c) => [
    boxAt(1.9, 0.75, 5.2, 0, 0.7, 0, c),
    boxAt(1.6, 0.6, 1.6, 0, 1.37, -0.5, GLASS), // cab
    boxAt(1.65, 0.08, 1.5, 0, 1.7, -0.5, c),
    boxAt(1.7, 0.08, 2.1, 0, 1.09, 1.45, SHADOW), // open bed floor
    ...wheels(1.9, [-1.7, 1.7], 0.38),
  ],
};
const TRAILER = 0xefe6d8;
const truck: Kind = {
  len: 12, wid: 2.5, vMin: 17, vMax: 22, lanes: [1, 2], tailY: 0.9, // trucks keep right
  parts: (c) => [
    boxAt(2.5, 2.2, 2.4, 0, 1.55, -4.7, c), // cab
    boxAt(2.25, 0.9, 0.05, 0, 2.05, -5.91, GLASS),
    boxAt(2.5, 2.9, 9, 0, 2.1, 1.5, TRAILER),
    boxAt(2.25, 0.3, 11.6, 0, 0.6, 0, TYRE), // chassis
    ...wheels(2.5, [-4.7, 2.8, 4.2]),
  ],
};
const CARS = [sedan, sedan, wagon, van, pickup]; // sedans most common
const TRUCK = truck;

function build(kind: Kind, color: number) {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge([shadow(kind.wid, kind.len), ...kind.parts(color)]), BODY));
  const tl = new THREE.Mesh(tails(kind.wid, kind.len, kind.tailY), TAIL_OFF);
  group.add(tl);
  return { group, tail: tl };
}

const PALETTE = [0xe07a5f, 0xf2cc8f, 0x81b29a, 0x3d405b, 0xf4f1de, 0x6d9dc5, 0xb56576];
const TRUCK_EVERY = 5; // 1 in 5 vehicles is a truck

// ---- simulation ---------------------------------------------------------

interface Vehicle {
  kind: Kind;
  group: THREE.Group;
  tail: THREE.Mesh;
  active: boolean;
  lane: number;
  s: number;
  ps: number;
  speed: number;
  target: number;
  braking: boolean;
  /** pass-by pitch, so cars don't all whoosh alike */
  voice: number;
}

const POOL = 60;
const AHEAD = 550; // spawn window around the player, m
const BEHIND = 300;
/** The rear-view mirror sees this far: never pop in or out closer than this behind. */
export const MIRROR_RANGE = 160;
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
    const kind = i % TRUCK_EVERY === TRUCK_EVERY - 1 ? TRUCK : CARS[i % CARS.length];
    const { group, tail } = build(kind, PALETTE[(i * 3) % PALETTE.length]); // *3: trucks don't all share a color
    group.visible = false;
    scene.add(group);
    return { kind, group, tail, active: false, lane: 0, s: 0, ps: 0, speed: 0, target: 0, braking: false, voice: 0.8 + Math.random() * 0.45 };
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
        else spawn(v, player.s - BEHIND, player.s - MIRROR_RANGE - 10);
      } else if (active.length > wanted) {
        const v = active.find((v) => v.s - player.s > HIDDEN_AHEAD || v.s < player.s - MIRROR_RANGE - 10);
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
      let best: { dist: number; dx: number; truck: boolean; rel: number; voice: number } | null = null;
      for (const v of pool) {
        if (!v.active) continue;
        const dx = laneX(v.lane) - player.x;
        const dist = Math.hypot(v.s - player.s, dx);
        if (!best || dist < best.dist) best = { dist, dx, truck: v.kind === TRUCK, rel: Math.abs(v.speed - player.speed), voice: v.voice };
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
        v.tail.material = v.braking ? TAIL_ON : TAIL_OFF;
      }
    },
  };
}
