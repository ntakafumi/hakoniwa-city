import { C } from './surface.js';

// Intersect each mapped crossing axis with the actual rendered roadway.
// A traffic island splits the band. Never extend the stripe onto a sidewalk.
export function mappedCrossings(scene,surface){
  const bands=[],half=scene.size/2;
  const unmarked=(scene.osm?.nodes||[]).filter(n=>n.kind==='crossing'&&n.unmarked);
  const car=(x,z)=>{
    if(Math.max(Math.abs(x),Math.abs(z))>=half||surface.wet.at(x,z)||surface.deck.at(x,z))return false;
    const c=surface.grid.at(x,z);
    return c>=C.ALLEY&&c<=C.ARTERIAL;
  };
  for(const w of scene.osm?.ways||[]){
    if(w.crosswalk!=='marked'||w.bridge||w.layer||!w.points?.length)continue;
    const [x,z]=w.points[0],[u,v]=w.points.at(-1);
    const len=Math.hypot(u-x,v-z);
    if(!(len>2&&len<70))continue;
    const dx=(u-x)/len,dz=(v-z)/len;
    if(w.points.some(([a,b])=>Math.abs((a-x)*dz-(b-z)*dx)>1.5))continue;
    let start=null;
    for(let t=0;t<=len+.26;t+=.25){
      const px=x+t*dx,pz=z+t*dz;
      if(t<=len&&car(px,pz)){
        start??=t;
        continue;
      }
      if(start==null)continue;
      const a=start+.12,b=t-.37;
      start=null;
      if(b-a<2.25)continue;
      const mx=x+(a+b)*.5*dx,mz=z+(a+b)*.5*dz;
      if(unmarked.some(n=>Math.hypot(n.x-mx,n.z-mz)<2))continue;
      if(![-1,1].every(k=>car(mx+k*dz,mz-k*dx)))continue;
      bands.push([x+a*dx,z+a*dz,x+b*dx,z+b*dz]);
    }
  }
  return {bands,unmarked};
}
