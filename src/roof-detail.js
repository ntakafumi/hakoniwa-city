import { orientedBox } from './geo.js';

// Intersect each standing seam with the actual roof boundary. Alternating
// intersections also handle recesses, courtyards and diagonal edges.
export function stationSheet(batch,rings,y) {
  const {cx,cz,ux,uz,long,short}=orientedBox(rings[0]);
  if(short<1 || long<2)return;
  const outline=rings.map(r=>r.map(([x,z])=>[(x-cx)*ux+(z-cz)*uz,(z-cz)*ux-(x-cx)*uz]));
  const count=Math.min(150,Math.ceil(long/1.12));
  for(let j=1;j<count;j++){
    const u=long*(j/count-.5),cuts=[];
    for(const loop of outline)for(let i=0;i<loop.length;i++){
      const [a,c]=loop[i],[b,d]=loop[(i+1)%loop.length];
      if((a>u)!==(b>u))cuts.push(c+(d-c)*(u-a)/(b-a));
    }
    cuts.sort((a,b)=>a-b);
    for(let k=1;k<cuts.length;k+=2){
      const v=(cuts[k]+cuts[k-1])*.5,l=(cuts[k]-cuts[k-1])*.5-.09;
      if(l<.2)continue;
      batch.box(j%6?'c|#727c82':'c|#626e75',cx+ux*u-uz*v,y+.034,cz+uz*u+ux*v,ux,uz,.027,.037,l);
    }
  }
}

// Detail the existing condenser rather than placing another unit beside it.
export function fanDeck(fine,x,y,z,dx,dz) {
  fine.prism('c|#626a6c',x,y+1.068,y+1.103,z,.334,12);
  fine.prism('c|#22292c',x,y+1.103,y+1.11,z,.296,12);
  fine.prism('c|#949c9c',x,y+1.11,y+1.123,z,.084,8);
  for(let i=-2;i<=2;i++){
    const t=i*.102;
    fine.box('c|#82898b',x-dz*t,y+1.126,z+dx*t,dx,dz,Math.sqrt(.098-t*t),.009,.009);
  }
  for(const s of [-1,1]){
    fine.box('c|#8c9494',x+s*dx*.43,y+1.078,z+s*dz*.43,dx,dz,.018,.015,.397);
    fine.box('c|#737979',x+s*dx*.41,y+.08,z+s*dz*.41,dx,dz,.085,.08,.46);
  }
}

// Attach the fittings to the stair head's door and side wall in roof coordinates.
export function stairDetail(fine,x,y,z,dx,dz){
  const put=(k,u,v,h,a,b,c)=>fine.box(k,x+u*dx+v*dz,y+h,z+u*dz-v*dx,dx,dz,a,b,c);
  const trim='c|#515b60',cap='c|#b2baba';
  for(const s of [-1,1])put(trim,.6+s*.46,-1.34,1,.032,1,.036);
  put(trim,.6,-1.34,2.03,.49,.035,.036);
  put(cap,.6,-1.57,2.21,.72,.046,.31);
  put(trim,.6,-1.59,.09,.61,.09,.28);
  put(cap,.29,-1.374,1.02,.093,.022,.036);
  put(trim,-.83,-1.317,1.78,.43,.31,.033);
  for(let j=0;j<6;j++)put(cap,-.83,-1.37,1.54+j*.091,.409,.018,.052);
  put('c|#828986',0,0,2.843,1.73,.014,1.33);
  for(const side of [-1,1]){
    put(trim,side*1.82,0,2.88,.035,.055,1.46);
    put(trim,0,side*1.41,2.88,1.82,.055,.035);
  }
}
