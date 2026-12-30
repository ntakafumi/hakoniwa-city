// A cautious fallback only for ordinary buildings without any recorded height
// or storeys. Same-use, similar footprint neighbours measured by PLATEAU can
// be more representative of the block than the random preset floor count.
// Height remains an estimate, and never becomes training data for another
// estimate. Negative evidence (no surveyed neighbours) changes nothing.
import { centroid, polygonArea } from './geo.js';

const ordinary = b => b.kind === 'house' || b.kind === 'shop';
const cell = 100, radius = 200, cap = 5, count = 7;
const key = (x,z) => x + ',' + z;
const point = b => {
  const [x,z] = centroid(b.rings[0]), area = polygonArea(b.rings);
  return { x,z,area };
};
const eligible = b => b.known === false && ordinary(b) && !b.heightSource && !b.heightMethod &&
  !b.levelsSource && !b.roofOnly && !b.roofPlanes?.length && !b.style && !b.minHeight &&
  !b.inPark && !b.precinctOffice && !b.hallUse && !b.mappedFields?.includes('levels');

export function estimateNeighborhoodHeights(buildings, preset) {
  const samples = new Map();
  buildings.forEach((b,i)=>{
    if (!ordinary(b) || b.known!==true || b.heightSource!=='plateau' || !b.plateauId ||
        !Number.isFinite(b.height) || b.height<2.2 || b.minHeight || b.roofOnly || b.inPark) return;
    const p=point(b);
    if (!(p.area>0) || !Number.isFinite(p.x) || !Number.isFinite(p.z)) return;
    const k=key(Math.floor(p.x/cell),Math.floor(p.z/cell));
    const rows=samples.get(k)||[];
    rows.push({...p,i,height:b.height,kind:b.kind,id:b.plateauId});
    samples.set(k,rows);
  });
  if (!samples.size) return buildings;
  return buildings.map(b=>{
    if (!eligible(b) || !Number.isFinite(b.height) || b.height<2.2 || !preset.kinds[b.kind]) return b;
    const p=point(b), {x,z,area}=p;
    if (!(area>0) || !Number.isFinite(x) || !Number.isFinite(z)) return b;
    const candidates=[];
    for(let ix=Math.floor((x-radius)/cell);ix<=Math.floor((x+radius)/cell);ix++)
      for(let iz=Math.floor((z-radius)/cell);iz<=Math.floor((z+radius)/cell);iz++)
        for(const s of samples.get(key(ix,iz))||[]){
          if(s.kind!==b.kind || s.area<area/2 || s.area>area*2 || s.id===b.plateauId) continue;
          const d=Math.hypot(s.x-x,s.z-z);
          if(d<=radius) candidates.push({...s,d});
        }
    candidates.sort((a,c)=>a.d-c.d||a.i-c.i);
    const unique=[],seen=new Set();
    for(const s of candidates){
      if(seen.has(s.id)) continue;
      seen.add(s.id);unique.push(s);
      if(unique.length===count) break;
    }
    if(unique.length<3) return b;
    const heights=unique.map(s=>s.height).sort((a,c)=>a-c), n=heights.length-1;
    const median=(heights[Math.floor(n/2)]+heights[Math.ceil(n/2)])/2;
    const height=Math.max(2.2,b.height-cap,Math.min(b.height+cap,Math.round(median*10)/10));
    if(Math.abs(height-b.height)<.05)return b;
    const spec=preset.kinds[b.kind], floor=spec.floor, ground=spec.ground??floor;
    if(!(floor>0))return b;
    return {...b,height,levels:Math.max(1,Math.round((height-ground)/floor)+1),
      heightMethod:'neighbor-plateau-median-cap5m',
      heightEstimate:{reference:'plateau',sampleCount:unique.length,maxDistance:Math.round(unique.at(-1).d),median:Math.round(median*10)/10}};
  });
}
