import * as THREE from 'three';
import { place } from './road';
import { curveAt } from './track';
import { MIRROR_RANGE } from './traffic';
import { beam, mergeAll, prism } from './mesh';
import { createArms } from './arms';
import { CARS, type CarModel } from './cars';

const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
  new THREE.BoxGeometry(w, h, d).rotateZ(rz).rotateX(rx).rotateY(ry).translate(x, y, z);
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const EYE_X = -0.35; // driver seat on the left

const FOV = 70;
const FOV_BOOST = 14; // extra degrees at speed: sells the velocity

/**
 * Hood: a cross-section (fender crowns, a crease, a low center bulge) run forward, dropping and
 * narrowing toward the nose so it reads as a curved panel, not a plank.
 */
function hood(len: number, drop: number, pts?: [number, number][]) {
  const half: [number, number][] = [[0.88, 0], [0.88, 0.07], [0.8, 0.12], [0.63, 0.1], [0.56, 0.06], [0.2, 0.08], [0, 0.095]];
  pts ??= [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y] as [number, number])];
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: len, bevelEnabled: false, steps: 6 });
  g.translate(0, 0.72, -1.0 - len);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (-1.0 - p.getZ(i)) / len; // 0 at the windshield, 1 at the nose
    p.setY(i, p.getY(i) - 0.05 * t - drop * t * t);
    p.setX(i, p.getX(i) * (1 - 0.06 * t));
  }
  return g;
}

/** Twin stripes riding just above the hood's center bulge, bent the same way. */
function stripes(len: number, drop: number) {
  const y = (x: number) => 0.095 - 0.075 * Math.abs(x) + 0.004; // the hood's top near the center
  const band = (x0: number, x1: number): [number, number][] => [[x0, y(x0)], [x1, y(x1)], [x1, y(x1) - 0.006], [x0, y(x0) - 0.006]];
  return mergeAll([hood(len, drop, band(0.07, 0.17)), hood(len, drop, band(-0.17, -0.07))]);
}

/** The H pattern as printed on the knob: 1 3 5 over 2 4 R, joined by the gate. */
function shiftPattern() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.strokeStyle = g.fillStyle = '#2a262e';
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.font = '800 26px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const xs = [34, 64, 94];
  g.beginPath();
  for (const x of xs) {
    g.moveTo(x, 36);
    g.lineTo(x, 92);
  }
  g.moveTo(xs[0], 64);
  g.lineTo(xs[2], 64);
  g.stroke();
  ['1', '3', '5'].forEach((t, i) => g.fillText(t, xs[i], 20));
  ['2', '4', 'R'].forEach((t, i) => g.fillText(t, xs[i], 110));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Low poly cockpit around the camera. Car-local axes: -z is forward. */
