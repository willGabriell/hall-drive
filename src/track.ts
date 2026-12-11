import * as THREE from 'three';

// The road's shape. Gameplay stays in road-space (s, x); only this file knows where s lies in
// the world. Curvature comes in segments (straight, then a curve eased in and out), integrated
// into a 1 m table as the player drives on. Height is a sum of slow sines, so hills need no table.

export interface TrackParams {
  /** sharpest curve, 1/m (1/350 = radius 350 m) */
  maxCurve: number;
  /** straight length range, m */
  straight: [number, number];
  /** curve length range, m */
  curve: [number, number];
  /** hill height, m (0 = flat) */
  hills: number;
  /** how much the ground rises away from the road, m (a gentle valley) */
  rise: number;
  /** surface grip, 1 = dry asphalt; lower answers the keys late and slides wider in curves */
  grip?: number;
}

const DS = 1; // m per table sample
const EASE = 90; // m to ease into a new curvature: no kinks in the wheel
const START_STRAIGHT = 400; // m of straight road ahead of the start, where the menu parks the car

let P: TrackParams;
let base = 0; // s of sample 0
let px: number[] = [];
let pz: number[] = [];
let ph: number[] = []; // heading, rad, + = turned right
// generator state
let k = 0; // current curvature at the table's end
let kFrom = 0;
let kTo = 0;
let segStart = 0;
let segEnd = 0;
let curving = false;

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Starts a fresh road at s (map switch). Behind s it's straight, so traffic behind fits too. */
export function resetTrack(params: TrackParams, s: number) {
  P = params;
  base = Math.floor(s) - 1000;
  px = [0];
  pz = [-base];
  ph = [0];
  k = kFrom = kTo = 0;
  curving = false;
  segStart = base;
  segEnd = s + START_STRAIGHT;
}

function nextSegment() {
  segStart = segEnd;
  kFrom = kTo;
  curving = !curving;
  if (curving) {
    // Lean back toward the start heading: the sunset stays mostly ahead, and the road wanders.
    const heading = ph[ph.length - 1];
    const sign = Math.abs(heading) > 0.25 && Math.random() < 0.8 ? -Math.sign(heading) : Math.random() < 0.5 ? -1 : 1;
    kTo = sign * P.maxCurve * rand(0.35, 1);
    segEnd = segStart + rand(P.curve[0], P.curve[1]);
  } else {
    kTo = 0;
    segEnd = segStart + rand(P.straight[0], P.straight[1]);
  }
}

function extend(s: number) {
  while (base + (px.length - 1) * DS < s) {
    const i = px.length - 1;
    const si = base + i * DS;
    if (si >= segEnd) nextSegment();
    k = kFrom + (kTo - kFrom) * smooth((si - segStart) / EASE);
    const h = ph[i] + k * DS;
    const mid = (ph[i] + h) / 2;
    px.push(px[i] + Math.sin(mid) * DS);
    pz.push(pz[i] - Math.cos(mid) * DS);
    ph.push(h);
  }
  // ponytail: drop samples far behind so a long drive doesn't grow the table forever.
  if (px.length > 40000) {
    const drop = 20000;
    px = px.slice(drop);
    pz = pz.slice(drop);
    ph = ph.slice(drop);
    base += drop * DS;
  }
}

/** Road height at s. */
/**
 * Floating origin: shifts the whole table so s sits at world (0, 0) and returns the shift.
 * GPU floats are 32-bit; far from the origin, vertices snap to a coarse grid and shimmer.
 */
export function rebase(s: number) {
  const { x: dx, z: dz } = frameAt(s);
  for (let i = 0; i < px.length; i++) {
    px[i] -= dx;
    pz[i] -= dz;
  }
  return { dx, dz };
}

export function heightAt(s: number) {
  if (!P.hills) return 0;
  return P.hills * (0.6 * Math.sin(s / 110) + 0.4 * Math.sin(s / 260 + 1.3));
}

/** Rise/fall per meter at s (for pitch). */
export function gradeAt(s: number) {
  if (!P.hills) return 0;
  return P.hills * ((0.6 / 110) * Math.cos(s / 110) + (0.4 / 260) * Math.cos(s / 260 + 1.3));
}

export const gripNow = () => P.grip ?? 1;

/** Ground lift beside the road: 0 at the shoulder, rising gently to `rise` far out. */
export function liftAt(dist: number) {
  return P.rise * smooth((dist - 4) / 120);
}

const f = { x: 0, z: 0, heading: 0 };
/** Centerline point and heading at s (interpolated). */
export function frameAt(s: number) {
  extend(s + 2);
  const t = Math.max(0, (s - base) / DS);
  const i = Math.min(Math.floor(t), px.length - 2);
  const u = t - i;
  f.x = px[i] + (px[i + 1] - px[i]) * u;
  f.z = pz[i] + (pz[i + 1] - pz[i]) * u;
  f.heading = ph[i] + (ph[i + 1] - ph[i]) * u;
  return f;
}

/** Curvature at s, 1/m, + = bends right. */
export function curveAt(s: number) {
  const a = frameAt(s - 1).heading; // frameAt reuses one object: read before the next call
  return (frameAt(s + 1).heading - a) / 2;
}

/** Road-space to world. y is height above the road surface. */
export function toWorld(s: number, x: number, y: number, out: THREE.Vector3) {
  const { x: cx, z: cz, heading } = frameAt(s);
  // right normal of heading h: (cos h, sin h) in (x, z)
  return out.set(cx + Math.cos(heading) * x, heightAt(s) + y, cz + Math.sin(heading) * x);
}

/** Puts an object at a road-space point, facing along the road and pitched with the hill. */
export function place(obj: THREE.Object3D, s: number, x: number, y = 0) {
  toWorld(s, x, y, obj.position);
  obj.rotation.order = 'YXZ';
  obj.rotation.set(Math.atan(gradeAt(s)), -frameAt(s).heading, 0);
}
