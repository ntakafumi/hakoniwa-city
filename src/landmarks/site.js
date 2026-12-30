import {clipPolygonRect,pointInPolygon} from '../geo.js';
// A covered plaza may be marked as a generic building by a vector tile.
// Require both a location and the dimensions of its footprint. Never
// pick the tallest building beside an open-sided roof.
import {localFrame} from '../coordinates.js';
const placeOf=(scene,lat,lon)=>localFrame(scene.center)?.toLocal(lat,lon);

export function footprintAt(scene, info, record) {
  const at = placeOf(scene, record.lat, record.lon);
  if (!at || !Array.isArray(record.footprint)) return null;
  const [long, short, tolerance = 5] = record.footprint;
  if (!(long>0 && short>0 && tolerance>0)) return null;
  // For long footprints compare axes modulo 180 degrees. A circular or
  // nearly square building can select a different axis after tile rounding.
  const axis=(record.planAngle??record.facing)*Math.PI/180;
  const fits=(w,d)=>Math.abs(w-long)<Math.max(1.5,long*.12) &&
    Math.abs(d-short)<Math.max(1.5,short*.14);
  const matches=info.filter(({b,o})=>{
    if(b.style?.hide||Math.hypot(o.cx-at[0],o.cz-at[1])>=tolerance)return false;
    // An L-shaped cloister and a solid block can share a bounding box.
    // Confirm both arms and the open corner before clearing the footprint.
    if(record.outlineChecks?.some(([x,z,inside])=>
      !!pointInPolygon(at[0]+x,at[1]+z,b.rings)!==inside))return false;
    if(record.pivot==='survey'&&Number.isFinite(axis)){
      // A rear apse can rotate the minimum-area box away from the principal
      // facade. Compare spans in the surveyed axes, not that box's axes.
      const c=-Math.cos(axis),s=Math.sin(axis);
      let left=Infinity,right=-Infinity,far=Infinity,near=-Infinity;
      for(const [x,z] of b.rings[0]){
        const u=(x-at[0])*c-(z-at[1])*s,v=(x-at[0])*s+(z-at[1])*c;
        left=Math.min(left,u);right=Math.max(right,u);
        far=Math.min(far,v);near=Math.max(near,v);
      }
      return left<0&&right>0&&far<0&&near>0&&fits(right-left,near-far);
    }
    return (long/short<1.15 || !Number.isFinite(axis) ||
      Math.abs(o.ux*Math.sin(axis)-o.uz*Math.cos(axis))<.18) && fits(o.long,o.short);
  });
  return matches.length===1 ? matches[0] : null;
}

export function siteMatch(scene,info,record) {
  if(record.matchPlan!==true)return null;
  const at=placeOf(scene,record.lat,record.lon);
  if(!at || Math.max(Math.abs(at[0]),Math.abs(at[1]))>scene.size/2-10)return null;
  // The island stage is in tidal water. Incomplete or inland data
  // should never create a floating platform over an ordinary street.
  if(record.marine&&!scene.water?.some(w=>w.kind==='ocean'&&pointInPolygon(...at,w.rings)))return null;
  const anchor=footprintAt(scene,info,record);
  if(!anchor)return null;
  const parts=joinedParts(scene,info,record);
  if(!parts||parts.includes(anchor))return null;
  // The same match controls geometry, access and approach selection.
  // A partial building along a cut tile must keep its original treatment.
  for(const q of [anchor,...parts]) {
    if(q.b.rings[0].some(([x,z])=>Math.max(Math.abs(x),Math.abs(z))>=scene.size/2-.04))return null;
  }
  return {anchor,parts,origin:record.pivot==='survey'?at:[anchor.o.cx,anchor.o.cz]};
}

function joinedParts(scene,info,m){
  if(!m.parts?.length)return [];
  if(!Array.isArray(m.parts))return null;
  const parts=m.parts.map(part=>footprintAt(scene,info,part));
  return parts.every(Boolean)&&new Set(parts).size===parts.length?parts:null;
}

