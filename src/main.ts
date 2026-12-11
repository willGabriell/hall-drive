import * as THREE from 'three';
import { createCockpit } from './cockpit';
import { createTraffic } from './traffic';
import { createWorld } from './world';
import { mapById } from './maps';
import { createHud, type GameState } from './hud';
import { createMenu } from './menu';
import './style.css';
import { createAudio } from './audio';
import { createCarSounds } from './sounds';
import { createRadio } from './music';
import { createSpeedLines } from './speedlines';
import { analog, pressed, read } from './input';
import { CAR_WID, player, requestShift, revRpm, setCar, SHIFT_REACH, updatePlayer } from './player';
import { carById } from './cars';
import { ROAD_HALF, SHOULDER, onShoulder } from './road';
import { save, settings } from './settings';
import { createQuality } from './quality';

const renderer = new THREE.WebGLRenderer({ antialias: true });
const quality = createQuality((r) => renderer.setPixelRatio(r));
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 1000);

let world = createWorld(scene, mapById(settings.map), player.s);

function setMap(id: string) {
  world.dispose();
  world = createWorld(scene, mapById(id), player.s);
  traffic.setNight(!!world.map.night);
  settings.map = world.map.id;
  save();
}
const cockpit = createCockpit(scene, camera, settings.color);
function useCar(id: string) {
  const model = carById(id);
  setCar(model);
  cockpit.setModel(model);
  settings.car = model.id;
}
useCar(settings.car);
const traffic = createTraffic(scene);
traffic.setNight(!!world.map.night);

// menu: parked on the shoulder, world alive, no controls. driving <-> paused via P.
let state: GameState = 'menu';
const PARK_X = ROAD_HALF + SHOULDER - CAR_WID / 2 - 0.15;
const IDLE = { throttle: 0, brake: 0, steer: 0 };

function park() {
  player.x = player.px = PARK_X;
  player.speed = player.lateralVel = 0;
  player.gear = 1;
  player.shiftT = -1;
}
park();

const drive = () => {
  state = 'driving';
  audio.ui.go();
};
const togglePause = () => {
  if (state === 'driving') {
    state = 'paused';
    audio.ui.pause();
  } else if (state === 'paused') drive();
};
addEventListener('blur', () => state === 'driving' && (state = 'paused')); // tabbing away never costs anything

function setDensity(perKm: number) {
  traffic.setDensity(perKm);
  settings.density = perKm;
  save();
}

const audio = createAudio();
const carSounds = createCarSounds(audio);
const radio = createRadio(audio);

const menu = createMenu({
  onGo: drive,
  onMap(id) {
    if (id === world.map.id) return;
    setMap(id);
    if (state === 'paused') {
      state = 'menu'; // new map: start again from the shoulder
      park();
    }
  },
  onDensity: setDensity,
  onPaint(hex) {
    cockpit.setColor(hex);
    settings.color = hex;
    save();
  },
  onCar(id) {
    useCar(id);
    save();
  },
  onAudio: audio.apply,
  audioRunning: () => audio.running,
  sound: (kind, step) => (kind === 'tick' ? audio.ui.tick() : audio.ui.pop(step)),
});
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let look = 1; // camera glances at the head unit while it's open

traffic.setDensity(settings.density);
const speedLines = createSpeedLines();
const hud = createHud({ onPause: togglePause });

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
let shifts = 0; // gears engaged so far, to click once per shift
let shiftT = -1;

function update(dt: number) {
  updatePlayer(state === 'driving' ? read() : IDLE, dt, settings.gearbox === 'auto');
  traffic.update(dt);
  const impact = traffic.collide();
  for (const h of traffic.takeHonks()) carSounds.horn(h.dx, h.dist, h.truck);
  carSounds.bump(impact);
  shake = Math.max(shake * Math.exp(-5 * dt), Math.min(1, impact / 8));
  if (player.shifts !== shifts) carSounds.shift();
  else if (player.shiftRefused && shiftT < SHIFT_REACH && player.shiftT >= SHIFT_REACH) carSounds.shift(0.4); // hand meets the lever
  shifts = player.shifts;
  shiftT = player.shiftT;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** alpha = how far we are between the last two sim steps, so 144 Hz screens stay smooth. */
function render(alpha: number, frameDt: number) {
  const lookTarget = state === 'driving' ? 0 : 1;
  look = reducedMotion.matches ? lookTarget : look + (lookTarget - look) * (1 - Math.exp(-4 * frameDt));
  const s = lerp(player.ps, player.s, alpha);
  const x = lerp(player.px, player.x, alpha);
  world.update(s, x);
  traffic.render(alpha);
  cockpit.update(s, x, player.speed, player.lateralVel, player.steer, shake, look, settings.calm, frameDt, player.rpm, player.shiftT, player.shiftDir, player.shiftRefused, player.gear);
  quality.sample(frameDt, state === 'driving');
  speedLines.update(player.speed, frameDt, state === 'driving' && !settings.calm && quality.streaks);
  hud.update(player.speed, state, player.s, mapById(settings.map).label, player.gear, settings.gearbox === 'manual');
  menu.update(state, frameDt);

  // Parked in the menu, W revs the engine as the start bar fills.
  const rev = state === 'menu' ? analog.depth('KeyW') : player.throttle;
  radio.setSpeed(state === 'driving' ? player.speed : 0);
  carSounds.update({
    rpm: state === 'menu' ? revRpm(rev) : player.rpm,
    pulses: carById(settings.car).pulses,
    throttle: rev,
    speed: player.speed,
    onShoulder: onShoulder(player.x),
    active: state !== 'paused',
    nearby: traffic.nearest(),
  });
  cockpit.renderMirror(renderer, scene, quality.mirror);
  renderer.render(scene, camera);
}

function frame(now: number) {
  const frameDt = Math.min((now - last) / 1000, 0.25); // clamp: tab switch won't spiral
  acc += frameDt;
  last = now;
  if (pressed('KeyP')) togglePause();
  // Manual gearbox: E up, Q down. Polled every frame so a press between sim steps isn't lost.
  const up = pressed('KeyE');
  const down = pressed('KeyQ');
  if (state === 'driving' && settings.gearbox === 'manual') {
    if (up) requestShift(1);
    else if (down) requestShift(-1);
  }
  if (state === 'paused') acc = 0;
  while (acc >= STEP) {
    update(STEP);
    acc -= STEP;
  }
  render(acc / STEP, frameDt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ?debug: hands the renderer to the console for frame-time and draw-call checks.
if (new URLSearchParams(location.search).has('debug'))
  Object.assign(window, { hd: { renderer, scene, camera, player, traffic, get world() { return world; }, quality, setMap, drive, render: () => renderer.render(scene, camera) } });
