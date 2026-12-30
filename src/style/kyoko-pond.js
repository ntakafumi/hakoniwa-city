import {localFrame} from '../coordinates.js';
import {fillPolygon,Grid,pointInPolygon,polygonArea} from '../geo.js';

// Kyoko-chi (OSM relation 1407006, 2026-12-26). No shape is reconstructed:
// identify the complete mapped pond by its location, footprint scale and five
// islands. If the map is clipped, incomplete or ambiguous, keep ordinary water.
// The style mask uses exactly those input rings, including the island holes.
export function kyokoPond(scene){
  const frame=localFrame(scene.center);
  const hall=frame?.toLocal(35.0395179,135.7284537),seed=frame?.toLocal(35.03929,135.72867);
  if(!hall||!seed||Math.max(...hall.map(Math.abs))>scene.size/2-90)return null;
  const hits=(scene.water||[]).filter(w=>{
    if(w.kind!=='pond'||w.rings?.length!==6||!pointInPolygon(...seed,w.rings))return false;
    const a=polygonArea(w.rings); if(a<5500||a>7300)return false;
    const r=w.rings[0],xs=r.map(q=>q[0]-hall[0]),zs=r.map(q=>q[1]-hall[1]);
    return Math.abs(Math.min(...xs)+68)<8&&Math.abs(Math.max(...xs)-45)<8&&
      Math.abs(Math.min(...zs)+14)<8&&Math.abs(Math.max(...zs)-82)<8;
  });
  return hits.length===1?hits[0]:null;
}

export function kyokoMask(scene,wet){
  const p=kyokoPond(scene);if(!p)return null;
  const grid=new Grid(wet.size,wet.cell);
  if(grid.n!==wet.n)return null;
  fillPolygon(grid,p.rings,255);
  // Gate the polygon by the actual wet cells. Do not turn a building,
  // a crossing or an island into water or change the collision grid.
  for(let i=0;i<grid.data.length;i++)if(!wet.data[i])grid.data[i]=0;
  return grid.data;
}
