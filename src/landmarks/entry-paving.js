import {C} from '../surface.js';

// Store eligible paving cells once. Keep carriageways, planting, tactile
// routes, crossings and grade-separated structures outside this trim.
export function entryPaving(surface, edge, depth, start=.4){
  if(!surface.grid || !surface.deck || !surface.wet || surface.stationSquare?.ready)return;
  const {cx,cz,dx,dz,nx,nz,l}=edge;
  const tiles=[],size=.6,cols=Math.floor(l/size),rows=Math.floor(depth/size);
  function paved(x,z){
    const k=surface.grid.at(x,z);
    return (k===C.PLAZA||k===C.SIDEWALK||k===C.PROMENADE||k===C.FOOTPATH)&&
      !surface.wet.at(x,z)&&!surface.deck.at(x,z)&&!surface.deck2?.at(x,z)&&!surface.railAt(x,z);
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=(i+.5-cols/2)*size,b=start+(j+.5)*size;
    const x=cx+a*dx+b*nx,z=cz+a*dz+b*nz;
    if(!paved(x,z))continue;
    if(![-.3,.3].every(u=>[-.3,.3].every(v=>paved(x+dx*u+nx*v,z+dz*u+nz*v))))continue;
    tiles.push({x,z,i,j});
  }
  if(tiles.length)(surface.entryPaving||=[]).push({edge,tiles,cols,rows});
}

export function paintEntry(ctx,surface,x0,z0,span){
  if(surface.stationSquare?.ready)return;
  for(const {edge,tiles,cols,rows} of surface.entryPaving||[]){
    const {dx,dz,nx,nz}=edge;
    ctx.save();
    for(const {x,z,i,j} of tiles){
      if(x<x0-.5||z<z0-.5||x>x0+span+.5||z>z0+span+.5)continue;
      ctx.save();ctx.transform(dx,dz,nx,nz,x,z);
      const border=i===0||i===cols-1||j===rows-1;
      const n=(i*37+j*19+i*j*7)%14;
      ctx.fillStyle='rgba(65,63,57,.42)';ctx.fillRect(-.3,-.3,.6,.6);
      ctx.fillStyle=border?'rgba(97,100,97,.61)':`rgba(${183+n},${176+n},${162+n},.68)`;
      ctx.fillRect(-.288,-.289,.576,.578);
      if(j===2){
        ctx.fillStyle='rgba(40,42,42,.8)';ctx.fillRect(-.3,.11,.6,.08);
        ctx.fillStyle='#b2b0a5';ctx.fillRect(-.3,.18,.6,.022);
        for(let k=0;k<6;k++)ctx.fillRect(-.3+k*.1,.11,.019,.07);
      }
      ctx.restore();
    }
    ctx.restore();
  }
}