// The same gate can be encoded as a large outline and one or more
// touching pieces, all with the height of the original structure. Use
// identical membership for the terrain cut, geometry and GIS association.
export function offshoreParts(scene,info,m){
  const p=placeOf(scene,m.lat,m.lon);
  if(!p||Math.max(Math.abs(p[0]),Math.abs(p[1]))>scene.size*.5-10)return null;
  const water=scene.water?.find(w=>w.kind==='ocean'&&pointInPolygon(...p,w.rings));
  if(!water)return null;
  const limit=m.span/2+2.8,t=(m.facing||0)*Math.PI/180,c=Math.cos(t),s=Math.sin(t);
  const pieces=info.filter(({b,o})=>{
    if(!o||Math.hypot(o.cx-p[0],o.cz-p[1])>limit||b.style?.hide||!b.rings?.[0]?.length)return false;
    return b.rings[0].every(([x,z])=>Math.abs((x-p[0])*c+(z-p[1])*s)<=limit&&
      Math.abs((x-p[0])*s-(z-p[1])*c)<m.span*.36&&pointInPolygon(x,z,water.rings));
  });
  const anchor=pieces.filter(q=>Math.hypot(q.o.cx-p[0],q.o.cz-p[1])<2.7&&
    q.o.long>m.span*.62&&q.o.long<m.span*1.14&&Math.abs(q.o.ux*s-q.o.uz*c)<.24);
  if(anchor.length!==1)return [];
  const group=[anchor[0]];
  const match=q=>Number.isFinite(q.b.height)&&Math.abs(q.b.height-m.height)<1.6&&
    Math.abs(group[0].b.height-q.b.height)<.55;
  for(const a of group)for(const q of pieces){
    if(group.includes(q)||!match(q)||q.o.long>m.span*.42)continue;
    if(a.b.rings[0].some(([x,z])=>q.b.rings[0].some(([u,v])=>Math.hypot(x-u,z-v)<.42)))group.push(q);
  }
  return group;
}

export function publicRoofs(scene, info, entries) {
  const roofs=new Map();
  for(const q of info)if(q.b.roofOnly && !q.b.style?.hide)
    roofs.set(q.b,{source:'osm',height:q.b.known?q.b.height:4.25});
  for(const m of entries) {
    if(m.overSea){
      for(const q of offshoreParts(scene,info,m)||[])
        roofs.set(q.b,{source:'offshore',id:m.id,height:m.height});
      continue;
    }
    if(m.matchPlan!==true || (!m.walkUnder && !m.shelters))continue;
    const at=placeOf(scene,m.lat,m.lon);
    if(!at || Math.max(Math.abs(at[0]),Math.abs(at[1]))>scene.size/2+100)continue;
    if(!siteMatch(scene,info,m))continue;
    for(const part of [m,...(m.shelters||[])]){
      if(!part.walkUnder)continue;
      const q=footprintAt(scene,info,part);
      if(q)roofs.set(q.b,{source:m.marine?'marine':'catalogue',id:part.id,way:part.way,height:part.height||4.25,pave:part.pave??m.pave??true});
    }
  }
  return roofs;
}

// The roof polygon may project beyond the doors. Transform to frontage
// coordinates, clip only the occupied part, and keep the original polygon
// in the source scene. Streets and water are drawn over the court.
export function entrances(scene,info,entries) {
  const footprints=new Map(),courts=[],axes=[];
  for(const m of entries){
    if(m.matchPlan!==true || !(m.frontWall || m.forecourtSize || m.sightline))continue;
    const found=siteMatch(scene,info,m);
    if(!found)continue;
    const {anchor:q,parts}=found;
    const a=m.facing*Math.PI/180,c=-Math.cos(a),s=Math.sin(a),[x,z]=found.origin;
    const local=([u,v])=>[(u-x)*c-(v-z)*s,(u-x)*s+(v-z)*c];
    const world=([u,v])=>[x+c*u+s*v,z-s*u+c*v];
    for(let i=0;i<parts.length;i++){
      const width=m.parts[i].clearSpan;
      if(!width)continue;
      const part=parts[i].b, rings=part.rings.map(r=>r.map(local));
      const split=[[-2000,-width/2],[width/2,2000]].map(([low,high])=>
        clipPolygonRect(rings,low,-2000,high,2000)).filter(p=>p?.length);
      if(split.length===2)footprints.set(part,split.map(r=>({...part,rings:r.map(t=>t.map(world))})));
    }
    if(m.frontWall){
      const rings=clipPolygonRect(q.b.rings.map(r=>r.map(local)),-2000,-2000,2000,m.frontWall);
      if(rings?.length)footprints.set(q.b,{...q.b,rings:rings.map(r=>r.map(world))});
    }
    if(m.forecourtSize) {
      const [width,near,far,finish]=m.forecourtSize,r=width/2;
      courts.push({kind:'plaza',finish,rings:[[[-r,near],[r,near],[r,far],[-r,far]].map(world)]});
    }
    if(m.sightline){
      const [half,near,far]=m.sightline;
      axes.push((px,pz)=>{
        const u=(px-x)*c-(pz-z)*s,v=(px-x)*s+(pz-z)*c;
        return Math.abs(u)<half && v>=near&&v<far;
      });
    }
  }
  return {footprints,courts,clear:axes.length?(x,z)=>axes.some(hit=>hit(x,z)):null};
}
