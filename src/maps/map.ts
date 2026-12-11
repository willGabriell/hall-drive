import type * as THREE from 'three';
import type { TrackParams } from '../track';

/** One mesh of a prop (trunk, foliage...). Each instance picks one of `colors`. */
export interface PropPart {
  geo: THREE.BufferGeometry;
  colors: number[];
  /** unlit, so it reads as light (neon, lit windows) whatever the sun does */
  glow?: boolean;
  /** unlit and textured (window grids, neon glyphs); instance colors tint the texture */
  map?: THREE.Texture;
  /** adds light onto what's behind it (light pools on the road); black adds nothing */
  additive?: boolean;
}

/** Scenery scattered beside the road. All parts of one instance share its transform. */
export interface Prop {
  parts: PropPart[];
  /** instances per 60 m of road, both sides together; fractions are a chance (0.3 = one every ~200 m) */
  perTile: number;
  /** lateral distance from the shoulder edge, m */
  near: number;
  far: number;
  scale: [number, number];
  /** faces the road instead of a random turn: local +x points at the road (lamps, billboards) */
  face?: boolean;
  /** one side only (sea maps default to the land, on the left) */
  side?: 'left' | 'right';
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
  /** more ground colors, blended in soft patches (meadow, leaf litter, sand ripples) */
  groundMix?: number[];
  /** sky color around the sun near the horizon: the glow that makes golden hour */
  glow?: number;
  /** soft shafts of light fanning out from the sun */
  rays?: boolean;
  /** sun disc radius on the dome (default 38) */
  sunSize?: number;
  asphalt: number;
  shoulder: number;
  lines: number;
  hemi: { sky: number; ground: number; intensity: number };
  sun: { color: number; intensity: number; dir: [number, number, number] };
  /** silhouette of the distant ridges painted on the sky: rolling hills (default) or flat-topped mesas */
  skyline?: 'hills' | 'mesas' | 'city' | 'peaks';
  /** night: stars and a moon, headlights on, tail lights lit, wet reflections under traffic */
  night?: boolean;
  /** elevated expressway: a wall on each edge, then the ground falls `drop` m to the city below */
  elevated?: { drop: number; wall: number };
  /** sea color: the right side drops off a cliff into the sea, and props stay on the left */
  sea?: number;
  /** far coast on the sea side, always on the horizon (it rides with the sky and turns with the road).
   *  Built around the driver: -z ahead, +x right, y = 0 at the water. */
  seaMark?: (horizon: THREE.Color) => THREE.Object3D;
  /** snow drifting down around the car */
  snowfall?: boolean;
  props: Prop[];
  /** shape of the road: curves and hills */
  track: TrackParams;
}
