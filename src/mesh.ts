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

/** One material for every vertex-colored low poly object. */
export const vertexColored = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
