import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameMap } from './map';

const at = (g: THREE.BufferGeometry, y: number) => g.translate(0, y, 0);

// A tower block, its lit window bands, and a vertical neon sign on one corner.
const tower = at(new THREE.BoxGeometry(10, 26, 10), 13);
const windows = mergeGeometries([4, 8, 12, 16, 20, 24].map((y) => new THREE.BoxGeometry(10.1, 0.5, 10.1).translate(0, y, 0)));
const sign = new THREE.BoxGeometry(0.5, 7, 1.8).translate(5.3, 15, 3.5);
// Low shopfront with a wide sign over the door.
const shop = at(new THREE.BoxGeometry(8, 6, 7), 3);
const shopSign = new THREE.BoxGeometry(7, 1.1, 0.3).translate(0, 5, 3.6);
// Street lamp: pole, arm and a glowing head.
const lampPole = mergeGeometries([at(new THREE.CylinderGeometry(0.1, 0.13, 7, 5), 3.5), new THREE.BoxGeometry(0.1, 0.1, 1.6).translate(0, 7, 0.8)]);
const lampHead = new THREE.BoxGeometry(0.5, 0.18, 0.7).translate(0, 6.9, 1.5);

const CONCRETE = [0x3d3a52, 0x45405c, 0x34324a, 0x4e4866];
const NEON = [0xff5fa2, 0x4fe3ff, 0xffd34f, 0xb07bff, 0xff8a4f];
const WARM = [0xffd9a0, 0xffe7c2, 0xf5c27a];

export const tokyo: GameMap = {
  id: 'tokyo',
  label: 'Tóquio',
  mood: 'Anoitecer em neon entre prédios. Curvas fechadas, sobe e desce.',
  traits: { curves: 3, hills: 2 },
  skyTop: 0x2b2a5a,
  horizon: 0xd97a9c,
  fogNear: 70,
  fogFar: 420,
  ground: 0x4a4658,
  asphalt: 0x3e3b48,
  shoulder: 0x6a6478,
  lines: 0xf0e6ff,
  hemi: { sky: 0x9a8cd8, ground: 0x2e2a40, intensity: 0.9 },
  sun: { color: 0xff9ab8, intensity: 0.6, dir: [0.3, 0.03, -1] }, // the last of the sun, behind the towers
  skyline: 'city',
  // Tight bends between blocks, real rises and dips, no valley: the city is flat beside the road.
  track: { maxCurve: 1 / 300, straight: [80, 220], curve: [200, 400], hills: 6, rise: 0 },
  props: [
    {
      parts: [{ geo: tower, colors: CONCRETE }, { geo: windows, colors: WARM, glow: true }, { geo: sign, colors: NEON, glow: true }],
      perTile: 6,
      near: 10,
      far: 120,
      scale: [0.7, 1.8],
    },
    { parts: [{ geo: shop, colors: CONCRETE }, { geo: shopSign, colors: NEON, glow: true }], perTile: 5, near: 4, far: 30, scale: [0.8, 1.2] },
    { parts: [{ geo: lampPole, colors: [0x2a2838] }, { geo: lampHead, colors: [0xfff1c8], glow: true }], perTile: 3, near: 0.5, far: 1, scale: [1, 1] },
  ],
};
