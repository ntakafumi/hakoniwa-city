// Safely link a *recorded* OSM carriageway width to one existing vector-tile
// local road. Bounded to unambiguous ground-level minor vehicle roads.
// Never infer width from a near point, another road's lane count, or a crossing.
const LOCAL = new Set(['residential','unclassified','living_street']);
const TOL = 0.95, MIN = 8;
const explicit = x => typeof x === 'number' && Number.isFinite(x) && x >= 2.4 && x <= 12;
const disabled = x => x === true || /^(yes|true|1|building_passage)$/i.test(String(x));
const flat = r => Number(r.layer || 0) === 0 && !r.bridge && !r.brunnel &&
  !disabled(r.tunnel) && !disabled(r.covered) && !r.busOnly && !r.widthIneligible &&
  (!r.location || /^(ground|surface|outdoor|overground)$/.test(r.location));
const validPoints = r => Array.isArray(r.points) && r.points.length >= 2 &&
  r.points.every(p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1]));
const VEHICLE_ROADS = new Set(['motorway','trunk','primary','secondary','tertiary','minor','service']);
const VEHICLE_WAYS = new Set([...LOCAL,'motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link','tertiary','tertiary_link','service']);
const localRoad = r => r.class==='minor' && (!r.subclass||LOCAL.has(r.subclass)) && !r.service && flat(r) && validPoints(r);
const localWay = w => LOCAL.has(w.highway) && flat(w) && !w.steps && validPoints(w);
function geometry(points) {
  const segs=[],box=[Infinity,Infinity,-Infinity,-Infinity];
  let L=0;
  for(const p of points){box[0]=Math.min(box[0],p[0]);box[1]=Math.min(box[1],p[1]);box[2]=Math.max(box[2],p[0]);box[3]=Math.max(box[3],p[1]);}
  for(let i=1;i<points.length;i++){const [x,z]=points[i-1], [u,v]=points[i], len=Math.hypot(u-x,v-z);if(len>1e-6){segs.push({x,z,dx:(u-x)/len,dz:(v-z)/len,len,at:L});L+=len;}}
  return {L,segs,box};
}
const encloses = (a,b,t) => a[0]-t<=b[0]&&a[1]-t<=b[1]&&a[2]+t>=b[2]&&a[3]+t>=b[3];
function overlap(road,way){
  if(road.L<MIN||way.L<MIN||!encloses(way.box,road.box,TOL))return null;
  let first=null,last=null,along=0,maxDistance=0,previous=null;
  for(const a of road.segs){
    const count=Math.max(1,Math.ceil(a.len/1.5));
    for(let i=0;i<=count;i++){
      const t=i/count*a.len,x=a.x+a.dx*t,z=a.z+a.dz*t;
      let nearest=null;
      for(const b of way.segs){
        const dot=a.dx*b.dx+a.dz*b.dz;
        if(Math.abs(dot)<.87)continue;
        const u=(x-b.x)*b.dx+(z-b.z)*b.dz,run=Math.max(0,Math.min(b.len,u));
        const d=Math.hypot(x-b.x-run*b.dx,z-b.z-run*b.dz);
        if(!nearest||d<nearest.d)nearest={d,at:b.at+run,along:Math.sign(dot)};
      }
      if(!nearest||nearest.d>TOL||along&&along!==nearest.along)return null;
      along=nearest.along;
      if(previous!=null&&(nearest.at-previous)*along < -.30)return null;
      previous=nearest.at;
      first??=nearest.at;last=nearest.at;maxDistance=Math.max(maxDistance,nearest.d);
    }
  }
  const covered=(last-first)*along;
  if(covered<road.L*.88||covered>road.L*1.12||covered<MIN*.88)return null;
  return {along,maxDistance,projectedLengthRatio:covered/road.L,range:[Math.min(first,last),Math.max(first,last)]};
}
const direction = v => v===true||v===1||v==='1'||v==='yes'?1:v===-1||v==='-1'?-1:
  v===false||v===0||v==='0'||v==='no'?0:null;