export function createCockpit(scene: THREE.Scene, camera: THREE.PerspectiveCamera, bodyColor: number) {
  let model: CarModel = CARS[0];
  let eyeY = model.eyeY;
  const flat = { flatShading: true };
  const body = new THREE.MeshLambertMaterial({ color: bodyColor, ...flat });
  const dark = new THREE.MeshLambertMaterial({ color: 0x4a4350, ...flat }); // dash, pillars
  const deep = new THREE.MeshLambertMaterial({ color: 0x38333e, ...flat }); // door cards, recesses
  const liner = new THREE.MeshBasicMaterial({ color: 0xb9aa9b }); // faces down, unlit looks better
  const trim = new THREE.MeshLambertMaterial({ color: 0x5e5864, ...flat });
  const rubber = new THREE.MeshLambertMaterial({ color: 0x2a262e, ...flat });

  const car = new THREE.Group();
  scene.add(car);
  car.add(camera);
  camera.position.set(EYE_X, eyeY, 0.2);
  camera.rotation.order = 'YXZ';
  const add = (parts: THREE.BufferGeometry[], mat: THREE.Material) => car.add(new THREE.Mesh(mergeAll(parts), mat));

  // Windshield frame: pillars, header and roof rails meet, so the glass reads as one closed frame.
  const pillar = (side: number) => beam(v3(side * 0.86, 0.84, -1.02), v3(side * 0.79, 1.6, -0.44), 0.11, 0.09);
  add(
    [
      // Dashboard: a profile with a soft top, an overhanging lip and a face that falls back to the knees.
      prism([[-1.04, 0.74], [-1.02, 0.79], [-0.7, 0.845], [-0.6, 0.84], [-0.55, 0.78], [-0.51, 0.6], [-0.58, 0.45], [-1.04, 0.45]], 1.84),
      // Gauge binnacle: a visor shell over the dials, open toward the driver.
      prism([[-0.78, 0.83], [-0.76, 0.94], [-0.66, 0.98], [-0.55, 0.97], [-0.55, 0.95], [-0.66, 0.955], [-0.74, 0.92], [-0.74, 0.83]], 0.5).translate(EYE_X, 0, 0),
      pillar(-1),
      pillar(1),
      box(1.66, 0.09, 0.12, 0, 1.6, -0.44), // header above the glass
      box(0.08, 0.08, 1.4, -0.84, 1.59, 0.25), // roof rails over the doors
      box(0.08, 0.08, 1.4, 0.84, 1.59, 0.25),
      box(0.05, 0.13, 0.05, EYE_X - 0.16, 0.82, -0.56, 0, 0, 1.2), // indicator stalk
    ],
    dark,
  );

  // Doors: card, armrest and a sill under the open side window, on both sides.
  const doors: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    doors.push(
      box(0.07, 0.5, 1.9, side * 0.93, 0.7, -0.05),
      box(0.14, 0.06, 0.55, side * 0.86, 0.78, 0.05), // armrest
      box(0.14, 0.035, 0.2, side * 0.87, 0.83, -0.35), // handle recess
    );
  }
  add(doors, deep);
  add(
    [
      box(0.13, 0.05, 1.95, -0.92, 0.97, -0.05), // window sills
      box(0.13, 0.05, 1.95, 0.92, 0.97, -0.05),
      box(1.7, 0.03, 0.06, 0, 0.81, -0.97), // defroster lip at the glass
      // Center stack: two vents and a radio with a dial each side.
      box(0.11, 0.05, 0.03, -0.08, 0.74, -0.535, -0.2),
      box(0.11, 0.05, 0.03, 0.08, 0.74, -0.535, -0.2),
      box(0.3, 0.07, 0.03, 0, 0.66, -0.52, -0.2),
      box(0.03, 0.03, 0.03, -0.12, 0.66, -0.5),
      box(0.03, 0.03, 0.03, 0.12, 0.66, -0.5),
      box(0.5, 0.012, 0.012, 0.5, 0.7, -0.525), // glovebox seam
    ],
    trim,
  );
  // Radio display: a warm unlit strip that reads as lit at golden hour.
  const radioFace = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.03), new THREE.MeshBasicMaterial({ color: 0xe3a93f }));
  radioFace.position.set(0, 0.663, -0.503);
  radioFace.rotation.x = -0.2;
  car.add(radioFace);

  // Paint you can see from the seat: hood, the strip along the dash and the door tops.
  add([box(1.75, 0.03, 0.05, 0, 0.8, -0.56), box(0.04, 0.06, 1.95, -0.995, 0.955, -0.05), box(0.04, 0.06, 1.95, 0.995, 0.955, -0.05)], body);
  // Hood and stripes swap with the car model.
  const hoodMesh = new THREE.Mesh(hood(model.hood.len, model.hood.drop), body);
  const stripeMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  const stripeMesh = new THREE.Mesh(new THREE.BufferGeometry(), stripeMat);
  car.add(hoodMesh, stripeMesh);

  // Wipers parked at the base of the glass, and the cowl they sit in.
  add(
    [
      box(1.7, 0.02, 0.1, 0, 0.8, -1.07),
      box(0.62, 0.018, 0.022, -0.3, 0.845, -1.13, 0, 0.07),
      box(0.56, 0.018, 0.022, 0.36, 0.845, -1.12, 0, 0.07),
      box(0.04, 0.03, 0.04, -0.6, 0.84, -1.1),
      box(0.04, 0.03, 0.04, 0.06, 0.84, -1.1),
    ],
    rubber,
  );

  // Roof liner and the folded-up sun visors.
  add([box(1.75, 0.06, 1.35, 0, 1.64, 0.23), box(0.55, 0.025, 0.22, -0.4, 1.595, -0.3, -0.15), box(0.55, 0.025, 0.22, 0.4, 1.595, -0.3, -0.15)], liner);

  // Steering wheel turns with key depth: half press = half turn. Rim, three spokes, a hub and the column.
  const wheel = new THREE.Mesh(
    mergeAll([
      new THREE.TorusGeometry(0.17, 0.026, 6, 16),
      box(0.15, 0.04, 0.02, -0.085, -0.02, 0, 0, 0, -0.15),
      box(0.15, 0.04, 0.02, 0.085, -0.02, 0, 0, 0, 0.15),
      box(0.045, 0.15, 0.02, 0, -0.09, 0),
      box(0.11, 0.08, 0.05, 0, -0.01, 0),
      new THREE.CylinderGeometry(0.035, 0.045, 0.3, 6).rotateX(Math.PI / 2).translate(0, -0.01, -0.17),
    ]),
    rubber,
  );
  wheel.position.set(EYE_X, 0.86, -0.5);
  wheel.rotation.x = -0.35;
  wheel.rotation.order = 'XZY';
  car.add(wheel);

  // Center console with a tall gear lever, its knob in the lower right corner of the view.
  add([box(0.34, 0.36, 0.75, 0.04, 0.495, -0.17)], deep);
  add([box(0.36, 0.03, 0.77, 0.04, 0.69, -0.17), box(0.12, 0.012, 0.16, 0.04, 0.707, -0.34)], trim); // top and gate plate
  add([new THREE.CylinderGeometry(0.028, 0.07, 0.08, 6).translate(0.04, 0.745, -0.34)], rubber); // boot
  const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.25, 5).translate(0, 0.125, 0).rotateX(-0.15), rubber);
  // White ball knob with the shift pattern printed on the side that faces the driver.
  const knob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.036, 1), new THREE.MeshLambertMaterial({ color: 0xefe6d8, ...flat }));
  knob.position.set(0, 0.255, -0.038);
  const decal = new THREE.Mesh(
    new THREE.PlaneGeometry(0.046, 0.046),
    new THREE.MeshBasicMaterial({ map: shiftPattern(), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  decal.rotation.set(-0.32, -0.55, 0, 'YXZ'); // toward the driver's eyes: up and to the left
  decal.position.set(0, 0, 0.037).applyEuler(decal.rotation);
  knob.add(decal);
  lever.add(knob);
  lever.position.set(0.04, 0.715, -0.34);
  lever.matrixAutoUpdate = false; // the arms move it and update its matrix
  lever.updateMatrix();
  car.add(lever);
  const arms = createArms(car, new THREE.Vector3(EYE_X, 0.86, -0.5), -0.35, lever, new THREE.Vector3(0, 0.255, -0.038));

  // Gauges sit in the binnacle, seen through the wheel: a dark face, two dials with tick marks.
  const face = new THREE.MeshBasicMaterial({ color: 0xe9e1d2 });
  const ink = new THREE.MeshBasicMaterial({ color: 0x3a3540 });
  const needleMat = new THREE.MeshBasicMaterial({ color: 0xe07a5f });
  const DIAL_Y = 0.9;
  const DIAL_Z = -0.6;
  car.add(new THREE.Mesh(box(0.44, 0.12, 0.02, EYE_X, DIAL_Y, DIAL_Z - 0.012), deep));
  const dials = [-0.11, 0.11].map((dx) => {
    const dial = new THREE.Mesh(new THREE.CircleGeometry(0.05, 14), face);
    dial.position.set(EYE_X + dx, DIAL_Y, DIAL_Z);
    const ticks: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= 8; i++) {
      const a = 2.2 - (i / 8) * 4.4;
      ticks.push(new THREE.PlaneGeometry(0.004, 0.012).translate(0, 0.038, 0).rotateZ(a));
    }
    const marks = new THREE.Mesh(mergeAll(ticks), ink);
    marks.position.z = 0.001;
    dial.add(marks);
    const needle = new THREE.Mesh(new THREE.PlaneGeometry(0.006, 0.045).translate(0, 0.02, 0), needleMat);
    needle.position.set(EYE_X + dx, DIAL_Y, DIAL_Z + 0.002);
    car.add(dial, needle);
    return needle;
  });

  // Rear-view mirror: a second camera looking back renders into a small texture, shown
  // flipped left-right on a mirror at the top of the windshield. Cheap: 256x64, every other frame.
  // The door mirrors reuse the same picture, each showing its own side of it: no extra render.
  const MW = 0.32;
  const MH = 0.08;
  const rear = new THREE.PerspectiveCamera(32, MW / MH, 0.5, MIRROR_RANGE);
  rear.position.set(0, 1.35, 0.6);
  rear.rotation.y = Math.PI;
  car.add(rear);
  const target = new THREE.WebGLRenderTarget(256, 64);
  const view = new THREE.MeshBasicMaterial({ map: target.texture, fog: false });
  /** u0..u1: the slice of the rear picture this glass shows, already mirrored. */
  const glass = (geo: THREE.BufferGeometry, u0: number, u1: number) => {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + (u1 - u0) * uv.getX(i));
    return new THREE.Mesh(geo, view);
  };
  const mirror = glass(new THREE.PlaneGeometry(MW, MH), 1, 0); // a mirror flips left and right
  mirror.add(new THREE.Mesh(box(MW + 0.03, MH + 0.03, 0.02, 0, 0, -0.012), dark));
  mirror.position.set(0.05, 1.49, -0.78);
  mirror.rotation.set(0.12, 0.18, 0); // angled toward the driver's eyes
  car.add(mirror, new THREE.Mesh(box(0.02, 0.07, 0.02, 0.05, 1.565, -0.78), dark)); // stem to the roof

  // Door mirrors: painted housing on a short arm, glass turned toward the driver.
  for (const side of [-1, 1]) {
    const g = glass(new THREE.CircleGeometry(0.075, 8).scale(1.45, 1, 1), side < 0 ? 1 : 0.45, side < 0 ? 0.55 : 0);
    g.add(new THREE.Mesh(box(0.25, 0.18, 0.07, 0, 0, -0.04), body));
    g.position.set(side * 1.08, 1.0, -0.86);
    g.rotation.y = side < 0 ? 0.45 : -0.7;
    car.add(g, new THREE.Mesh(box(0.14, 0.04, 0.06, side * 0.99, 0.96, -0.86), body));
  }
  let mirrorFrame = 0;

  let yaw = 0; // glance into the bend
  let roll = 0; // body roll / lean with the wheel
  let t = 0; // shake clock

  return {
    /** Renders the mirror view. Call before the main render; skips every other frame. */
    renderMirror(renderer: THREE.WebGLRenderer, scene: THREE.Scene, on: boolean) {
      mirror.visible = on;
      view.visible = on; // door mirror glass; their housings stay
      if (!on || mirrorFrame++ % 2) return;
      mirror.visible = false; // don't see itself
      renderer.setRenderTarget(target);
      renderer.render(scene, rear);
      renderer.setRenderTarget(null);
      mirror.visible = true;
    },
    setColor(hex: number) {
      body.color.setHex(hex);
    },
    /** Seat height, hood and stripes of the chosen car. */
    setModel(m: CarModel) {
      model = m;
      eyeY = m.eyeY;
      hoodMesh.geometry.dispose();
      hoodMesh.geometry = hood(m.hood.len, m.hood.drop);
      stripeMesh.geometry.dispose();
      stripeMesh.geometry = m.stripe === undefined ? new THREE.BufferGeometry() : stripes(m.hood.len, m.hood.drop);
      if (m.stripe !== undefined) stripeMat.color.setHex(m.stripe);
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
      rpm: number,
      shiftT: number,
      shiftDir: number,
      refused: boolean,
      gear: number,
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
      arms.update({ wheelZ: wheel.rotation.z, shiftT, shiftDir, refused, calm, gear });
      dials[0].rotation.z = 2.2 - Math.min(1, speed / 50) * 4.4; // speed
      dials[1].rotation.z = 2.2 - Math.min(1, rpm / (model.red * 1.25)) * 4.4; // rpm, redline at 80% of the dial

      // Road texture under the tyres: tiny bumps scaled by speed (k).
      // Summed sines, not per-frame random: a shake, not static.
      camera.position.x = EYE_X + trauma * 0.05 * Math.sin(t * 37);
      camera.position.y = eyeY + (Math.sin(s * 0.9) * 0.006 + Math.sin(s * 2.3) * 0.003) * k + trauma * 0.05 * Math.sin(t * 53 + 1);

      const fov = FOV + FOV_BOOST * Math.min(1, speed / 40);
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    },
  };
}
