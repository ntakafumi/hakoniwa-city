import { pointInPolygon, orientedBox } from './geo.js';

export function parkFootprints(raw) {
  return (raw.areas||[]).filter(a=>['theme_park','water_park','amusement_park'].includes(a.class)&&a.rings?.[0]?.length>=3)
    .map(({rings})=>rings);
}

export function parkContext(osm, polygons=[],pois=[]) {
  const parks = (osm?.parkAreas||[]).filter(p=>p.points?.length>=4).map(p=>[p.points]);
  const areas = (parks.length?parks:polygons).map(rings=>{
    let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
    for(const [x,z] of rings[0]){
      l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,z);b=Math.max(b,z);
    }
    return {l,r,t,b,rings};
  });
  const entries = [...(osm?.nodes||[]).filter(p=>p.kind==='station'||p.kind==='station_entrance'),
    ...pois.filter(p=>/^(railway_station|train_station|subway_entrance)$/.test(p.class) ||
      (p.class==='railway' && ['station','subway','halt'].includes(p.subclass)))];
  const contains=(x,z)=>areas.some(q=>x>=q.l&&x<=q.r&&z>=q.t&&z<=q.b&&pointInPolygon(x,z,q.rings));
  const nearStation=(x,z)=>entries.some(p=>(x-p.x)**2+(z-p.z)**2<(/entrance/.test(p.kind||p.class)?32:65)**2);
  return {contains,nearStation,rings:areas.map(q=>q.rings),exclude:(x,z)=>nearStation(x,z)||contains(x,z),hasParks:areas.length>0};
}

const rideTypes=new Set(['carousel','swing_carousel','drop_tower','pirate_ship','ferris_wheel','big_wheel']);
const positiveHeight = h=>typeof h==='string' && /^\d+(?:\.\d+)?\s*m?$/.test(h) && parseFloat(h)>=3 && parseFloat(h)<=200 ?
  parseFloat(h):null;
// Extract a point or a measured footprint. Do not guess what an "attraction"
// is from a brand name, a generic POI or a nearby building.
export function readRide(element,X,Z) {
  const t=element.tags;
  if(!t || !rideTypes.has(t.attraction) || ['underground','indoor'].includes(t.location) ||
     (t.indoor && t.indoor!=='no') || (t.tunnel && t.tunnel!=='no') || t.layer<0 || t.access==='private' ||
     t.construction || t.disused==='yes' || t.abandoned==='yes')return null;
  const kind=t.attraction==='big_wheel'?'ferris_wheel':t.attraction;
  const height=positiveHeight(t.height);
  const base={kind,id:element.id,source:element.type,...(height?{height}:{})};
  if(element.type==='node' && Number.isFinite(element.lat) && Number.isFinite(element.lon))
    return {...base,x:X(element.lon),z:Z(element.lat)};
  const geo=element.geometry;
  if(element.type!=='way'||!geo?.length||geo.length<3||geo.length>2048 ||
     !geo.every(p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon)))return null;
  const ring=geo.map(p=>[X(p.lon),Z(p.lat)]),b=orientedBox(ring);
  if(b.short<2 || b.long>200 || !pointInPolygon(b.cx,b.cz,[ring]))return null;
  return {...base,x:b.cx,z:b.cz,ux:b.ux,uz:b.uz,width:b.long,depth:b.short};
}

// A point and an outline often describe one object. Prefer the measured outline.
export function distinctRides(input) {
  const result=[];
  for (const p of [...input].sort((a,b)=>(b.width||0)-(a.width||0))) {
    if(!result.some(q=>q.kind===p.kind&&Math.hypot(p.x-q.x,p.z-q.z)<Math.max(3,(q.depth||0)*.48)))
      result.push(p);
  }
  return result;
}
