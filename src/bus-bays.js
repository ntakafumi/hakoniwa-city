import { distToPolyline } from './geo.js';

// Stops on two sides of a normal street are not a terminal. Require a
// station or a marked terminal plus a spread of distinct boarding points.
export function busBays(scene){
  const nodes=scene.osm?.nodes||[],pois=scene.pois||[];
  const stops=[],hubs=[],terminals=[];
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const lanes=(scene.osm?.ways||[]).filter(w=>w.busOnly&&w.points?.length>1&&!w.bridge&&!w.layer);
  for(const p of [...nodes,...pois]){
    if(p.kind==='bus_station'||p.subclass==='bus_station'||p.class==='bus_station')terminals.push(p);
    else if(['station','station_entrance'].includes(p.kind)||['railway_station','train_station'].includes(p.class)||
      (p.class==='railway'&&p.subclass==='station'))hubs.push(p);
    else if(p.kind==='bus_stop'||p.class==='bus'){
      if(!stops.some(q=>distance(q,p)<4))stops.push(p);
    }
  }
  const bays=stops.filter(p=>{
    if(terminals.some(t=>distance(p,t)<48))return true;
    if(!hubs.some(h=>distance(p,h)<120))return false;
    const near=stops.filter(q=>distance(p,q)<66);
    return near.some(a=>near.some(b=>Math.abs((a.x-p.x)*(b.z-p.z)-(a.z-p.z)*(b.x-p.x))>260));
  });
  const exclude=(x,z)=>terminals.some(t=>Math.hypot(t.x-x,t.z-z)<39)||
    bays.some(p=>Math.hypot(p.x-x,p.z-z)<31)||lanes.some(l=>distToPolyline(x,z,l.points)<10);
  return {bays,exclude,stops};
}
