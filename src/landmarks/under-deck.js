// Shaded earth under a raised timber walk. Keep the source paths: they
// describe the walk on the deck. Their paving must not also be projected
// onto the hillside below. Never cover a stream, a street or a railway.
import {C} from '../surface.js';
import {lotRnd} from '../lot.js';

export function hillsideFloor(f,surface,left,right,start,end){
  const allowed=new Set([C.LOT,C.GRASS,C.WOOD,C.FOOTPATH]);
  const patches=[],tufts=[];
  const at=(x,z)=>{
    const [u,v]=f.xy(x,z);
    if(!allowed.has(surface.grid.at(u,v))||surface.wet.at(u,v)||surface.railAt(u,v))return;
    const h=f.grade(x,z)-f.base;
    return h<-.95?[u,v,h]:null;
  };
  const cover=(x,z)=>Math.min(right-x,x-left,end-z,z-start,
    z>19.9?Math.max(9.7-Math.abs(x),20.7-z):10);
  const mid=f.xy(.5*(left+right),.5*(start+end)),extent=.5*Math.hypot(right-left,end-start)+4;
  for(let i=0;i<right-left+3;i++)for(let j=0;j<end-start+3;j++){
    const r=k=>lotRnd(i,j,k+385);
    const x=left+i-1.2+.46*r(1),z=start+j-1.2+.46*r(2);
    const edge=cover(x,z);
    if(edge<-.98-r(3)*.84)continue;
    const spot=at(x,z);
    if(!spot)continue;
    const [u,v,h]=spot;
    const moss=.31*Math.sin(.97*x+.44*z)+.22*Math.cos(z*.73-x*.46)+r(5)*.59;
    patches.push([u,v,1.23+r(9)*.56,moss>.22,Math.min(1,Math.max(.1,.66+edge*.33))]);
    if(!f.detailed||h> -2.5||moss<.29||r(10)<.19||surface.grid.at(u,v)===C.FOOTPATH)continue;
    // Small ferns rooted on the individual terrain triangles below the
    // deck. They add no obstacles and do not register as surveyed trees.
    tufts.push([u,v]);
    for(let n=0;n<4;n++){
      const a=x+.82*r(21+n)-.41,b=z+.84*r(27+n)-.42;
      const root=at(a,b);
      if(!root)continue;
      const y=root[2]-.065,L=.28+.48*r(33+n);
      for(let k=0;k<6;k++){
        const th=k*2.4+r(n+42)*6.28,len=L*(.79+.33*r(n*7+k+49));
        const dx=Math.cos(th)*len,dz=Math.sin(th)*len;
        const tip=[a+dx,b+dz,y+len*(.33+.65*r(k+76))];
        const l=[a+.48*dx-.102*dz,b+.48*dz+.102*dx,y+.685*len];
        const r0=[a+.48*dx+.102*dz,b+.48*dz-.102*dx,y+.651*len];
        const key=k%3===0?'c|#66703b':k%3===1?'c|#545e31':'c|#3e502c';
        f.face(key,[a,b,y],l,tip,r0,[0,0,1,1],[.45,.83,1.14,.95]);
      }
    }
  }
  if(!patches.length)return;
  // A patch can extend well beyond its centre. Clip to contiguous runs
  // of eligible terrain cells so a bank, bridge or neighbouring street
  // remains intact. Compute the runs once, not for every ground tile.
  const g=surface.grid,mask=[];
  const startX=g.col(mid[0]-extent),endX=g.col(mid[0]+extent);
  const rowEnd=g.col(mid[1]+extent);
  for(let r=g.col(mid[1]-extent);r<=rowEnd;r++){
    const z=(r+.5)*g.cell-g.half;
    let first=-1;
    for(let i=startX;i<=endX+1;i++){
      const x=(i+.5)*g.cell-g.half;
      const k=g.at(x,z),deck=surface.deck.at(x,z);
      const ok=i<=endX&&allowed.has(k)&&!surface.wet.at(x,z)&&!surface.railAt(x,z)&&
        (!deck||surface.decks[deck-1]?.kind==='butai')&&
        (k!==C.FOOTPATH||deck)&&surface.heightAt(x,z)<f.base-.9;
      if(ok&&first<0)first=i;
      if(!ok&&first>=0){
        mask.push([first*g.cell-g.half,z-.5*g.cell,(i-first)*g.cell,g.cell]);
        first=-1;
      }
    }
  }
  if(!mask.length)return;
  (surface.deckFloors||=[]).push((ctx,pattern,x0,z0,span)=>{
    if(mid[0]+extent<x0||mid[1]+extent<z0||mid[0]-extent>x0+span||mid[1]-extent>z0+span)return;
    ctx.save();ctx.beginPath();
    for(const [x,z,w,d] of mask)ctx.rect(x,z,w,d);
    ctx.clip();
    const soil=pattern(ctx,'lot','#574c3b',2.45),moss=pattern(ctx,'grass','#455032',2.05);
    for(const [x,z,r,green,a] of patches){
      ctx.fillStyle=green?moss:soil;
      for(const q of [1,.62]){
        ctx.globalAlpha=(q===1?.32:.8)*a;
        ctx.beginPath();ctx.arc(x,z,r*q,0,Math.PI*2);ctx.fill();
      }
    }
    ctx.globalAlpha=.56;
    for(const [x,z] of tufts){
      const g=ctx.createRadialGradient(x,z,0,x,z,.97);
      g.addColorStop(0,'#1b1a0e');g.addColorStop(1,'rgba(25,24,18,0)');
      ctx.fillStyle=g;ctx.fillRect(x-1,z-1,2,2);
    }
    ctx.restore();
  });
}
