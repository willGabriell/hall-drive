import * as THREE from 'three';
import type { GameMap } from './maps/map';
import { additive, fade } from './mesh';
import { createRoad, place } from './road';
import { createScenery, createSky } from './scenery';
import { frameAt, rebase, resetTrack } from './track';

const REBASE = 2000; // m from the origin before the world is shifted back

/** Everything that belongs to a map, under one group so switching maps is dispose + create. */
/** s: where the player is now; the new road starts straight from there. */
export function createWorld(scene: THREE.Scene, map: GameMap, s: number) {
  resetTrack(map.track, s);
  const root = new THREE.Group();
  scene.add(root);
  scene.fog = new THREE.Fog(map.horizon, map.fogNear, map.fogFar); // fog = horizon color: world melts into sky
  const sky = createSky(root, map);
  const road = createRoad(root, map);
  const scenery = createScenery(root, map);
  // Our headlights at night: a soft beam on the road ahead. Lives in the scene, not the root,
  // because it's placed every frame (the root's baked geometry gets shifted on rebase).
  const beam = map.night
    ? new THREE.Mesh(new THREE.PlaneGeometry(7, 38).rotateX(Math.PI / 2).translate(0, 0.06, -22), additive(0xfff0c8, 0.14, fade('linear')))
    : null;
  if (beam) scene.add(beam);
  // Snowfall: flakes in a box around the car, falling and streaming past as we drive.
  // Positions wrap inside the box, so 1500 flakes are a whole storm.
  const BOX = { w: 60, h: 18, d: 90 };
  const flakes = map.snowfall ? new Float32Array(1500 * 3) : null;
  const snow = flakes
    ? new THREE.Points(
        new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(flakes, 3)),
        new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0.85, depthWrite: false }),
      )
    : null;
  const seeds = flakes ? Array.from(flakes, () => Math.random()) : [];
  if (snow) {
    snow.frustumCulled = false;
    scene.add(snow);
  }
  const t0 = performance.now();

  return {
    map,
    update(s: number, x: number) {
      const f = frameAt(s);
      if (Math.hypot(f.x, f.z) > REBASE) {
        // Baked geometry moves with the table; things placed every frame (car, traffic, sky) follow on their own.
        const { dx, dz } = rebase(s);
        for (const o of root.children) {
          if (o === sky.dome || o instanceof THREE.Light) continue;
          if (o instanceof THREE.InstancedMesh) {
            const a = o.instanceMatrix.array;
            for (let i = 0; i < o.count; i++) {
              a[i * 16 + 12] -= dx;
              a[i * 16 + 14] -= dz;
            }
            o.instanceMatrix.needsUpdate = true;
          } else if (o instanceof THREE.Mesh) o.geometry.translate(-dx, 0, -dz);
        }
      }
      road.update(s);
      scenery.update(s);
      sky.update(s, x);
      if (beam) place(beam, s, x);
      if (snow && flakes) {
        place(snow, s, x);
        const t = (performance.now() - t0) / 1000;
        const wrap = (v: number, n: number) => ((v % n) + n) % n - n / 2;
        for (let i = 0; i < flakes.length; i += 3) {
          const a = seeds[i];
          const b = seeds[i + 1];
          const c = seeds[i + 2];
          flakes[i] = wrap(a * BOX.w + Math.sin(t * (0.6 + b) + c * 9) * 0.6, BOX.w);
          flakes[i + 1] = wrap(b * BOX.h - t * (1 + c * 0.8), BOX.h) + BOX.h / 2 - 2;
          flakes[i + 2] = wrap(c * BOX.d + s, BOX.d) - 20; // road-local -z is ahead: flakes stream back past us
        }
        snow.geometry.attributes.position.needsUpdate = true;
      }
    },
    dispose() {
      scene.remove(root);
      if (snow) {
        scene.remove(snow);
        snow.geometry.dispose();
        (snow.material as THREE.Material).dispose();
      }
      if (beam) {
        scene.remove(beam);
        beam.geometry.dispose();
        (beam.material as THREE.Material).dispose();
      }
      root.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) o.dispose(); // its geometry is owned by the map module, reused next time
        else if (o instanceof THREE.Mesh) o.geometry.dispose();
        if (o instanceof THREE.Mesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      });
    },
  };
}
