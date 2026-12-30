import {walkPolyline} from './geo.js';

// Estimate a cross section only when a same-level railway follows the road
// for a substantial distance. Do not shift mapped centrelines. Segment
// buckets avoid a road-by-track scan in large station yards.
export function fitTracksideRoads(roads){
  const lookup=new Map(), bin=a=>Math.floor(a/32), key=(i,j)=>65536*i+j;
  for(const r of roads){
    if(r.kind!=='rail'||r.bridge||r.tram)continue;
    for(let n=1;n<r.points.length;n++){
      const [x,z]=r.points[n-1],[u,v]=r.points[n];
      const l=Math.hypot(u-x,v-z);
      if(l<.1)continue;
      const dx=(u-x)/l,dz=(v-z)/l, segment={x,z,l,dx,dz};
      // A traversed bucket and its immediate neighbours cover any normal
      // carriageway and station verge. Cap work on malformed input.
      const steps=Math.min(1024,Math.ceil(l/15));
      for(let k=0;k<=steps;k++){
        const a=bin(x+(u-x)*k/steps), b=bin(z+(v-z)*k/steps);
        for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
          const id=key(i,j);
          if(!lookup.has(id))lookup.set(id,new Set());
          lookup.get(id).add(segment);
        }
      }
    }
  }
  if(!lookup.size)return;
  for(const road of roads){
    if(!road.sidewalk || !['arterial','street'].includes(road.kind) ||
       road.widthSource || road.bridge || road.tram || road.busOnly)continue;
    const need=road.width*.5+road.sidewalk+3.3;
    const gaps=[[],[]], samples=walkPolyline(road.points,4,2);
    if(samples.length<6)continue;
    for(const [x,z,a,b] of samples){
      let left=Infinity,right=Infinity;
      const segments=lookup.get(key(bin(x),bin(z)));
      if(!segments)continue;
      for(const t of segments){
        const u=x-t.x,v=z-t.z, along=u*t.dx+v*t.dz;
        if(along<-.5||along>t.l+.5||Math.abs(a*t.dx+b*t.dz)<.973)continue;
        const gap=Math.abs(u*t.dz-v*t.dx);
        if(gap<5.8||gap>=need)continue;
        if(u*b-v*a<0)left=Math.min(left,gap);else right=Math.min(right,gap);
      }
      if(Number.isFinite(left))gaps[0].push(left);
      if(Number.isFinite(right))gaps[1].push(right);
    }
    const group=gaps[0].length>=gaps[1].length?gaps[0]:gaps[1];
    if(group.length<Math.max(6,samples.length*.36))continue;
    group.sort((a,b)=>a-b);
    const gap=group[Math.floor((group.length-1)*.22)];
    const clear=gap-3.3;
    const min=road.oneway?3.4:Math.max(5.7,Math.min(road.width,(road.laneCount||0)*2.85));
    const target=Math.min(road.sidewalk,2.48);
    const width=Math.min(road.width,Math.max(min,Math.floor(20*(clear-target))/10));
    const side=Math.max(1.15,Math.floor(10*(clear-width*.5))/10);
    if(width<road.width||side<road.sidewalk){
      road.width=width;
      road.sidewalk=Math.min(road.sidewalk,side);
      road.widthSource='rail-clearance';
    }
  }
}
