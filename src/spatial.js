import { localFrame } from './coordinates.js';
import { C } from './surface.js';

const kinds = new Map(Object.entries(C).map(([name, code]) => [code, name.toLowerCase()]));

// The terrain is the generated 3D surface. Its local y is not surveyed elevation.
export function querySurface(world, lat, lon) {
  const { scene, surface } = world;
  const point = localFrame(scene.center)?.toLocal(lat, lon);
  if (!point) return null;
  const [x, z] = point, h = scene.size / 2;
  if (!(x >= -h && x < h && z >= -h && z < h)) return null;
  return { x, z, groundY: surface.heightAt(x, z),
    kind: kinds.get(surface.classAt(x, z)) ?? 'unknown', source: 'generated-surface' };
}
