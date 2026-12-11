import * as THREE from 'three';
import { LANES, LANE_W, ONCOMING, laneX, oncomingX, place } from './road';
import { additive, boxAt, fade, merge, paint, prism, tuck, vertexColored } from './mesh';
import { player, CAR_LEN, CAR_WID } from './player';

// ---- vehicle look -------------------------------------------------------
// Each vehicle is two draw calls: a merged vertex-colored body (wheels, glass and a contact
// shadow included) and its tail lights, which swap material when braking.

const BODY = vertexColored();
const TAIL_OFF = new THREE.MeshLambertMaterial({ color: 0x8a2a2a });
const TAIL_ON = new THREE.MeshBasicMaterial({ color: 0xff4a3a });
const BLINK = new THREE.MeshBasicMaterial({ color: 0xffb02e });
// Night: lit tails, headlights, a beam on the road ahead and long reflections on wet asphalt.
const TAIL_NIGHT = new THREE.MeshBasicMaterial({ color: 0xc8342a });
const HEAD = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
const BEAM = additive(0xfff0c8, 0.22, fade('linear'));
const RED_WET = additive(0xff3a2a, 0.5, fade('linear'));
const WHITE_WET = additive(0xfff0c8, 0.3, fade('linear'));
const HIGH_BEAM = additive(0xfff6e0, 0.45, fade('linear'));
const GLASS = 0x4b5a6a;
const TYRE = 0x2e2a30;
const SHADOW = 0x3f3b45; // a touch darker than asphalt: reads as contact shadow, no shadow map
const TRIM = 0x55505a;
const RIM = 0xbdb6ad;
const LAMP = 0xf3ead2;
const PLATE = 0xe9e3d6;

type P = [number, number]; // (z, y) in a side profile, -z forward

/** Tyres tucked under the body with a light rim on the outside, plus a dark liner so arches aren't see-through. */
function wheels(wid: number, zs: number[], r = 0.34) {
  const out: THREE.BufferGeometry[] = [];
  for (const z of zs) {
    out.push(boxAt(wid - 0.5, r * 1.3, r * 2.4, 0, r + 0.12, z, TYRE));
    for (const side of [-1, 1]) {
      const x = side * (wid / 2 - 0.1);
      out.push(paint(new THREE.CylinderGeometry(r, r, 0.26, 10).rotateZ(Math.PI / 2).translate(x, r, z), TYRE));
      out.push(paint(new THREE.CylinderGeometry(r * 0.58, r * 0.58, 0.04, 8).rotateZ(Math.PI / 2).translate(x + side * 0.12, r, z), RIM));
    }
  }
  return out;
}
const shadow = (wid: number, len: number) => paint(new THREE.PlaneGeometry(wid + 0.5, len + 0.6).rotateX(-Math.PI / 2).translate(0, 0.03, 0), SHADOW);

/**
 * Body side: the top line front to rear (both ends down at sill height), and the bottom edge
 * cut by a wheel arch over each axle. Extruded across the width, shoulders rolled in a little.
 */
function lower(top: P[], axles: number[], r: number, wid: number, color: number) {
  const sill = top[0][1];
  const aw = r + 0.12;
  const ah = 2 * r + 0.04;
  const bottom: P[] = [];
  for (const z of [...axles].sort((a, b) => b - a))
    bottom.push([z + aw, sill], [z + aw * 0.8, ah - 0.1], [z + aw * 0.35, ah], [z - aw * 0.35, ah], [z - aw * 0.8, ah - 0.1], [z - aw, sill]);
  const ys = top.map((p) => p[1]);
  return paint(tuck(prism([...top, ...bottom], wid), Math.min(...ys.slice(1, -1)) - 0.2, Math.max(...ys), 0.05), color);
}

/** Point on the line p→q at height y, nudged dz along the car. */
const at = (p: P, q: P, y: number, dz: number): P => [p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + dz, y];

/**
 * Greenhouse from four profile points (windshield base, roof front, roof rear, rear window base):
 * painted shell with tumblehome, side windows inset so pillars and roof frame them, and the
 * windshield and rear window as a slab poking just through the sloped faces.
 */
