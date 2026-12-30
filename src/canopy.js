import { C } from './surface.js';
import { rng } from './geo.js';

// Inferred infill only. Use a separate stream so adding a grove never moves
// the street trees. Share the existing species meshes and distance LODs.
export function fillCanopy(scene, surface, spec, plant) {
  const half = scene.size / 2, gap = 2.55, cells = new Set();
  const stride = Math.ceil(scene.size / gap) + 8;
  const key = (x,z) => Math.floor((x+half)/gap) + stride*Math.floor((z+half)/gap);
  const random = rng(94872 + (scene.seed || 0));
  for (const p of surface.treeList || []) cells.add(key(p.x,p.z));
  for (const [x,z] of scene.trees || []) cells.add(key(x,z));
  const code = (x,z) => surface.grid.at(x,z);
  const offsets = [[1.8,0],[-1.8,0],[0,1.8],[0,-1.8]];
  const candidates = [];
  const step = Math.max(3.25,scene.size/240);
  for (let z=-half+2; z<half-2; z+=step) for (let x=-half+2; x<half-2; x+=step) {
    const a=x+(random()-.5)*step*.8, b=z+(random()-.5)*step*.8;
    const kind=code(a,b), wood=kind===C.WOOD;
    if (!wood && kind!==C.GRASS) continue;
    const name=wood?'wood':'grass';
    if (!spec.density[name] || !spec.mix[name]?.length) continue;
    const patch=Math.sin(a*.081+b*.15)+Math.cos(a*.183-b*.049);
    const slope=wood ? 0 : Math.hypot(surface.heightAt(a+3,b)-surface.heightAt(a-3,b),
      surface.heightAt(a,b+3)-surface.heightAt(a,b-3))/6;
    // Level lawns stay open. Preserve paths, hardscape and mapped clearings.
    if (!wood && slope<.12) continue;
    if (random() > (wood ? .87+.16*patch : Math.min(.65,slope)*(.78+.36*patch))) continue;
    if (surface.hardAt?.(a,b) || surface.deck.at(a,b) || surface.railAt(a,b)) continue;
    if (offsets.some(([dx,dz])=>code(a+dx,b+dz)!==kind)) continue;
    candidates.push({a,b,wood,order:random()});
  }
  // A scattered budget avoids filling only the north edge on large maps.
  candidates.sort((a,b)=>a.order-b.order);
  let count=0;
  for (const {a,b,wood} of candidates) {
    if (count>=1250) break;
    const k=key(a,b);
    if (cells.has(k)) continue;
    const mix=spec.mix[wood?'wood':'grass'];
    const species=mix[Math.floor(random()*mix.length)];
    if (plant(species,a,b,(wood?1.42:1.08)+random()*.72,Infinity,random)) {
      cells.add(k);
      count++;
    }
  }
  return count;
}
