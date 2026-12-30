// Inferred growth on unclassified banks. Never change the GIS surface class.
// The gradient of the source DEM remains available where pads flatten the mesh.
import { C } from './surface.js';
import { lotRnd } from './lot.js';

const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>x*x*(3-2*x);
function slope(fn,x,z,d){
  return Math.hypot(fn(x+d,z)-fn(x-d,z),fn(x,z+d)-fn(x,z-d))/(2*d);
}
export function bankCover(scene,surface) {
  const {size}=scene,half=size*.5,n=Math.min(600,Math.ceil(size)),dx=size/n;
  const samples=new Uint8Array(n*n);
  const at=surface.originalAt||surface.heightAt;
  const hintN=Math.ceil(size/4),green=new Set(scene.groundHints?.green);
  const stable=(x,z)=>surface.grid.at(x,z)===C.LOT && !surface.rideAt?.(x,z) && !surface.hardAt?.(x,z) &&
    !surface.forecourtAt?.(x,z) && !surface.stationSquare?.maintained(x,z) &&
    !surface.railAt(x,z) && !surface.deck.at(x,z) && !surface.underViaduct?.(x,z) && !surface.parkAt?.(x,z);
  let count=0;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=(i+.5)*dx-half,z=(j+.5)*dx-half;
    if(surface.grid.at(x,z)!==C.LOT)continue;
    const mapped=green.has(Math.floor((x+half)/4)+hintN*Math.floor((z+half)/4));
    const grade=slope(at,x,z,5);
    if(!mapped && grade<.085)continue;
    if(!stable(x,z))continue;
    const local=slope(surface.heightAt,x,z,2.75);
    // Bare rock, bridge ramps, or artificial walls should not host a grove.
    const bank=ease(clamp((grade-.085)/.16))*(.5+.5*ease(clamp(local/.16)))*(1-ease(clamp((local-.72)/.68)));
    const value=mapped?1:bank;
    if(value<.045)continue;
    samples[j*n+i]=Math.round(255*value);count++;
  }
  const cover=(x,z)=>{
    const i=Math.floor((x+half)/dx),j=Math.floor((z+half)/dx);
    return i<0||j<0||i>=n||j>=n?0:samples[j*n+i]/255;
  };
  // Reuse exactly the same field for every ground level, including the
  // moving close-up map. Sample with linear filtering at the boundaries.
  let layer=null;
  function paint(ctx,preset) {
    if(!count || preset.conditions?.weather==='snow')return;
    if(!layer){
      const autumn=preset.conditions?.season==='autumn',winter=preset.conditions?.season==='winter';
      layer=document.createElement('canvas');layer.width=n;layer.height=n;
      const b=layer.getContext('2d'),pixels=b.createImageData(n,n);
      for(let j=0;j<n;j++)for(let i=0;i<n;i++){
        const k=j*n+i,s=samples[k];if(!s)continue;
        const x=i*dx,z=j*dx;
        const mottling=Math.sin(x*.39+Math.sin(z*.64))*Math.cos(z*.22+x*.12);
        const clump=.5+.5*Math.sin(x*.14+z*.16+2*mottling);
        const v=lotRnd(i,j,315)*20+14*mottling-18*clump;
        pixels.data[4*k]=(winter?107:autumn?99:71)+v;
        pixels.data[4*k+1]=(winter?94:autumn?100:97)+v;
        pixels.data[4*k+2]=(winter?72:57)+v*.57;
        pixels.data[4*k+3]=s*(.71+.22*clump);
      }
      b.putImageData(pixels,0,0);
    }
    ctx.drawImage(layer,-half,-half,size,size);
  }
  return {cover,paint,count,stable};
}

export function addBankPlants(scene,surface,spec,plant){
  const bank=surface.bank;
  if(!bank?.count || !spec.mix?.lot?.length || !(spec.density?.lot>0))return 0;
  const near=new Set(),step=2.45,half=scene.size/2;
  const key=(x,z)=>Math.floor(x/step)*65536+Math.floor(z/step);
  for(const p of surface.treeList||[])near.add(key(p.x,p.z));
  const spots=[];
  for(let j=1;j*step<scene.size-1;j++)for(let i=1;i*step<scene.size-1;i++){
    const x=(i+lotRnd(i,j,701)*.9)*step-half,z=(j+lotRnd(i,j,705)*.9)*step-half;
    const cover=bank.cover(x,z);
    if(cover<.27 || near.has(key(x,z)) || !bank.stable(x,z)) continue;
    const group=Math.sin(x*.33+z*.16)*Math.cos(z*.29-x*.1);
    if(lotRnd(i,j,166)>.55*cover+.34*group)continue;
    const tall=lotRnd(i,j,145)>.55 && cover>.5;
    const r=tall?2.1:1.2;
    if(![[1,0],[0,1],[-1,0],[0,-1],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]]
      .every(([a,b])=>bank.stable(x+a*r,z+b*r)))continue;
    const mix=spec.mix.lot;
    const species=tall||!spec.species.shrub?mix[Math.floor(lotRnd(i,j,73)*mix.length)]:'shrub';
    spots.push({x,z,i,j,species,order:lotRnd(i,j,29)});
  }
  spots.sort((a,b)=>a.order-b.order);
  let count=0;
  for(const {x,z,i,j,species} of spots){
    if(count>=510)break;
    let seq=499;
    const draw=()=>lotRnd(i,j,seq++);
    if(near.has(key(x,z)))continue;
    if(plant(species,x,z,.72+draw()*.62,Infinity,draw)){near.add(key(x,z));count++;}
  }
  return count;
}