function cabin(wid: number, [a, b, c, d]: P[], color: number, k = 0.16) {
  const w = wid - 0.14;
  const T = (g: THREE.BufferGeometry) => tuck(g, a[1], b[1], k);
  const side: P[] = [at(a, b, a[1] + 0.07, 0.1), at(a, b, b[1] - 0.07, 0.1), at(d, c, c[1] - 0.07, -0.1), at(d, c, d[1] + 0.07, -0.1)];
  const screens: P[] = [[a[0] - 0.03, a[1] + 0.03], at(a, b, b[1] - 0.06, -0.03), at(d, c, c[1] - 0.06, 0.03), [d[0] + 0.03, d[1] + 0.03]];
  const mid = (b[0] + c[0]) / 2;
  return [
    paint(T(prism([a, b, c, d], w)), color),
    paint(T(prism(side, w + 0.03)), GLASS),
    paint(T(prism(screens, w - 0.3)), GLASS),
    paint(T(new THREE.BoxGeometry(w + 0.05, b[1] - a[1] - 0.04, 0.1).translate(0, (a[1] + b[1]) / 2, mid)), color), // B pillar
    boxAt(0.1, 0.09, 0.12, -(wid / 2 + 0.04), a[1] + 0.08, a[0] + 0.2, color), // door mirrors
    boxAt(0.1, 0.09, 0.12, wid / 2 + 0.04, a[1] + 0.08, a[0] + 0.2, color),
  ];
}

/** Bumpers, lamps, grille and plate at both ends of a car-sized vehicle. */
function ends(wid: number, len: number, lampY: number) {
  const f = -len / 2;
  const r = len / 2;
  return [
    boxAt(wid + 0.04, 0.16, 0.14, 0, 0.38, f + 0.03, TRIM),
    boxAt(wid + 0.04, 0.16, 0.14, 0, 0.4, r - 0.03, TRIM),
    boxAt(wid * 0.38, 0.13, 0.06, 0, lampY - 0.04, f - 0.01, TYRE), // grille
    boxAt(0.34, 0.12, 0.06, -(wid / 2 - 0.3), lampY, f - 0.01, LAMP),
    boxAt(0.34, 0.12, 0.06, wid / 2 - 0.3, lampY, f - 0.01, LAMP),
    boxAt(0.48, 0.12, 0.03, 0, 0.58, r + 0.01, PLATE),
  ];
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
  /** headlamp center: x from the middle, height */
  lamp: [number, number];
  /** tail lamp size, m; default 0.42 × 0.16 */
  tail?: [number, number];
  /** body parts in vehicle space (-z forward), centered on the footprint */
  parts(color: number): THREE.BufferGeometry[];
}

function tails(kind: Kind) {
  const [w, h] = kind.tail ?? [0.42, 0.16];
  return merge([-1, 1].map((side) => boxAt(w, h, 0.06, side * (kind.wid / 2 - w / 2 - 0.06), kind.tailY, kind.len / 2 + 0.02, 0xffffff)));
}

