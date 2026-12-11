import * as THREE from 'three';
import { createRoad, place } from './road';
import { updateHud } from './hud';

// ponytail: palette lives here until maps/forest.ts exists (commit 9)
const SKY = 0xf3c9a0;
const GROUND = 0x7a9a5b;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 40, 400);

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 1000);

scene.add(new THREE.HemisphereLight(0xffe8cc, 0x4a5a3a, 1.2));
const sun = new THREE.DirectionalLight(0xffd2a0, 1.5);
sun.position.set(-50, 30, -100);
scene.add(sun);

const road = createRoad(scene, GROUND);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// Fixed-step simulation: same behaviour at 60 Hz and 144 Hz.
const STEP = 1 / 60;
let acc = 0;
let last = performance.now();

let s = 0; // temporary auto-drive until player.ts

function update(dt: number) {
  s += 20 * dt;
}

function render() {
  road.update(s);
  place(camera, s, 0, 1.2);
  updateHud();
  renderer.render(scene, camera);
}

function frame(now: number) {
  acc += Math.min((now - last) / 1000, 0.25); // clamp: tab switch won't spiral
  last = now;
  while (acc >= STEP) {
    update(STEP);
    acc -= STEP;
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
