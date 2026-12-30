import {frame} from './construction.js';
import {stone,paint,red,metal,black,wood,pair} from './temple-joinery.js';

import {gatePlans} from './gate-plans.js';

export function buildMappedTorii(scene,surface,batch){
  const list=[];
  for(const g of gatePlans(scene)){
    if(surface.landmarkSites?.some(q=>q.id==='itsukushima-torii'&&Math.hypot(q.x-g.x,q.z-g.z)<15))continue;
    const f=frame(g,{scene,surface,batch,site:g}),{block,pole,rod}=f,w=g.span,h=g.height;
    const shinmei=g.way===1131143799;
    const r=Math.min(w*.054,h*.059),span=Math.min(w*.313,w*.5-r),v=h-.168*w;
    const gray=['stone','granite','concrete'].includes(g.material);
    const k=gray?stone:g.colour==='vermilion'?'port|vermilion':g.colour==='red'?paint:g.material==='wood'?wood:['steel','bronze'].includes(g.material)?metal:paint;
    const feet=pair.map(s=>f.xy(s*span,0));
    const clearance=Math.max(h*.717,Math.min(2.19,h-.201));
    if(feet.some(p=>surface.solids.hit(...p,null,r*.56)||surface.railAt?.(...p)||Math.abs(surface.heightAt(...p)-f.base)>Math.min(1,h*.16)))continue;
    const lower=Math.min(h-.117*w,clearance+.046*w);
    for(const s of pair){
      const x=s*span,y=f.grade(x,0)-f.base;
      pole(stone,x,0,y-.21,y+.32*r,1.35*r,1.29*r,12);
      pole(gray?stone:black,x,0,y+.31*r,y+1.74*r,1.115*r,1.067*r,16);
      pole(k,x,0,y+1.71*r,h-.074*w,1.008*r,.857*r,18);
      pole(gray?stone:metal,x,0,h-.107*w,h-.082*w,1.2*r,1.23*r,12);
      f.solid(x,0,1.14*r,h+.45);
      if(shinmei)continue;
      block(gray?metal:red,x,0,lower+r*.42,2.33*r,.934*r,.276*r);
      const a=[s*.31*w,0,h-.047*w],b=[s*.422*w,0,h-.038*w],c=[s*.489*w,0,h-.014*w];
      rod(k,a,b,w*.071);rod(k,b,c,w*.064);
      rod(gray?stone:metal,[a[0],0,a[2]+.034*w],[b[0],0,b[2]+.036*w],w*.038);
      rod(gray?stone:metal,[b[0],0,b[2]+.036*w],[c[0],0,c[2]+.03*w],w*.038);
    }
    if(shinmei){
      block(k,0,0,h-.096*w,.963*w,.086*w,.092*w);
      block(k,0,0,lower-.391*r,.623*w,.859*r,.779*r);
      list.push({...g,form:'shinmei',reference:'https://asakusajinja.jp/asakusajinja/about/'});
      continue;
    }
    block(k,0,0,h-.084*w,.657*w,.087*w,.07*w);
    block(gray?stone:metal,0,0,h-.025*w,.639*w,.098*w,.033*w);
    block(k,0,0,lower-.43*r,.782*w,.73*r,.861*r);
    const top=Math.max(v,h-.081*w);
    if(top>lower)block(k,0,0,lower,.063*w,.051*w,top-lower);
    if(w>4) {
      block(metal,0,.034*w,lower-.012*w,.084*w,.013*w,Math.max(.08*w,top-lower+.02*w));
      block(black,0,.043*w,lower,.072*w,.007*w,Math.max(.061*w,top-lower));
    }
    list.push(g);
  }
  if(list.length)scene.mappedTorii=list;else delete scene.mappedTorii;
  return list;
}