const sedan: Kind = {
  len: 4.3, wid: 1.8, vMin: 22, vMax: 30, lanes: [0, 1, 2], tailY: 0.78, lamp: [0.6, 0.66],
  parts: (c) => [
    lower([[-2.12, 0.3], [-2.15, 0.56], [-2.05, 0.72], [-1.5, 0.83], [-0.75, 0.9], [1.5, 0.95], [2.08, 0.93], [2.15, 0.76], [2.12, 0.3]], [-1.38, 1.38], 0.34, 1.8, c),
    ...cabin(1.8, [[-0.78, 0.88], [-0.05, 1.42], [0.9, 1.42], [1.55, 0.93]], c),
    ...ends(1.8, 4.3, 0.66),
    ...wheels(1.8, [-1.38, 1.38]),
  ],
};
const wagon: Kind = {
  len: 4.6, wid: 1.8, vMin: 21, vMax: 28, lanes: [0, 1, 2], tailY: 0.86, tail: [0.24, 0.3], lamp: [0.6, 0.66],
  parts: (c) => [
    lower([[-2.27, 0.3], [-2.3, 0.56], [-2.2, 0.72], [-1.6, 0.83], [-0.85, 0.9], [2.22, 0.95], [2.3, 0.8], [2.27, 0.3]], [-1.5, 1.5], 0.34, 1.8, c),
    ...cabin(1.8, [[-0.88, 0.88], [-0.12, 1.45], [2.08, 1.45], [2.26, 0.93]], c, 0.12),
    boxAt(0.05, 0.06, 2.2, -0.62, 1.49, 0.95, TRIM), // roof rails
    boxAt(0.05, 0.06, 2.2, 0.62, 1.49, 0.95, TRIM),
    ...ends(1.8, 4.6, 0.66),
    ...wheels(1.8, [-1.5, 1.5]),
  ],
};
const van: Kind = {
  len: 4.9, wid: 1.95, vMin: 20, vMax: 26, lanes: [1, 2], tailY: 1.0, tail: [0.2, 0.5], lamp: [0.675, 0.72],
  parts: (c) => {
    const T = (g: THREE.BufferGeometry) => tuck(g, 1.05, 2.05, 0.08);
    return [
      lower([[-2.42, 0.32], [-2.45, 0.6], [-2.38, 0.88], [-1.85, 1.02], [-1.25, 1.95], [-0.95, 2.05], [2.4, 2.05], [2.45, 1.95], [2.43, 0.32]], [-1.6, 1.6], 0.36, 1.95, c),
      paint(T(prism([[-1.88, 1.06], [-1.33, 1.88], [-1.1, 1.88], [-1.1, 1.06]], 1.65)), GLASS), // windshield
      paint(T(prism([[-1.68, 1.28], [-1.32, 1.84], [-0.65, 1.84], [-0.65, 1.28]], 1.98)), GLASS), // cab windows
      paint(T(prism([[0.1, 1.4], [0.1, 1.84], [1.6, 1.84], [1.6, 1.4]], 1.98)), GLASS), // side windows
      boxAt(0.62, 0.42, 0.04, -0.42, 1.62, 2.44, GLASS), // rear door windows
      boxAt(0.62, 0.42, 0.04, 0.42, 1.62, 2.44, GLASS),
      boxAt(0.03, 1.55, 0.04, 0, 1.2, 2.45, TYRE), // door split
      boxAt(1.98, 0.02, 0.02, 0, 1.1, 0.05, TYRE), // sliding door rail
      ...ends(1.95, 4.9, 0.72),
      ...wheels(1.95, [-1.6, 1.6], 0.36),
    ];
  },
};
const pickup: Kind = {
  len: 5.2, wid: 1.9, vMin: 21, vMax: 28, lanes: [0, 1, 2], tailY: 0.9, tail: [0.22, 0.32], lamp: [0.65, 0.78],
  parts: (c) => [
    lower([[-2.57, 0.34], [-2.6, 0.65], [-2.5, 0.9], [-1.9, 1.0], [-1.0, 1.05], [2.55, 1.08], [2.6, 0.95], [2.57, 0.34]], [-1.7, 1.7], 0.38, 1.9, c),
    ...cabin(1.9, [[-1.0, 1.03], [-0.5, 1.66], [0.3, 1.66], [0.42, 1.04]], c, 0.12),
    boxAt(1.62, 0.04, 1.95, 0, 1.075, 1.5, SHADOW), // open bed
    boxAt(1.62, 0.3, 0.04, 0, 0.93, 0.55, SHADOW), // bed front wall
    boxAt(0.3, 0.05, 0.03, 0, 0.95, 2.61, TRIM), // tailgate handle
    ...ends(1.9, 5.2, 0.78),
    ...wheels(1.9, [-1.7, 1.7], 0.38),
  ],
};
const TRAILER = 0xefe6d8;
const truck: Kind = {
  len: 12, wid: 2.5, vMin: 17, vMax: 22, lanes: [1, 2], tailY: 0.95, tail: [0.3, 0.14], lamp: [0.95, 0.75], // trucks keep right
  parts: (c) => {
    const ribs: THREE.BufferGeometry[] = [];
    for (let z = -2.6; z < 5.9; z += 1.06) ribs.push(boxAt(2.54, 2.8, 0.06, 0, 2.15, z, TRIM));
    for (const x of [-0.95, -0.35, 0.35, 0.95]) ribs.push(boxAt(0.05, 2.6, 0.05, x, 2.15, 6.0, TRIM)); // lock bars
    return [
      paint(tuck(prism([[-5.95, 0.5], [-6.0, 1.2], [-5.97, 2.4], [-5.75, 2.78], [-3.5, 2.78], [-3.45, 0.5]], 2.5), 1.6, 2.78, 0.05), c), // cab
      paint(prism([[-5.6, 2.76], [-4.7, 3.35], [-3.6, 3.38], [-3.55, 2.76]], 2.3), c), // roof deflector
      boxAt(2.2, 0.85, 0.04, 0, 1.95, -5.985, GLASS),
      boxAt(2.48, 0.6, 1.0, 0, 2.0, -5.15, GLASS), // side windows, through the cab
      boxAt(1.6, 0.55, 0.04, 0, 0.95, -6.01, TYRE), // grille
      boxAt(0.35, 0.16, 0.04, -0.95, 0.75, -6.01, LAMP),
      boxAt(0.35, 0.16, 0.04, 0.95, 0.75, -6.01, LAMP),
      boxAt(2.55, 0.3, 0.22, 0, 0.42, -5.95, TRIM), // bumper
      boxAt(0.12, 0.12, 0.08, -1.32, 2.1, -5.4, TYRE), // mirrors
      boxAt(0.12, 0.12, 0.08, 1.32, 2.1, -5.4, TYRE),
      boxAt(2.5, 2.9, 9.28, 0, 2.15, 1.34, TRAILER), // trailer box
      boxAt(2.54, 0.12, 9.3, 0, 0.72, 1.34, TRIM),
      boxAt(2.54, 0.1, 9.3, 0, 3.58, 1.34, TRIM),
      ...ribs,
      boxAt(0.03, 2.7, 0.03, 0, 2.15, 6.0, TYRE), // rear door split
      boxAt(2.3, 0.12, 0.12, 0, 0.45, 5.85, TRIM), // underride bar
      boxAt(2.2, 0.3, 11.6, 0, 0.6, 0, TYRE), // chassis
      paint(new THREE.CylinderGeometry(0.3, 0.3, 1.0, 8).rotateX(Math.PI / 2).translate(-1.0, 0.65, -2.6), RIM), // fuel tank
      boxAt(0.5, 0.45, 0.03, -1.0, 0.45, 5.62, TYRE), // mud flaps
      boxAt(0.5, 0.45, 0.03, 1.0, 0.45, 5.62, TYRE),
      ...wheels(2.5, [-4.7, 3.6, 4.6], 0.5),
    ];
  },
};
const CARS = [sedan, sedan, wagon, van, pickup]; // sedans most common
const TRUCK = truck;

