import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Low poly parts baked with vertex colors, so a whole object merges into one mesh / draw call.

export function paint(g: THREE.BufferGeometry, hex: number) {
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g.index ? g.toNonIndexed() : g;
}

/** Colored box centered at (x, y, z), optionally rotated about z then x. */
export const boxAt = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number, rz = 0, rx = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rz) g.rotateZ(rz);
  if (rx) g.rotateX(rx);
  return paint(g.translate(x, y, z), hex);
};

export const merge = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts)!;

/** Merges plain (unpainted) geometries of any kind: boxes are indexed, extrusions are not. */
export const mergeAll = (parts: THREE.BufferGeometry[]) => merge(parts.map((g) => (g.index ? g.toNonIndexed() : g)));

/** Side profile, (z, y) points with -z forward, extruded across the car and centered on x = 0. */
export function prism(pts: [number, number][], width: number) {
  const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(width / 2, 0, 0);
}

/** Leans the sides in above y0 (tumblehome): x shrinks by the fraction k at y1 and above. */
export function tuck(g: THREE.BufferGeometry, y0: number, y1: number, k: number) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y > y0) p.setX(i, p.getX(i) * (1 - k * Math.min(1, (y - y0) / (y1 - y0))));
  }
  return g;
}

/** Box of cross-section w × h running from a to b (pillars, struts). */
export function beam(a: THREE.Vector3, b: THREE.Vector3, w: number, h: number) {
  const d = b.clone().sub(a);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize());
  const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  return new THREE.BoxGeometry(w, h, d.length()).applyMatrix4(m);
}

/** One material for every vertex-colored low poly object. */
export const vertexColored = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

/**
 * White fading to black: linear (bright at the top of the texture, v = 1) or radial (bright in the
 * middle). Used with additive blending, so black adds nothing: light pools, beams, wet reflections.
 */
const fades: Record<string, THREE.Texture> = {};
export function fade(kind: 'linear' | 'radial') {
  if (fades[kind]) return fades[kind];
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = kind === 'radial' ? g.createRadialGradient(32, 32, 0, 32, 32, 32) : g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, '#fff');
  grad.addColorStop(0.35, '#888');
  grad.addColorStop(1, '#000');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (fades[kind] = t);
}

/** Unlit light that adds onto what's behind it (pools, beams, reflections). */
export const additive = (color: number, opacity: number, map: THREE.Texture) =>
  new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
