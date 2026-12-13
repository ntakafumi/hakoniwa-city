import { C } from './surface.js';
import { hash2 } from './geo.js';

// POIs locate facilities, not individual stands. Keep the inferred row close
// to its point and reserve an aisle for taking a bicycle out of the rack.
export function cycleSites(scene,surface,clear,entries=[]) {
  const sites=[];
  const walkable=new Set([C.LOT,C.SIDEWALK,C.PLAZA,C.FOOTPATH,C.PROMENADE]);
  for(const poi of scene.pois||[]){
    const {x,z}=poi, rental=poi.class==='bicycle_rental';
    if(!rental&&poi.class!=='bicycle_parking')continue;
    if(!Number.isFinite(x)||!Number.isFinite(z)||!walkable.has(surface.classAt(x,z)))continue;
    if(sites.some(q=>Math.hypot(q.x-x,q.z-z)<4.5))continue;
    let best=null;
    for(let k=0;k<12;k++){
      const rot=k*Math.PI/6,c=Math.cos(rot),s=Math.sin(rot);
      for(const offset of [0,.85,-.85,1.65,-1.65]){
        const cx=x+offset*s,cz=z+offset*c;
        let left=0,right=0;
        function fits(slot){
          const a=slot*.78,bx=cx+a*c,bz=cz-a*s,level=surface.heightAt(bx,bz);
          if(entries.some(e=>Math.hypot(bx-e[0],bz-e[1])<2.25))return false;
          for(const d of [0,.52,.99,-.52,-.98,-1.45,-1.95,-2.45]){
            for(const u of [-.32,0,.32]){
              const px=bx+d*s+u*c,pz=bz+d*c-u*s,cls=surface.classAt(px,pz);
              if(d< -1 ? !walkable.has(cls) : cls!==C.LOT) return false;
              if(!clear(px,pz)||surface.wet.at(px,pz)||Math.abs(surface.heightAt(px,pz)-level)>.11)return false;
              // Aisles may overlap one another, but never another row.
              if(sites.some(q=>q.slots.some(t=>{
                const dx=px-t.x,dz=pz-t.z;
                if(Math.abs(dx)>3||Math.abs(dz)>3)return false;
                const along=dx*Math.cos(t.rot)-dz*Math.sin(t.rot);
                const depth=dx*Math.sin(t.rot)+dz*Math.cos(t.rot);
                return Math.abs(along)<.53 && depth<1.14 && depth>(d< -1 ? -1.14 : -2.6);
              })))return false;
            }
          }
          return true;
        }
        if(!fits(0))continue;
        const limit=rental?2:3;
        while(left<limit&&fits(-left-1))left++;
        while(right<limit&&fits(right+1))right++;
        const n=left+right+1;
        if(n<2)continue;
        const score=n-.5*Math.abs(offset)-.18*Math.abs(left-right);
        if(best&&score<=best.score)continue;
        const slots=[];
        for(let i=-left;i<=right;i++){
          const xx=cx+i*.78*c,zz=cz-i*.78*s;
          slots.push({x:xx,z:zz,y:surface.heightAt(xx,zz),rot});
        }
        best={x,z,rental,score,slots};
      }
    }
    if(!best)continue;
    const seed=hash2(x,z);
    best.slots.forEach((slot,i)=>{
      slot.occupied=i===0 || (i!==seed%best.slots.length && hash2(seed,i)%6!==0);
      slot.tint=rental?'#bd4030':['#5b646a','#8e3435','#325968','#b5b6ae','#393837','#647969'][hash2(i,seed)%6];
    });
    sites.push(best);
  }
  return sites;
}