/** Front and rear indicator on one side (-1 left, 1 right); shown only while blinking. */
const blinker = (kind: Kind, side: number) =>
  merge([-1, 1].map((end) => boxAt(0.14, 0.12, 0.14, side * (kind.wid / 2 - 0.05), kind.tailY, end * (kind.len / 2 - 0.02), 0xffffff)));

function build(kind: Kind, color: number) {
  const group = new THREE.Group();
  const blinkers = [-1, 1].map((side) => {
    const m = new THREE.Mesh(blinker(kind, side), BLINK);
    m.visible = false;
    group.add(m);
    return m;
  });
  group.add(new THREE.Mesh(merge([shadow(kind.wid, kind.len), ...kind.parts(color)]), BODY));
  const tl = new THREE.Mesh(tails(kind), TAIL_OFF);
  group.add(tl);

  // Night set, hidden by day. Flat strips on the road, -z forward: v = 1 sits at the lamp end.
  const night = new THREE.Group();
  night.visible = false;
  const f = -kind.len / 2;
  const r = kind.len / 2;
  const [lx, ly] = kind.lamp;
  night.add(new THREE.Mesh(merge([-1, 1].map((s) => boxAt(0.38, 0.15, 0.06, s * lx, ly, f - 0.03, 0xffffff))), HEAD));
  const strip = (w: number, len: number, x: number, z0: number, ahead: boolean) =>
    new THREE.PlaneGeometry(w, len).rotateX(ahead ? Math.PI / 2 : -Math.PI / 2).translate(x, 0.05, ahead ? z0 - len / 2 : z0 + len / 2);
  const beam = new THREE.Mesh(strip(kind.wid + 1.6, 16, 0, f, true), BEAM);
  const headWet = new THREE.Mesh(merge([-1, 1].map((s) => strip(0.45, 9, s * lx, f, true))), WHITE_WET);
  const tailWet = new THREE.Mesh(merge([-1, 1].map((s) => strip(0.4, 7, s * (kind.wid / 2 - 0.27), r, false))), RED_WET);
  night.add(beam, headWet, tailWet);
  group.add(night);

  // High beams, flashed at a player coming at it in its lane: bigger lamps and a long beam.
  const high = new THREE.Group();
  high.visible = false;
  high.add(new THREE.Mesh(merge([-1, 1].map((s) => boxAt(0.48, 0.22, 0.08, s * lx, ly, f - 0.05, 0xffffff))), HEAD));
  high.add(new THREE.Mesh(strip(kind.wid + 3, 34, 0, f, true), HIGH_BEAM));
  group.add(high);
  return { group, tail: tl, blinkers, night, beam, high };
}

