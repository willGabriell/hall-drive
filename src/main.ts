import * as THREE from 'three';
import { createRoad } from './road';
import { createCockpit } from './cockpit';
import { createTraffic } from './traffic';
import { createHud } from './hud';
import { pressed, read } from './input';
import { player, updatePlayer } from './player';

// ponytail: palette lives here until maps/forest.ts exists (commit 9)
const SKY = 0xf3c9a0;
const GROUND = 0x7a9a5b;
const CAR_BODY = 0xe07a5f;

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
const cockpit = createCockpit(scene, camera, CAR_BODY);
const traffic = createTraffic(scene);

let paused = false;
const togglePause = () => (paused = !paused);
addEventListener('blur', () => (paused = true)); // cozy: tabbing away never costs anything

const DENSITY = 20; // vehicles/km
traffic.setDensity(DENSITY);
const hud = createHud({ density: DENSITY, onDensity: traffic.setDensity, onPause: togglePause });

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// Fixed-step simulation: same behaviour at 60 Hz and 144 Hz.
const STEP = 1 / 60;
let acc = 0;
let last = performance.now();

let shake = 0; // 0..1, decays after a bump

function update(dt: number) {
  updatePlayer(read(), dt);
  traffic.update(dt);
  const impact = traffic.collide();
  shake = Math.max(shake * Math.exp(-5 * dt), Math.min(1, impact / 8));
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** alpha = how far we are between the last two sim steps, so 144 Hz screens stay smooth. */
function render(alpha: number) {
  const s = lerp(player.ps, player.s, alpha);
  const x = lerp(player.px, player.x, alpha);
  road.update(s);
  traffic.render(alpha);
  cockpit.update(s, x, player.speed, player.lateralVel, player.steer, shake);
  hud.update(player.speed, player.throttle, paused);
  renderer.render(scene, camera);
}

function frame(now: number) {
  acc += Math.min((now - last) / 1000, 0.25); // clamp: tab switch won't spiral
  last = now;
  if (pressed('KeyP')) togglePause();
  if (paused) acc = 0;
  while (acc >= STEP) {
    update(STEP);
    acc -= STEP;
  }
  render(acc / STEP);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
