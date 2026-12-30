// An ocean tile follows one datum. A DEM sample on a tidal flat, roof or
// sea wall is not a measurement of local sea level. Never use this rule
// for river, lake, reservoir or stream polygons.
import {Grid,fillPolygon,distToPolyline,polylineLength,pointInPolygon} from './geo.js';

export function oceanDatum(scene,water,grid,n,step,half,wetV,level,drop) {
  if(!scene.terrain||!water.some(w=>w.kind==='ocean'))return;
  const mask=new Grid(scene.size,grid.cell);
  for(const w of water)if(w.kind==='ocean')fillPolygon(mask,w.rings,1);
  const edge=step*.46, ids=[], samples=[];
  const at=(x,z)=>Math.abs(x)<half&&Math.abs(z)<half&&mask.at(x,z);
  for(let r=0;r<n;r++){
    const z=r*step-half;
    for(let c=0;c<n;c++){
      const k=r*n+c;
      if(!wetV[k]||!Number.isFinite(level[k]))continue;
      const x=c*step-half;
      if(!(at(x,z)||at(x-edge,z-edge)||at(x+edge,z-edge)||at(x-edge,z+edge)||at(x+edge,z+edge)))continue;
      ids.push(k);
      if((ids.length&7)===1)samples.push(level[k]-drop);
    }
  }
  if(!ids.length)return;
  samples.sort((a,b)=>a-b);
  const low=samples[Math.floor(samples.length*.1)];
  const min=scene.terrain.minElevation;
  // GSI heights were normalised by subtracting the minimum in fetch.js.
  // Zero on that scale is a reference surface, not today's observed tide.
  const reliable=Number.isFinite(min)&&Math.abs(low+min)<4&&
    /GSI Japan|国土地理院/.test(scene.terrain.source||'');
  const y=reliable?-min:low;
  for(const i of ids)level[i]=y+drop;
  return {y,method:reliable?'gsi-zero':'coastal-low-quantile',vertices:ids.length};
}

// A vector tile may report a ford even when the OSM attribute query
// failed. Keep the original transport geometry for inspection. Only
// infer submersion for footpaths in an ocean polygon incident on a ford.
export function oceanFords(raw) {
  const hidden=new Set(),sea=(raw.water||[]).filter(w=>w.class==='ocean'&&w.rings?.[0]?.length>=3);
  if(!sea.length)return hidden;
  const inside=([x,z])=>sea.some(w=>pointInPolygon(x,z,w.rings));
  const paths=(raw.roads||[]).filter(r=>r.class==='path'&&(!r.subclass||r.subclass==='path')&&
    !r.bridge&&!(Number(r.layer)>0)&&(!r.brunnel||r.brunnel==='ford')&&r.points?.length>=2);
  const ends=[];
  for(const r of paths)if(r.brunnel==='ford'&&r.points.every(inside)){
    hidden.add(r);ends.push(r.points[0],r.points.at(-1));
  }
  if(!ends.length)return hidden;
  for(const r of paths){
    const a=r.points[0],b=r.points.at(-1);
    if(r.brunnel||!ends.some(([x,z])=>Math.min(Math.hypot(a[0]-x,a[1]-z),Math.hypot(b[0]-x,b[1]-z))<.35))continue;
    // A clipped shoreline endpoint can lie a metre outside the water.
    let length=0,wet=0;
    for(let i=1;i<r.points.length;i++){
      const [x,z]=r.points[i-1],[u,v]=r.points[i],L=Math.hypot(u-x,v-z),n=Math.min(90,Math.ceil(L/2));
      for(let k=0;k<n;k++){
        const t=(k+.5)/n;
        if(inside([x+t*(u-x),z+t*(v-z)]))wet+=L/n;
      }
      length+=L;
    }
    if(length>5&&wet/length>.94)hidden.add(r);
  }
  return hidden;
}

// Associate only overlapping geometry. Roads marked as a raised route,
// or with one point merely crossing a tidal path, remain separate.
export function tidalPaths(raw) {
  const out=new Map(),records=raw.osm?.tidalPaths;
  if(!Array.isArray(records)||!records.length||!raw.water?.some(w=>w.class==='ocean'))return out;
  const good=records.filter(g=>Number.isSafeInteger(g?.id)&&Array.isArray(g.points)&&
    g.points.length>=2&&g.points.length<1500&&g.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)));
  for(const road of raw.roads){
    if(!['path','footway','pedestrian','steps'].includes(road.class)||road.bridge||
       Number(road.layer)>0||(road.brunnel&&road.brunnel!=='ford')||road.points?.length<2)continue;
    const pts=road.points;
    if(!Array.isArray(pts)||polylineLength(pts)<2)continue;
    for(const g of good){
      if(!pts.every(([x,z])=>distToPolyline(x,z,g.points)<1.35))continue;
      const ok=pts.every(([x,z],i)=>{
        if(!i)return true;
        const [a,b]=pts[i-1];
        const count=Math.min(64,Math.ceil(Math.hypot(a-x,b-z)/3));
        for(let j=1;j<count;j++)
          if(distToPolyline(a+(x-a)*j/count,b+(z-b)*j/count,g.points)>1.35)return false;
        return true;
      });
      if(ok){out.set(road,g.id);break;}
    }
  }
  return out;
}
