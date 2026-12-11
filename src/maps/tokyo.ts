import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fade } from '../mesh';
import type { GameMap, Prop } from './map';

// Night expressway through a dense city: the road rides on a viaduct between towers whose
// windows are lit one by one, neon signs climb their corners, billboards and lamps line the walls.
// Everything that should glow is unlit (MeshBasic): the scene's light stays dim and purple.

const at = (g: THREE.BufferGeometry, y: number) => g.translate(0, y, 0);
const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
};
const texture = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

const WALL = '#1b1830';
/**
 * A facade: a grid of windows, some lit warm, a few cool or tinted, whole dark columns and
 * floors here and there. The top-left pixel stays wall color: roofs and floors sample it.
 */
function windows(cols: number, rows: number) {
  const CW = 6;
  const CH = 9;
  const [c, g] = canvas(cols * CW, rows * CH);
  g.fillStyle = WALL;
  g.fillRect(0, 0, c.width, c.height);
  const darkCol = Array.from({ length: cols }, () => Math.random() < 0.15);
  const busy = 0.25 + Math.random() * 0.35; // some towers are mostly lit, some mostly asleep
  for (let r = 0; r < rows; r++) {
    const darkRow = Math.random() < 0.12;
    for (let k = 0; k < cols; k++) {
      const roll = Math.random();
      g.fillStyle =
        darkCol[k] || darkRow ? '#24203a'
        : roll < busy ? pick(['#ffd9a0', '#ffe7c2', '#f5c27a', '#ffdfb0'])
        : roll < busy + 0.05 ? pick(['#dfe8ff', '#fff6e8'])
        : roll < busy + 0.06 ? pick(['#ff9fc6', '#9fefff'])
        : '#2c2744';
      g.fillRect(k * CW + 1, r * CH + 2, CW - 2, CH - 3);
    }
  }
  return texture(c);
}

/** Box with every side wearing the texture, roof and floor sampling its top-left (wall) pixel. */
function block(w: number, h: number, d: number) {
  const g = at(new THREE.BoxGeometry(w, h, d), h / 2);
  const uv = g.attributes.uv;
  for (let i = 8; i < 16; i++) uv.setXY(i, 0.001, 0.999); // +y and -y faces
  return g;
}

/**
 * Neon: abstract glyphs (not any real script) built from strokes on a 4×4 grid, white on black,
 * inside a border tube. Instance colors tint the white, so one texture serves every hue.
 */
function glyphs(across: number, down: number) {
  const S = 48;
  const [c, g] = canvas(across * S + 16, down * S + 16);
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#fff';
  g.lineCap = 'round';
  g.shadowColor = '#fff';
  g.shadowBlur = 6;
  g.lineWidth = 3;
  g.strokeRect(4, 4, c.width - 8, c.height - 8);
  g.lineWidth = 4;
  for (let gy = 0; gy < down; gy++)
    for (let gx = 0; gx < across; gx++) {
      const ox = 8 + gx * S + 8;
      const oy = 8 + gy * S + 8;
      const u = (S - 16) / 3;
      g.beginPath();
      for (let k = 0; k < 4; k++) {
        const x0 = Math.floor(Math.random() * 4);
        const y0 = Math.floor(Math.random() * 4);
        const horiz = Math.random() < 0.5;
        const len = 1 + Math.floor(Math.random() * 3);
        g.moveTo(ox + x0 * u, oy + y0 * u);
        g.lineTo(ox + Math.min(3, x0 + (horiz ? len : 0)) * u, oy + Math.min(3, y0 + (horiz ? 0 : len)) * u);
      }
      g.stroke();
    }
  return texture(c);
}

const NEON = [0xff4f9a, 0x3fe0ff, 0xffd24f, 0xa77bff, 0xff7a3f, 0x5fff9f];
const TINTS = [0xffffff, 0xf0e8ff, 0xfff0e0, 0xe0e8ff];

