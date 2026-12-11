import * as THREE from 'three';
import { place } from './road';
import { curveAt } from './track';

const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
};

const EYE_X = -0.35; // driver seat on the left
const EYE_Y = 1.2;
const FOV = 70;
const FOV_BOOST = 14; // extra degrees at speed: sells the velocity

/** Low poly cockpit around the camera. Car-local axes: -z is forward. */
export function createCockpit(scene: THREE.Scene, camera: THREE.PerspectiveCamera, bodyColor: number) {
  const flat = { flatShading: true };
  const body = new THREE.MeshLambertMaterial({ color: bodyColor, ...flat });
  const dark = new THREE.MeshLambertMaterial({ color: 0x4a4350, ...flat });
  const liner = new THREE.MeshBasicMaterial({ color: 0xb9aa9b }); // faces down, unlit looks better
  const trim = new THREE.MeshLambertMaterial({ color: 0x55505a, ...flat });

  const car = new THREE.Group();
  scene.add(car);
  car.add(camera);
  camera.position.set(EYE_X, EYE_Y, 0.2);
  camera.rotation.order = 'YXZ';

  const hood = box(1.75, 0.08, 1.8, body, 0, 0.74, -2.0);
  hood.rotation.x = 0.06;
  const pillarL = box(0.07, 0.8, 0.07, dark, -0.86, 1.22, -0.95);
  const pillarR = box(0.07, 0.8, 0.07, dark, 0.86, 1.22, -0.95);
  pillarL.rotation.x = pillarR.rotation.x = -0.6;
  car.add(
    hood,
    box(1.75, 0.2, 0.55, dark, 0, 0.74, -0.85), // dashboard
    box(1.75, 0.06, 1.3, liner, 0, 1.62, 0.05), // roof
    pillarL,
    pillarR,
  );

  // Steering wheel turns with key depth: half press = half turn.
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 4, 10), trim);
  wheel.add(box(0.32, 0.035, 0.02, trim, 0, 0, 0)); // spoke, makes the rotation readable
  wheel.position.set(EYE_X, 0.86, -0.5);
  wheel.rotation.x = -0.35;
  wheel.rotation.order = 'XZY';
  car.add(wheel);

  let yaw = 0; // glance into the bend
  let roll = 0; // body roll / lean with the wheel
  let t = 0; // shake clock

  return {
    setColor(hex: number) {
      body.color.setHex(hex);
    },
    /**
     * shake: 0..1 trauma from collisions. look: 0 = road ahead, 1 = glancing down at the center
     * console. calm: reduce motion (no lean, glance or shake).
     */
    update(
      s: number,
      x: number,
      speed: number,
      lateralVel: number,
      steer: number,
      shake: number,
      look: number,
      calm: boolean,
      dt: number,
    ) {
      const m = calm ? 0 : 1;
      const k = Math.min(1, speed / 25);
      const ease = 1 - Math.exp(-3 * dt); // same feel at 30 and 144 fps
      // Eyes go to where the road is going; body leans out of the bend and with the wheel.
      yaw += (-curveAt(s + 35) * 22 * k * m - yaw) * ease;
      roll += ((curveAt(s) * speed * speed * 0.006 + steer * 0.015 * k) * m - roll) * ease;
      t += dt;
      const trauma = shake * shake * m; // squared: light bumps barely move, big ones punch
      const drive = 1 - look;
      camera.rotation.set(
        -0.17 * look + trauma * 0.015 * Math.sin(t * 41),
        -0.26 * look + yaw * drive,
        roll * drive + trauma * 0.03 * Math.sin(t * 29 + 2),
      );
      place(car, s, x);
      car.rotation.y -= Math.atan2(lateralVel, Math.max(speed, 1)); // on top of the road's heading: look where we're drifting
      wheel.rotation.z = -steer * 1.6;

      // Road texture under the tyres: tiny bumps scaled by speed (k).
      // Summed sines, not per-frame random: a shake, not static.
      camera.position.x = EYE_X + trauma * 0.05 * Math.sin(t * 37);
      camera.position.y = EYE_Y + (Math.sin(s * 0.9) * 0.006 + Math.sin(s * 2.3) * 0.003) * k + trauma * 0.05 * Math.sin(t * 53 + 1);

      const fov = FOV + FOV_BOOST * Math.min(1, speed / 40);
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    },
  };
}
