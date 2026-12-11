import * as THREE from 'three';
import { boxAt, merge, paint, vertexColored } from './mesh';
import { ENGAGE_AT, SHIFT_BACK, SHIFT_MOVE, SHIFT_REACH } from './player';

// Driver's arms in car space (-z forward). Each arm is shoulder → elbow → wrist, solved with
// two-bone IK every frame, so a hand can travel from the wheel rim to the gear knob and back
// without the arm stretching. Shoulders sit below and behind the camera: only forearms show.

const SKIN = 0xe2b08f;
const SLEEVE = 0xe3a93f;
const CUFF = 0xc98a2c;

const UPPER = 0.34; // shoulder to elbow, m
const FORE = 0.33; // elbow to wrist
const SHOULDER_Y = 0.9;
const SHOULDER_Z = 0.18;

/** Cylinder running from z = 0 to z = len, so a segment hangs from its joint. */
const limb = (r0: number, r1: number, len: number, hex: number, z0 = 0) =>
  paint(new THREE.CylinderGeometry(r1, r0, len, 7).rotateX(Math.PI / 2).translate(0, 0, z0 + len / 2), hex);

/**
 * Fist closed on a bar that runs along local x through the origin: knuckles in front (-z),
 * wrist below and behind. side: -1 left hand, 1 right (thumb on the inside).
 */
function hand(side: number) {
  return merge([
    boxAt(0.085, 0.09, 0.065, 0, -0.012, 0.022, SKIN), // palm and back of the hand
    boxAt(0.08, 0.075, 0.03, 0, 0.004, -0.032, SKIN), // fingers wrapped round the bar
    boxAt(0.026, 0.055, 0.026, -side * 0.038, 0.03, 0.04, SKIN, side * 0.5), // thumb on top
  ]);
}
/** Wrist joint in the hand's frame. */
const WRIST = new THREE.Vector3(0, -0.06, 0.06);

const ease = (t: number) => t * t * (3 - 2 * t);

// H pattern, as printed on the knob: 1 3 5 forward, 2 4 (R) back; columns left to right.
const GATE_FWD = 0.26; // rad of lever tilt into a forward or back slot
const GATE_SIDE = 0.24; // rad per column across the gate
const slot = (gear: number) => ({ col: Math.floor((gear - 1) / 2) - 1, row: gear % 2 ? 1 : -1 });

/**
 * Lever position along the gate path from gear a to b, p = 0..1: straight back to neutral,
 * across to b's column, then into b's slot. Same column (1↔2, 3↔4) goes straight through.
 * Writes column (-1 left .. 1 right) and row (1 forward, -1 back) into out.
 */
function gatePath(a: number, b: number, p: number, out: { col: number; row: number }) {
  const A = slot(a);
  const B = slot(b);
  const legs = [Math.abs(A.row), Math.abs(B.col - A.col), Math.abs(B.row)];
  let d = p * (legs[0] + legs[1] + legs[2]);
  if (d <= legs[0]) return Object.assign(out, { col: A.col, row: A.row * (1 - d / legs[0]) });
  d -= legs[0];
  if (d <= legs[1]) return Object.assign(out, { col: A.col + (B.col - A.col) * (legs[1] ? d / legs[1] : 1), row: 0 });
  d -= legs[1];
  return Object.assign(out, { col: B.col, row: B.row * Math.min(1, d / legs[2]) });
}
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Elbow for a shoulder S reaching wrist T, bending toward pole. Writes into out. */
function elbow(S: THREE.Vector3, T: THREE.Vector3, pole: THREE.Vector3, out: THREE.Vector3) {
  const d = T.clone().sub(S);
  const len = Math.min(UPPER + FORE - 1e-3, Math.max(Math.abs(UPPER - FORE) + 1e-3, d.length()));
  const dir = d.normalize();
  const cos = (UPPER * UPPER + len * len - FORE * FORE) / (2 * UPPER * len);
  const perp = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  return out.copy(S).addScaledVector(dir, UPPER * cos).addScaledVector(perp, UPPER * Math.sqrt(Math.max(0, 1 - cos * cos)));
}

const m4 = new THREE.Matrix4();
/** Points a segment's +z from a to b, twisted so its up follows `up`. */
function aim(o: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, up: THREE.Vector3) {
  o.position.copy(a);
  o.quaternion.setFromRotationMatrix(m4.lookAt(b, a, up));
}

export interface ArmsInput {
  /** wheel's own rotation.z; hands follow part of it, sliding on the rim like real hands */
  wheelZ: number;
  /** seconds into a shift, -1 when idle */
  shiftT: number;
  shiftDir: number;
  refused: boolean;
  /** current gear, 1..5: the lever rests in its slot */
  gear: number;
  calm: boolean;
}

