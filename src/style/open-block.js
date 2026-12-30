import { C } from '../surface.js';
import { hash2 } from '../geo.js';

// Appearance only. Grow strips away from the edges of paved walks into
// unclassified ground. A road, yard, survey or change in grade stops a strip.
export function openBlocks(scene,s,paths,density,evidence) {
  const plots=[],half=scene.size/2;
  for(const [r,mat] of paths){
    if(mat!=='paving'||!r.width||r.bridge||r.tunnel||r.layer||r.kind==='steps')continue;
    for(let i=1;i<r.points.length;i++){
      const [x,z]=r.points[i-1],[a,b]=r.points[i],length=Math.hypot(a-x,b-z);
      if(length<16)continue;
      const dx=(a-x)/length,dz=(b-z)/length;
      for(const side of [-1,1]){
        const nx=-dz*side,nz=dx*side,off=r.width/2;
        const strips=[];
        for(let u=1;u<length-1;u++){
          const cx=x+dx*u,cz=z+dz*u;
          let h=s.heightAt(cx,cz),depth=0,finish=0;
          if(density(cx,cz)>.68&&[C.FOOTPATH,C.PROMENADE].includes(s.classAt(cx,cz))){
            for(let v=.5;v<=25;v++){
              const px=cx+nx*(off+v),pz=cz+nz*(off+v),y=s.heightAt(px,pz);
              if(Math.max(Math.abs(px),Math.abs(pz))>=half||s.classAt(px,pz)!==C.LOT||
                 Math.abs(y-h)>.10||s.wet.at(px,pz)||s.deck.at(px,pz)||s.railAt(px,pz)||
                 s.underViaduct?.(px,pz)||s.parkAt?.(px,pz)||s.cycleAt?.(px,pz)||
                 s.approachAt?.(px,pz)||s.landmarkWalk?.(px,pz)||s.forecourtAt?.(px,pz)||
                 s.rideAt?.(px,pz)||evidence(px,pz)||scene.clear?.some(p=>(p.x-px)**2+(p.z-pz)**2<p.r*p.r))break;
              h=y;depth++;
            }
            // A frontage opposite a building reads as a court. A deeper,
            // open interior has a planted setback and a paved path margin.
            if(depth>=7)finish=depth>=14?2:1;
          }
          strips.push({depth,finish});
        }
        for(let j=0;j<strips.length;){
          const start=j,kind=strips[j].finish;
          while(j<strips.length&&strips[j].finish===kind)j++;
          if(!kind||j-start<9)continue;
          const front=[],back=[],margin=[];
          for(let m=start;m<j;m++){
            const depth=Math.min(strips[m].depth,strips[Math.max(start,m-1)].depth,strips[Math.min(j-1,m+1)].depth)-.7;
            const point=v=>[x+(m+1)*dx+nx*(off+v),z+(m+1)*dz+nz*(off+v)];
            margin.push(point(0));front.push(point(kind===2?1.35:0));back.push(point(depth));
          }
          const ring=front.concat(back.reverse());
          const [cx,cz]=ring[0];
          plots.push({ring,kind,edge:kind===2?margin.concat(front.slice().reverse()):null,seed:hash2(cx,cz),cx,cz,range:j-start+28});
        }
      }
    }
  }
  return plots;
}
