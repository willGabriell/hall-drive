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
    },
    dispose() {
      scene.remove(root);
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