const PALETTE = [0xe07a5f, 0xf2cc8f, 0x81b29a, 0x3d405b, 0xf4f1de, 0x6d9dc5, 0xb56576];
const TRUCK_EVERY = 5; // 1 in 5 vehicles is a truck

// ---- simulation ---------------------------------------------------------

interface Vehicle {
  kind: Kind;
  group: THREE.Group;
  tail: THREE.Mesh;
  night: THREE.Group;
  beam: THREE.Mesh;
  high: THREE.Group;
  /** oncoming only: seconds of headlight flashing left, and what it already did this encounter */
  flashT: number;
  warned: boolean;
  honked: boolean;
  active: boolean;
  lane: number;
  s: number;
  ps: number;
  speed: number;
  target: number;
  braking: boolean;
  /** lateral position, m; glides to laneX(lane) during a lane change */
  x: number;
  px: number;
  /** indicator: -1 left, 1 right, 0 off; changes lane when blinkT runs out */
  blink: number;
  blinkT: number;
  wantLane: number;
  /** seconds stuck below its cruise speed */
  patience: number;
  blinkers: THREE.Mesh[];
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

/**
 * Traffic waves along the road: calm rest, then a platoon building up (sawtooth with a rest,
 * the classic pacing curve). Multiplies the chosen density; averages about 1.
 */
const WAVE = 1500; // m
export function waveAt(s: number) {
  const p = (((s / WAVE) % 1) + 1) % 1;
  if (p < 0.2) return 0.4;
  if (p < 0.85) return 0.6 + ((p - 0.2) / 0.65) * 1.1;
  return 1.7;
}

const blinkOn = () => performance.now() % 700 < 380; // ~1.4 Hz, like a real indicator
const BLINK_TIME = 1.6; // s of signalling before moving over
const LANE_SPEED = 1.75; // m/s sideways: 2 s per lane
const PATIENCE = 3; // s stuck before looking for a way around

const ONCOMING_POOL = 24;
const FLASH_AT = 220; // m: the oncoming driver flashes the high beams...
const FLASH_TIME = 1.4; // s
const HONK_AT = 110; // m: ...and honks if we're still in the way
const ONCOMING_SHARE = 0.7; // oncoming vehicles per km, as a share of the chosen density

export function createTraffic(scene: THREE.Scene) {
  const make = (i: number, colorStep: number): Vehicle => {
    const kind = i % TRUCK_EVERY === TRUCK_EVERY - 1 ? TRUCK : CARS[(i - Math.floor(i / TRUCK_EVERY)) % CARS.length]; // count cars only, or the truck slot always eats the pickup
    const { group, tail, blinkers, night, beam, high } = build(kind, PALETTE[(i * colorStep) % PALETTE.length]); // trucks don't all share a color
    group.visible = false;
    scene.add(group);
    return {
      kind, group, tail, blinkers, night, beam, high, flashT: 0, warned: false, honked: false, active: false, lane: 0, s: 0, ps: 0, speed: 0, target: 0, braking: false,
      x: 0, px: 0, blink: 0, blinkT: 0, wantLane: 0, patience: 0, voice: 0.8 + Math.random() * 0.45,
    };
  };
  const pool = Array.from({ length: POOL }, (_, i) => make(i, 3));
  // Oncoming traffic: drives toward the player (s falls), keeps its lane and follows the car
  // ahead with the same IDM. The double yellow keeps the player out, so no lane changes or bumps.
  const oncoming = Array.from({ length: ONCOMING_POOL }, (_, i) => make(i, 5));
  let oncomingFilled = false;
  let honks: { dx: number; dist: number; truck: boolean }[] = [];

  function spawnOncoming(v: Vehicle, sMin: number, sMax: number) {
    for (let tries = 0; tries < 4; tries++) {
      const lane = v.kind === TRUCK ? ONCOMING - 1 : Math.floor(Math.random() * ONCOMING); // trucks keep to their right
      const s = rand(sMin, sMax);
      if (Math.abs(player.s - s) < 20) continue;
      const target = rand(v.kind.vMin, v.kind.vMax) + (ONCOMING - 1 - lane) * 2;
      let speed = target;
      let ok = true;
      for (const o of oncoming) {
        if (!o.active || o.lane !== lane) continue;
        const gap = Math.abs(o.s - s) - (o.kind.len + v.kind.len) / 2;
        if (gap < MIN_GAP) ok = false;
        else if (o.s < s) speed = Math.min(speed, o.speed + Math.sqrt(2 * IDM_B * (gap - IDM_S0))); // it's ahead of us
        else if ((o.speed - speed) ** 2 / (2 * IDM_B) > gap - IDM_S0) ok = false; // the one behind couldn't stop
      }
      if (!ok) continue;
      Object.assign(v, { active: true, lane, s, ps: s, x: oncomingX(lane), px: oncomingX(lane), target, speed, flashT: 0, warned: false, honked: false });
      v.group.visible = true;
      return;
    }
  }

  function updateOncoming(dt: number) {
    const wanted = Math.min(ONCOMING_POOL, Math.round((density * ONCOMING_SHARE * waveAt(player.s - 300) * (AHEAD + BEHIND)) / 1000));
    const active = oncoming.filter((v) => v.active);
    if (!oncomingFilled) {
      for (const v of oncoming.slice(0, wanted)) spawnOncoming(v, player.s - BEHIND, player.s + AHEAD);
      oncomingFilled = true;
    } else if (active.length < wanted) spawnOncoming(oncoming.find((v) => !v.active)!, player.s + HIDDEN_AHEAD, player.s + AHEAD); // they come from ahead
    for (let l = 0; l < ONCOMING; l++) {
      const list = active.filter((v) => v.lane === l).sort((a, b) => a.s - b.s); // leader = next lower s
      const pIn = Math.abs(player.x - oncomingX(l)) < (LANE_W + CAR_WID) / 2 - 0.4; // overtaking in this lane
      list.forEach((v, i) => {
        const lead = list[i - 1];
        let gap = lead ? v.s - lead.s - (lead.kind.len + v.kind.len) / 2 : Infinity;
        let dv = lead ? v.speed - lead.speed : 0;
        const threat = pIn && player.s < v.s;
        if (threat) {
          // The player coming at it: an obstacle closing at both speeds, so it brakes early and hard.
          const pg = v.s - player.s - (CAR_LEN + v.kind.len) / 2;
          if (pg < gap) {
            gap = pg;
            dv = v.speed + player.speed;
          }
          // Its driver protests: flashes the lights first, leans on the horn when it gets close.
          if (!v.warned && pg < FLASH_AT) {
            v.warned = true;
            v.flashT = FLASH_TIME;
          }
          if (!v.honked && pg < HONK_AT && v.speed + player.speed > 4) {
            v.honked = true;
            honks.push({ dx: v.x - player.x, dist: pg, truck: v.kind === TRUCK });
          }
        } else if (!pIn) v.warned = v.honked = false; // a new encounter can warn again
        v.flashT = Math.max(0, v.flashT - dt);
        const a = gap === Infinity ? idm(v.speed, v.target, 1e9, 0) : idm(v.speed, v.target, gap, dv);
        v.ps = v.s;
        v.px = v.x;
        v.speed = Math.max(0, v.speed + a * dt);
        v.s -= v.speed * dt;
        v.braking = a < -1;
      });
    }
    for (const v of active) if (v.s < player.s - BEHIND || v.s > player.s + AHEAD + 100) v.active = v.group.visible = false;
  }

  /** In lane l, or partly in it mid lane change. */
  const occupies = (o: Vehicle, l: number) => o.lane === l || Math.abs(o.x - laneX(l)) < LANE_W - 0.5;

  /** Which lanes the player's car overlaps, so traffic behind it slows down. */
  const playerInLane = (lane: number) => Math.abs(player.x - laneX(lane)) < (LANE_W + CAR_WID) / 2 - 0.4;

  /** vehicles per km, all lanes together */
  let density = 20;
  let isNight = false;
  let filled = false;

  /**
   * Speed a new vehicle can enter (lane, s) at without anyone crashing, or null if the spot is bad.
   * Slows down to fit behind a queue; refuses spots where the car behind couldn't brake in time.
   */
  function entrySpeed(lane: number, s: number, len: number, target: number): number | null {
    if (Math.abs(player.s - s) < 20) return null; // never pop in next to the player
    const others = pool
      .filter((o) => o.active && occupies(o, lane))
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
      v.x = v.px = laneX(lane);
      v.blink = 0;
      v.patience = 0;
      v.s = v.ps = s;
      v.target = target;
      v.speed = speed;
      return;
    }
  }

