import type { Controls } from './input';
import { ROAD_HALF, SHOULDER, laneX } from './road';
import { curveAt } from './track';

export const CAR_LEN = 4.3;
export const CAR_WID = 1.8;

const TOP = 50; // m/s where the engine stops pushing (180 km/h); drag caps the real top near 145 km/h
const ENGINE = 7; // m/s² from standstill
const BRAKE = 11; // m/s² at full brake
const DRAG = 0.0008; // air drag per (m/s)²
const COAST = 0.4; // m/s² rolling resistance off throttle
const SHOULDER_DRAG = 3; // m/s² on the gravel
const STEER_GAIN = 0.3; // lateral m/s per m/s of speed...
const STEER_MAX = 7; // ...capped, so steering stays calm at high speed
const STEER_SMOOTH = 6; // 1/s, how fast lateral speed follows the keys
// Curves push the car to the outside: drift = curvature × v² × this. At 130 km/h in the forest's
// tightest bend that's ~2 m/s, so holding the lane takes about a third of the key: an analog job.
const CURVE_PULL = 0.5; // s

// Fake 5-speed gearbox, only for the engine sound: rpm climbs through each band, drops on upshift.
const GEAR_TOP = [12, 21, 29, 36, TOP]; // m/s where each gear tops out
const IDLE_RPM = 850;
const SHIFT_RPM = 1900; // where a fresh gear starts
const RED_RPM = 5600;

/** Readable state: camera, HUD and audio only read it. */
export const player = {
  s: 0,
  x: laneX(2),
  /** previous step, for render interpolation */
  ps: 0,
  px: laneX(2),
  speed: 0, // m/s along the road
  lateralVel: 0, // m/s, + = right
  throttle: 0,
  brake: 0,
  steer: 0,
  gear: 1,
  rpm: IDLE_RPM,
};

export function updatePlayer(c: Controls, dt: number) {
  const p = player;
  p.ps = p.s;
  p.px = p.x;
  p.throttle = c.throttle;
  p.brake = c.brake;
  p.steer = c.steer;

  const v = p.speed;
  let a = c.throttle * ENGINE * (1 - v / TOP) - c.brake * BRAKE - DRAG * v * v;
  if (c.throttle < 0.05) a -= COAST;
  if (Math.abs(p.x) > ROAD_HALF) a -= SHOULDER_DRAG * Math.min(1, v / 5);
  p.speed = Math.max(0, v + a * dt);

  // Key depth sets lateral speed: half press = gentle drift, full press = lane change.
  const target = c.steer * Math.min(v * STEER_GAIN, STEER_MAX) - curveAt(p.s) * v * v * CURVE_PULL;
  p.lateralVel += (target - p.lateralVel) * Math.min(1, STEER_SMOOTH * dt);
  p.x += p.lateralVel * dt;

  const edge = ROAD_HALF + SHOULDER - CAR_WID / 2;
  if (Math.abs(p.x) > edge) {
    p.x = Math.sign(p.x) * edge;
    p.lateralVel = 0;
  }

  p.s += p.speed * dt;

  let g = 0;
  while (g < GEAR_TOP.length - 1 && p.speed > GEAR_TOP[g]) g++;
  const lo = g === 0 ? 0 : GEAR_TOP[g - 1];
  const frac = Math.min(1, (p.speed - lo) / (GEAR_TOP[g] - lo));
  const base = g === 0 ? IDLE_RPM : SHIFT_RPM;
  const rpmTarget = base + frac * (RED_RPM - base) + (g === 0 ? c.throttle * 600 : 0);
  p.rpm += (rpmTarget - p.rpm) * Math.min(1, 10 * dt);
  p.gear = g + 1;
}

/** Engine rpm for a parked car being revved (menu: W depth before setting off). */
export const revRpm = (throttle: number) => IDLE_RPM + throttle * 2600;