/**
 * wheelPos / wheelTilt: steering wheel center and its rotation.x.
 * lever: pivot at the boot; the arms tilt it (rotation.x) as the hand moves it.
 * knob: knob center in the lever's frame.
 */
export function createArms(car: THREE.Object3D, wheelPos: THREE.Vector3, wheelTilt: number, lever: THREE.Object3D, knob: THREE.Vector3) {
  const mat = vertexColored();
  const arms = [-1, 1].map((side) => {
    const upper = new THREE.Mesh(limb(0.052, 0.045, UPPER, SLEEVE), mat);
    const fore = new THREE.Mesh(merge([limb(0.042, 0.033, FORE - 0.05, SLEEVE), limb(0.04, 0.04, 0.05, CUFF, FORE - 0.05)]), mat);
    const fist = new THREE.Mesh(hand(side), mat);
    car.add(upper, fore, fist);
    return {
      side,
      upper,
      fore,
      fist,
      shoulder: new THREE.Vector3(-0.35 + side * 0.25, SHOULDER_Y, SHOULDER_Z),
      pole: new THREE.Vector3(side, -1, 0.4).normalize(), // elbows out and down
    };
  });

  // Hand frames: on the rim (follows the wheel) and on the knob (follows the lever).
  const grip = new THREE.Object3D();
  grip.position.copy(wheelPos);
  grip.rotation.order = 'XZY';
  const onKnob = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.25, 0.35, 0));
  const tmp = { pos: new THREE.Vector3(), q: new THREE.Quaternion(), wrist: new THREE.Vector3(), elbow: new THREE.Vector3(), end: new THREE.Vector3() };
  const knobPos = new THREE.Vector3();
  const lift = new THREE.Vector3(0, 1, 0.3).normalize();
  const at = { col: 0, row: 0 };

  return {
    update(i: ArmsInput) {
      // Right hand: 0 on the wheel, 1 on the knob. The lever rests in the current gear's slot.
      let w = 0;
      const t = i.shiftT;
      gatePath(i.gear, i.gear, 0, at);
      if (t >= 0 && !(i.refused && i.calm)) {
        if (t < SHIFT_REACH) w = ease(t / SHIFT_REACH);
        else if (t < SHIFT_REACH + SHIFT_MOVE) w = 1;
        else w = 1 - ease(clamp01((t - SHIFT_REACH - SHIFT_MOVE) / SHIFT_BACK));
        const move = clamp01((t - SHIFT_REACH) / SHIFT_MOVE);
        if (i.refused) {
          // Refused downshift: out of gear toward neutral, then it springs back into its slot.
          gatePath(i.gear, i.gear - 1, 0.4 * Math.sin(Math.PI * move), at);
        } else {
          const from = t >= ENGAGE_AT ? i.gear - i.shiftDir : i.gear; // the player flips gear at ENGAGE_AT
          gatePath(from, from + i.shiftDir, ease(move), at);
        }
      }
      lever.rotation.set(-at.row * GATE_FWD, 0, -at.col * GATE_SIDE);
      lever.updateMatrix();
      knobPos.copy(knob).applyMatrix4(lever.matrix);

      grip.rotation.set(wheelTilt, 0, i.wheelZ * 0.45);
      grip.updateMatrix();

      for (const a of arms) {
        // Target hand pose on the rim: ten-to-two.
        tmp.pos.set(a.side * 0.165, 0.07, 0).applyMatrix4(grip.matrix);
        tmp.q.copy(grip.quaternion);
        if (a.side > 0 && w > 0) {
          tmp.pos.lerp(knobPos, w).addScaledVector(lift, 0.07 * Math.sin(Math.PI * w)); // arc over the console
          tmp.q.slerp(onKnob, w);
        }
        // IK to the wrist; if it can't quite reach, the hand rides the forearm's end.
        tmp.wrist.copy(WRIST).applyQuaternion(tmp.q).add(tmp.pos);
        elbow(a.shoulder, tmp.wrist, a.pole, tmp.elbow);
        tmp.end.copy(tmp.wrist).sub(tmp.elbow).setLength(FORE).add(tmp.elbow);
        aim(a.upper, a.shoulder, tmp.elbow, a.pole);
        aim(a.fore, tmp.elbow, tmp.end, a.pole);
        a.fist.quaternion.copy(tmp.q);
        a.fist.position.copy(tmp.end).sub(tmp.wrist).add(tmp.pos);
      }
    },
  };
}
