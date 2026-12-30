import {localFrame} from './coordinates.js';
import {pavingCells} from './taito-paving-data.js';

// INTR2 is a demonstration model. Use it only to suggest finishes on
// existing footways. It must never alter walking surfaces or road widths.
export const finishes=[null,['#b4b1a7',1.64],['#b09c88',1.46],['#a59e91',1.78],
  ['#9b9190',1.36],['#a29480',1.54],['#a7a49d',1.85],['#b2aba2',1.94],['#938e88',1.52]];
export function pavementHints(scene){
  const frame=localFrame(scene.center),half=scene.size/2;
  if(!frame||!(half>0))return null;
  const [cx,cz]=frame.toLocal(35.714,139.786);
  if(Math.abs(cx)>half+1800||Math.abs(cz)>half+1300)return null;
  const cells=new Map(),key=(x,z)=>Math.floor(x/6)+','+Math.floor(z/6);
  for(let i=0;i<pavingCells.length;i+=3){
    const [x,z]=frame.toLocal(35.7+pavingCells[i]/20000,139.7+pavingCells[i+1]/16000);
    if(Math.max(Math.abs(x),Math.abs(z))>half+6)continue;
    const k=key(x,z);
    if(!cells.has(k))cells.set(k,[]);
    cells.get(k).push([x,z,pavingCells[i+2]]);
  }
  if(!cells.size)return null;
  const result=new Map();
  for(const r of scene.roads){
    const path=r.kind==='footpath'||r.kind==='promenade';
    if(r.bridge||r.layer||r.tram||(!path&&!(r.sidewalk>=1.2)))continue;
    for(const side of path?[0]:[-1,1]){
      const bins=new Uint16Array(finishes.length);
      let total=0;
      for(let i=1;i<r.points.length;i++){
        const [x,z]=r.points[i-1],dx=r.points[i][0]-x,dz=r.points[i][1]-z,L=Math.hypot(dx,dz);
        if(L<.1)continue;
        const n=Math.ceil(L/4),offset=side*(r.width+(r.sidewalk||0))*.5/L;
        for(let j=0;j<n;j++){
          const u=x+dx*(j+.5)/n-dz*offset,v=z+dz*(j+.5)/n+dx*offset;
          let best=25,k=0;
          for(let a=-6;a<=6;a+=6)for(let b=-6;b<=6;b+=6)
            for(const [px,pz,id] of cells.get(key(u+a,v+b))||[]){
              const d=(u-px)**2+(v-pz)**2;
              if(d<best){best=d;k=id;}
            }
          total++;bins[k]++;
        }
      }
      const count=Math.max(...bins.subarray(1));
      if(count<2||count<=.5*total)continue;
      if(!result.has(r))result.set(r,[]);
      result.get(r).push([side,bins.indexOf(count,1)]);
    }
  }
  return result.size?result:null;
}