  function despawn(v: Vehicle) {
    v.active = v.group.visible = false;
  }

  /** Is there room for v in lane l right now? Checks traffic and the player, ahead and behind. */
  function roomIn(v: Vehicle, l: number) {
    const others = pool.filter((o) => o.active && o !== v && occupies(o, l)).map((o) => ({ s: o.s, len: o.kind.len, speed: o.speed }));
    if (playerInLane(l)) others.push({ s: player.s, len: CAR_LEN, speed: player.speed });
    for (const o of others) {
      const gap = Math.abs(o.s - v.s) - (o.len + v.kind.len) / 2;
      if (o.s >= v.s) {
        if (gap < 20) return false; // no cutting in close in front of anyone
      } else {
        const closing = Math.max(0, o.speed - v.speed);
        if (gap < IDM_S0 + 8 + (closing * closing) / (2 * IDM_B)) return false; // follower must not need to brake hard
      }
    }
    return true;
  }

  function laneChange(v: Vehicle, dt: number) {
    v.px = v.x;
    const home = laneX(v.lane);
    if (Math.abs(v.x - home) > 0.01) {
      v.x += Math.sign(home - v.x) * Math.min(LANE_SPEED * dt, Math.abs(home - v.x));
      if (Math.abs(v.x - home) <= 0.01) v.blink = 0; // arrived: indicator off
      return;
    }
    if (v.blink) {
      v.blinkT -= dt;
      if (v.blinkT > 0) return;
      if (roomIn(v, v.wantLane)) v.lane = v.wantLane; // go: IDM follows in the new lane from now on
      else v.blink = 0; // gap closed: give up for now
      v.patience = 0;
      return;
    }
    v.patience = v.speed < v.target - 3 ? v.patience + dt : Math.max(0, v.patience - dt);
    const ok = (l: number) => l >= 0 && l < LANES && v.kind.lanes.includes(l);
    let want = -1;
    if (v.patience > PATIENCE) want = ok(v.lane - 1) ? v.lane - 1 : ok(v.lane + 1) ? v.lane + 1 : -1; // pass on the left first
    else if (ok(v.lane + 1) && v.speed > v.target - 1 && Math.random() < dt * 0.04) want = v.lane + 1; // keep right when free
    if (want < 0 || !roomIn(v, want)) return;
    v.wantLane = want;
    v.blink = want < v.lane ? -1 : 1;
    v.blinkT = BLINK_TIME;
  }