export function matchRoadWidths(roads,ways){
  // Return results keyed by input object; do not mutate the raw source network.
  const out=new Map(), local=roads.filter(r=>VEHICLE_ROADS.has(r.class)&&flat(r)&&validPoints(r)).map(r=>({r,g:geometry(r.points)}));
  const records=ways.filter(w=>VEHICLE_WAYS.has(w.highway)&&flat(w)&&validPoints(w)).map(w=>({w,g:geometry(w.points)}));
  const tagged=records.filter(({w})=>localWay(w)&&explicit(w.width)&&Number.isSafeInteger(w.id));
  if(!tagged.length)return out;
  const byWay=new Map(),candidates=[];
  for(const {r,g} of local){
    const hits=tagged.flatMap(({w,g:wg})=>{const hit=overlap(g,wg);return hit?[{w,hit}]:[];});
    if(!hits.length)continue;
    // Keep reverse association even for roads that have their own width or
    // conflicting directions: overlapping parallel/duplicated roads are ambiguous.
    for(const {w,hit} of hits){if(!byWay.has(w.id))byWay.set(w.id,[]);byWay.get(w.id).push({r,range:hit.range});}
    if(!localRoad(r)||r.width!=null||hits.length!==1)continue;
    const {w,hit}=hits[0];
    // Do not apply a narrow/walking access width to explicitly multiple
    // traffic lanes. Leave the existing road and lane rules alone.
    const laneCount=Math.max(Number(r.lanes)||0,Number(w.lanes)||0,
      (Number(w.lanesForward)||0)+(Number(w.lanesBackward)||0));
    if(laneCount>1 && w.width<laneCount*2.2)continue;
    if(direction(r.oneway)==null||direction(w.oneway)==null||direction(r.oneway)!==direction(w.oneway)*hit.along)continue;
    if(records.some(({w:other,g:og})=>other!==w&&overlap(g,og)))continue;
    candidates.push({r,w,hit});
  }
  for(const {r,w,hit} of candidates){
    const competing=byWay.get(w.id).some(q=>q.r!==r&&Math.min(hit.range[1],q.range[1])-Math.max(hit.range[0],q.range[0])>1);
    if(!competing)out.set(r,{width:w.width,way:w.id,maxDistance:Math.round(hit.maxDistance*100)/100,
      projectedLengthRatio:Math.round(hit.projectedLengthRatio*1000)/1000,along:hit.along});
  }
  return out;
}

// Observations remain entirely separate from the painted network. The
// strict source-to-tile association must also identify one exact existing
// scene polyline; no geometry/road array/source network mutation.
export function observedRoadWidths(raw,roads){
  const hits=matchRoadWidths(raw.roads||[],raw.osm?.ways||[]);
  if(!hits.size)return [];
  const key=points=>JSON.stringify(points),candidates=new Map();
  roads.forEach((r,i)=>{if(r.kind==='lane'&&!r.bridge&&!r.busOnly){
    const k=key(r.points);if(!candidates.has(k))candidates.set(k,[]);candidates.get(k).push(i);
  }});
  const out=[];
  for(const [r,m] of hits){
    const indices=candidates.get(key(r.points))||[];
    if(indices.length!==1)continue;
    const roadIndex=indices[0],rendered=roads[roadIndex];
    if(rendered.widthSource==='map')continue;
    const delta=m.width-rendered.width;
    out.push({roadIndex,observedWidth:m.width,renderedWidth:rendered.width,unit:'m',source:'osm',
      method:'width-tag-centerline-association',status:'recorded',validation:'tag-recorded-not-field-verified',
      centerlineKey:key(rendered.points),
      way:m.way,reference:'https://www.openstreetmap.org/way/'+m.way,
      maxCenterlineDistance:m.maxDistance,coverage:'whole-local-segment-sampled',projectedLengthRatio:m.projectedLengthRatio,
      grade:'reported-ground-layer-0',direction:m.along===1?'along':'reverse',
      disposition:Math.abs(delta)<.01?'agrees-with-rendered-width':delta>0?'tag-wider-clearance-unverified':'tag-narrower-not-applied',
      ...(raw.osm?.fetched?{fetched:raw.osm.fetched}:{})});
  }
  return out.sort((a,b)=>a.roadIndex-b.roadIndex);
}

// Edited scene specs can reorder/change roads. Do not attach stale index
// observations to the wrong road, or call the rendered width a measurement.
export function validObservedRoadWidths(scene){
  if(!Array.isArray(scene.roadWidthEvidence))return [];
  return scene.roadWidthEvidence.filter(o=>{
    const r=scene.roads?.[o?.roadIndex];
    return r && r.kind==='lane' && !r.bridge && !r.busOnly && o.source==='osm' &&
      r.width===o.renderedWidth && Number.isSafeInteger(o.way) && explicit(o.observedWidth) &&
      o.centerlineKey===JSON.stringify(r.points);
  });
}