/** A tower kind: facade texture sized to its floors, an optional neon sign up one corner. */
function tower(w: number, h: number, d: number, perTile: number, near: number, far: number, sign: boolean): Prop {
  const parts: Prop['parts'] = [{ geo: block(w, h, d), colors: TINTS, map: windows(Math.round(w / 1.4), Math.round(h / 2.6)) }];
  if (sign) {
    const sh = Math.min(h * 0.45, 16);
    parts.push(
      // vertical sign up one corner, a wide one across a lower floor, a neon tube round the roof
      { geo: new THREE.BoxGeometry(0.4, sh, 2.4).translate(w / 2 + 0.25, h * 0.55, d / 2 - 1.4), colors: NEON, map: glyphs(1, Math.round(sh / 2.4)) },
      { geo: new THREE.BoxGeometry(w * 0.8, 2.6, 0.3).translate(0, h * 0.28, d / 2 + 0.2), colors: NEON, map: glyphs(Math.max(2, Math.round(w / 3)), 1) },
      {
        geo: mergeGeometries([
          new THREE.BoxGeometry(w + 0.3, 0.3, 0.3).translate(0, h, d / 2),
          new THREE.BoxGeometry(w + 0.3, 0.3, 0.3).translate(0, h, -d / 2),
          new THREE.BoxGeometry(0.3, 0.3, d + 0.3).translate(w / 2, h, 0),
          new THREE.BoxGeometry(0.3, 0.3, d + 0.3).translate(-w / 2, h, 0),
        ]),
        colors: NEON,
        glow: true,
      },
    );
  }
  return { parts, perTile, near, far, scale: [0.85, 1.25] };
}

// Tall billboard rising from the city floor, its lit panel above the viaduct's wall.
const billboard = mergeGeometries([at(new THREE.BoxGeometry(0.5, 24, 0.5).translate(-2.5, 0, 0), 12), at(new THREE.BoxGeometry(0.5, 24, 0.5).translate(2.5, 0, 0), 12)]);

// Street lamp on the walkway, arm reaching over the road (+x faces the road), head lit,
// and a pool of light on the asphalt below the head.
const lampPole = mergeGeometries([at(new THREE.CylinderGeometry(0.1, 0.14, 8, 5), 4), new THREE.BoxGeometry(3.6, 0.12, 0.12).translate(1.8, 8, 0)]);
const lampHead = new THREE.BoxGeometry(0.9, 0.16, 0.4).translate(3.4, 7.92, 0);
const lampPool = new THREE.PlaneGeometry(9, 12).rotateX(-Math.PI / 2).translate(4.5, 0.06, 0);
// Roadside sign on a pole, its broad side facing the road.
const signPole = at(new THREE.CylinderGeometry(0.16, 0.2, 7, 6), 3.5);
const signPanel = new THREE.BoxGeometry(0.3, 3.6, 9).translate(0.3, 8.6, 0);

export const tokyo: GameMap = {
  id: 'tokyo',
  label: 'Tóquio',
  mood: 'Noite na via expressa elevada, entre torres acesas e neon. Curvas fechadas.',
  traits: { curves: 3, hills: 2 },
  night: true,
  skyTop: 0x0d0a22,
  horizon: 0x3f2a66, // also the haze the city melts into
  fogNear: 70,
  fogFar: 470,
  ground: 0x15121f,
  asphalt: 0x1c1926,
  shoulder: 0x34304a,
  lines: 0xe8e4f4,
  hemi: { sky: 0x6a5aa8, ground: 0x1a1528, intensity: 0.85 },
  sun: { color: 0x9fb0ff, intensity: 0.35, dir: [0.35, 0.3, -1] }, // the moon
  skyline: 'city',
  elevated: { drop: 14, wall: 0x2e6670 },
  // Tight bends between blocks; the viaduct rises and dips; the city floor is flat below.
  track: { maxCurve: 1 / 300, straight: [80, 220], curve: [200, 400], hills: 4, rise: 0 },
  props: [
    tower(9, 58, 9, 2, 14, 70, true), // slim towers close to the road
    tower(16, 40, 12, 3, 12, 90, true),
    tower(12, 30, 18, 3, 20, 120, true),
    tower(22, 70, 16, 1, 60, 200, false), // landmarks further out
    tower(10, 22, 10, 6, 40, 200, false), // the dense low city
    { parts: [{ geo: billboard, colors: [0x2a2838] }, { geo: new THREE.BoxGeometry(10, 4, 0.4).translate(0, 25, 0), colors: NEON, map: glyphs(6, 2) }], perTile: 2, near: 20, far: 110, scale: [1, 1.4] },
    {
      parts: [
        { geo: lampPole, colors: [0x3a3648] },
        { geo: lampHead, colors: [0xfff1c8], glow: true },
        { geo: lampPool, colors: [0x9a7448, 0x8a6a44], map: fade('radial'), additive: true },
      ],
      perTile: 6,
      near: 0.6,
      far: 0.9,
      scale: [1, 1],
      face: true,
    },
    { parts: [{ geo: signPole, colors: [0x3a3648] }, { geo: signPanel, colors: NEON, map: glyphs(5, 1) }], perTile: 1, near: 1.4, far: 2.2, scale: [1, 1.1], face: true },
  ],
};
