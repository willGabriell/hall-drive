import type * as THREE from 'three';
import type { TrackParams } from '../track';

/** One mesh of a prop (trunk, foliage...). Each instance picks one of `colors`. */
export interface PropPart {
  geo: THREE.BufferGeometry;
  colors: number[];
  /** unlit, so it reads as light (neon, lit windows) whatever the sun does */
  glow?: boolean;
}

/** Scenery scattered beside the road. All parts of one instance share its transform. */
export interface Prop {
  parts: PropPart[];
  /** instances per 60 m of road, both sides together */
  perTile: number;
  /** lateral distance from the shoulder edge, m */
  near: number;
  far: number;
  scale: [number, number];
}

/** A map is data: palette, light, sky and scenery. Logic stays in the engine files. */
export interface GameMap {
  id: string;
  label: string;
  /** one line for the destination card */
  mood: string;
  /** how the road behaves, 1..3, shown as bars on the card */
  traits: { curves: number; hills: number };
  skyTop: number;
  horizon: number; // also the fog color, so the world melts into the sky
  fogNear: number;
  fogFar: number;
  ground: number;
  asphalt: number;
  shoulder: number;
  lines: number;
  hemi: { sky: number; ground: number; intensity: number };
  sun: { color: number; intensity: number; dir: [number, number, number] };
  /** silhouette of the distant ridges painted on the sky: rolling hills (default) or flat-topped mesas */
  skyline?: 'hills' | 'mesas' | 'city';
  /** sea color: the right side drops off a cliff into the sea, and props stay on the left */
  sea?: number;
  props: Prop[];
  /** shape of the road: curves and hills */
  track: TrackParams;
}
