import * as THREE from 'three';
import { createRoad } from './road';
import { createCockpit } from './cockpit';
import { createTraffic } from './traffic';
import { createScenery, createSky } from './scenery';
import { forest } from './maps/forest';
import { createHud } from './hud';
import { pressed, read } from './input';
import { player, updatePlayer } from './player';
import { save, settings } from './settings';

const map = forest; // ponytail: one map for v0, a picker comes with hills

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 1000);

const sky = createSky(scene, map);
const road = createRoad(scene, map);
const scenery = createScenery(scene, map);
const cockpit = createCockpit(scene, camera, settings.color);
const traffic = createTraffic(scene);

let paused = false;
const togglePause = () => (paused = !paused);
addEventListener('blur', () => (paused = true)); // cozy: tabbing away never costs anything

traffic.setDensity(settings.density);
const hud = createHud({
  density: settings.density,
  onDensity(perKm) {
    traffic.setDensity(perKm);
    settings.density = perKm;
    save();
  },
  onPause: togglePause,
});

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
  scenery.update(s);
  sky.update(s, x);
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
