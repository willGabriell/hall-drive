import type { Controls } from './input';
import { ROAD_HALF, SHOULDER, laneX } from './road';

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

/** Readable state: camera, HUD and (later) audio only read it. */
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
  const target = c.steer * Math.min(v * STEER_GAIN, STEER_MAX);
  p.lateralVel += (target - p.lateralVel) * Math.min(1, STEER_SMOOTH * dt);
  p.x += p.lateralVel * dt;

  const edge = ROAD_HALF + SHOULDER - CAR_WID / 2;
  if (Math.abs(p.x) > edge) {
    p.x = Math.sign(p.x) * edge;
    p.lateralVel = 0;
  }

  p.s += p.speed * dt;
}
