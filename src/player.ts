import type { Controls } from './input';
import { ROAD_HALF, ROAD_LEFT, SHOULDER, laneX, onShoulder } from './road';
import { curveAt, gripNow } from './track';
import { CARS, type CarModel } from './cars';

export const CAR_LEN = 4.3;
export const CAR_WID = 1.8;

const DRAG = 0.0008; // air drag per (m/s)²; meets 5th near 160 km/h
const COAST = 0.4; // m/s² rolling resistance off throttle
const SHOULDER_DRAG = 3; // m/s² on the gravel
const STEER_GAIN = 0.3; // lateral m/s per m/s of speed...
const STEER_MAX = 7; // ...capped, so steering stays calm at high speed
const STEER_SMOOTH = 6; // 1/s, how fast lateral speed follows the keys
// Curves push the car to the outside: drift = curvature × v² × this. At 130 km/h in the forest's
// tightest bend that's ~2 m/s, so holding the lane takes about a third of the key: an analog job.
const CURVE_PULL = 0.5; // s

// 5-speed gearbox. Each gear tops out at gearTop (m/s at the rev limiter); lower gears push
// harder over a shorter range. The engine never stalls: too high a gear just pulls weakly.
// Engine, brakes and gearing come from the car model (cars.ts).
let car: CarModel = CARS[0];
let RATIO: number[] = [];
export function setCar(model: CarModel) {
  car = model;
  RATIO = model.gearTop.map((v) => (model.gearTop[0] / v) ** 1.2); // push per gear, 1st = 1
}
setCar(car);
const UP_AT = 0.93; // automatic: upshift near the limiter...
const DOWN_RPM = 1900; // ...and downshift when revs fall below this

/** Torque over rpm / redline: soft at the bottom, peak in the middle, tails off at the top. */
const TORQUE: [number, number][] = [[0, 0.55], [0.3, 0.8], [0.6, 1], [1, 0.82]];
function torque(r: number) {
  for (let i = 1; i < TORQUE.length; i++) {
    const [r1, t1] = TORQUE[i];
    if (r <= r1) {
      const [r0, t0] = TORQUE[i - 1];
      return t0 + ((t1 - t0) * (Math.max(r, r0) - r0)) / (r1 - r0);
    }
  }
  return TORQUE[TORQUE.length - 1][1];
}

/**
 * A shift is the driver's right hand at work: reach for the lever, move it, come back.
 * Torque is cut while the hand reaches and moves the lever, and the new gear engages as the
 * lever drops into its slot. The arms read these to animate.
 */
export const SHIFT_REACH = 0.14; // s
export const SHIFT_MOVE = 0.2; // out of the gate, across, into the next slot (H pattern)
export const SHIFT_BACK = 0.16;
const SHIFT_TOTAL = SHIFT_REACH + SHIFT_MOVE + SHIFT_BACK;
/** The new gear engages as the lever drops into its slot, near the end of the move. */
export const ENGAGE_AT = SHIFT_REACH + SHIFT_MOVE * 0.8;

/** Engine rpm the wheels would turn in gear g (0-based) at speed v. */
const wheelRpm = (v: number, g: number) => (v / car.gearTop[g]) * car.red;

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
  gear: 1, // 1..5
  rpm: CARS[0].idle,
  /** seconds into the current shift, -1 when the hand is on the wheel */
  shiftT: -1,
  /** +1 up, -1 down */
  shiftDir: 0,
  /** a refused downshift: the lever is nudged and springs back, nothing engages */
  shiftRefused: false,
  /** bumped each time a gear engages, so sound can click once per shift */
  shifts: 0,
};

/** Shift request from the keys (manual) or the gearbox logic (automatic). */
export function requestShift(dir: 1 | -1) {
  const p = player;
  if (p.shiftT >= 0) return;
  const to = p.gear - 1 + dir;
  if (to < 0 || to >= car.gearTop.length) return;
  p.shiftDir = dir;
  // Cozy: a downshift that would over-rev is refused instead of hurting the engine.
  p.shiftRefused = dir < 0 && wheelRpm(p.speed, to) > car.red;
  p.shiftT = 0;
}

export function updatePlayer(c: Controls, dt: number, auto = true) {
  const p = player;
  p.ps = p.s;
  p.px = p.x;
  p.throttle = c.throttle;
  p.brake = c.brake;
  p.steer = c.steer;

  // Shift timeline: torque off while the hand is busy, the new gear engages mid-move.
  let drive = 1;
  if (p.shiftT >= 0) {
    const before = p.shiftT;
    p.shiftT += dt;
    if (!p.shiftRefused) {
      if (p.shiftT < SHIFT_REACH + SHIFT_MOVE) drive = 0;
      if (before < ENGAGE_AT && p.shiftT >= ENGAGE_AT) {
        p.gear += p.shiftDir;
        p.shifts++;
      }
    }
    if (p.shiftT >= SHIFT_TOTAL) p.shiftT = -1;
  }

  const v = p.speed;
  const g = p.gear - 1;
  const wheel = wheelRpm(v, g);
  const limiter = wheel >= car.red; // cut at the limiter: speed holds, revs bounce
  let a = limiter ? 0 : c.throttle * drive * car.engine * RATIO[g] * torque(p.rpm / car.red);
  a -= c.brake * car.brake + DRAG * v * v;
  if (c.throttle < 0.05) a -= COAST;
  if (onShoulder(p.x)) a -= SHOULDER_DRAG * Math.min(1, v / 5);
  p.speed = Math.max(0, v + a * dt);

  // Key depth sets lateral speed: half press = gentle drift, full press = lane change.
  const grip = gripNow();
  const target = c.steer * Math.min(v * STEER_GAIN, STEER_MAX) - (curveAt(p.s) * v * v * CURVE_PULL) / grip;
  p.lateralVel += (target - p.lateralVel) * Math.min(1, STEER_SMOOTH * grip * dt);
  p.x += p.lateralVel * dt;

  // The outer edge of either shoulder: overtaking across the yellow line is allowed.
  const right = ROAD_HALF + SHOULDER - CAR_WID / 2;
  const left = -ROAD_LEFT - SHOULDER + CAR_WID / 2;
  if (p.x > right || p.x < left) {
    p.x = p.x > right ? right : left;
    p.lateralVel = 0;
  }

  p.s += p.speed * dt;

  // Revs follow the wheels; in 1st the clutch slips up to the model's launch rpm when pulling away.
  const floor = g === 0 ? car.idle + c.throttle * (car.launch - car.idle) : car.idle;
  const next = drive === 0 && p.shiftT < ENGAGE_AT ? g + p.shiftDir : g; // mid-shift: revs fall toward the next gear
  const rpmTarget = Math.min(car.red, Math.max(floor, wheelRpm(v, next)));
  p.rpm += (rpmTarget - p.rpm) * Math.min(1, 12 * dt);
  if (limiter && c.throttle > 0.3) p.rpm = car.red - Math.random() * 250; // limiter stutter

  if (auto && p.shiftT < 0) {
    if (p.gear < car.gearTop.length && wheel > UP_AT * car.red && c.throttle > 0.05) requestShift(1);
    else if (p.gear > 1 && wheel < DOWN_RPM * (car.red / 5600) && wheelRpm(v, g - 1) < 0.8 * car.red) requestShift(-1);
  }
}

/** Engine rpm for a parked car being revved (menu: W depth before setting off). */
export const revRpm = (throttle: number) => car.idle + throttle * (car.red * 0.46);