  return {
    setDensity(perKm: number) {
      density = perKm;
    },

    /** Horns blown since the last call, for the sound. dx > 0: on the right. */
    takeHonks() {
      const out = honks;
      honks = [];
      return out;
    },

    /** Lights on for night maps. */
    setNight(on: boolean) {
      isNight = on;
      for (const v of [...pool, ...oncoming]) v.night.visible = on;
    },

    update(dt: number) {
      // Waves: the chosen density is an average; the road alternates calm stretches and platoons.
      const wanted = Math.min(POOL, Math.round((density * waveAt(player.s + 300) * (AHEAD + BEHIND)) / 1000));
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
      for (const v of active) {
        lanes[v.lane].push(v);
        // Mid lane change it still blocks the lane it's leaving: followers there must see it.
        const from = Math.round(v.x / LANE_W + (LANES - 1) / 2);
        if (from !== v.lane && from >= 0 && from < LANES) lanes[from].push(v);
      }
      for (let l = 0; l < LANES; l++) {
        const list = lanes[l].sort((a, b) => a.s - b.s);
        const pIn = playerInLane(l);
        for (let i = 0; i < list.length; i++) {
          const v = list[i];
          if (v.lane !== l) continue; // a ghost from a lane change: obstacle only, updated in its own lane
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

      for (const v of active) laneChange(v, dt);

      for (const v of active) if (v.s < player.s - BEHIND - 50 || v.s > player.s + AHEAD + 100) despawn(v);

      updateOncoming(dt);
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
        const dx = v.x - player.x;
        const dist = Math.hypot(v.s - player.s, dx);
        if (!best || dist < best.dist) best = { dist, dx, truck: v.kind === TRUCK, rel: Math.abs(v.speed - player.speed), voice: v.voice };
      }
      for (const v of oncoming) {
        if (!v.active) continue;
        const dx = v.x - player.x;
        const dist = Math.hypot(v.s - player.s, dx);
        if (!best || dist < best.dist) best = { dist, dx, truck: v.kind === TRUCK, rel: v.speed + player.speed, voice: v.voice }; // head-on: speeds add
      }
      return best;
    },

    collide(): number {
      let impact = 0;
      for (const v of pool) {
        if (!v.active) continue;
        const ds = v.s - player.s;
        const dx = v.x - player.x;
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
      for (const v of oncoming) {
        if (!v.active) continue;
        const ds = v.s - player.s;
        const dx = v.x - player.x;
        const overS = (v.kind.len + CAR_LEN) / 2 - Math.abs(ds);
        const overX = (v.kind.wid + CAR_WID) / 2 - Math.abs(dx);
        if (overS <= 0 || overX <= 0) continue;
        if (overS < overX) {
          // Head-on: both stop dead. Still no game over, just a hard lesson in speed.
          impact = Math.max(impact, player.speed + v.speed);
          player.s -= Math.sign(ds) * overS;
          player.speed = 0;
          v.speed = 0;
        } else {
          impact = Math.max(impact, Math.abs(player.lateralVel));
          player.x -= Math.sign(dx) * overX;
          player.lateralVel = -Math.sign(dx) * 2;
          player.speed *= 0.9;
        }
      }
      return impact;
    },

    /** Active vehicles as plain data, for checks in ?debug. */
    snapshot() {
      const data = (v: Vehicle, dir: number) => ({ s: v.s, x: v.x, lane: v.lane, len: v.kind.len, wid: v.kind.wid, blink: v.blink, speed: v.speed, dir });
      return [...pool.filter((v) => v.active).map((v) => data(v, 1)), ...oncoming.filter((v) => v.active).map((v) => data(v, -1))];
    },

    render(alpha: number) {
      for (const v of pool) {
        if (!v.active) continue;
        place(v.group, v.ps + (v.s - v.ps) * alpha, v.px + (v.x - v.px) * alpha);
        v.group.rotation.y -= (v.x - v.px) * 3; // nose turns into the lane change
        v.tail.material = v.braking ? TAIL_ON : isNight ? TAIL_NIGHT : TAIL_OFF;
        const on = blinkOn();
        v.blinkers[0].visible = on && v.blink === -1;
        v.blinkers[1].visible = on && v.blink === 1;
      }
      for (const v of oncoming) {
        if (!v.active) continue;
        place(v.group, v.ps + (v.s - v.ps) * alpha, v.x);
        v.group.rotation.y += Math.PI; // facing us
        v.tail.material = v.braking ? TAIL_ON : isNight ? TAIL_NIGHT : TAIL_OFF;
        v.high.visible = v.flashT > 0 && v.flashT % 0.35 > 0.15; // two or three quick flashes
      }
    },
  };
}
