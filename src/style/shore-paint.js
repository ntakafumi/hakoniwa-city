// Shore detail belongs to a map, not to a moving ground texture. Keep the
// original seed sequence and painter's order, including overlapping clips.
import {rng, walkPolyline} from '../geo.js';

function bounds(rings){
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const ring of rings)for(const [x,z] of ring){
    left=Math.min(left,x);right=Math.max(right,x);
    top=Math.min(top,z);bottom=Math.max(bottom,z);
  }
  return {left,top,right,bottom};
}

// Store only the scattered stain and shell marks near a beach. A packed
// block keeps double precision for the different tile scales. Consecutive
// blocks along the coast can be rejected as a unit without reordering them.
function marks(beaches,pad){
  const blocks=[];
  let block;
  function add(x,z,rx,rz,angle,alpha,dark){
    if(!beaches.some(b=>x>=b.left-pad&&x<=b.right+pad&&z>=b.top-pad&&z<=b.bottom+pad))return;
    if(!block||block.used===block.data.length){
      block={left:x,top:z,right:x,bottom:z,used:0,data:new Float64Array(7*64)};
      blocks.push(block);
    }
    const b=block,d=b.data;
    b.left=Math.min(b.left,x);b.right=Math.max(b.right,x);
    b.top=Math.min(b.top,z);b.bottom=Math.max(b.bottom,z);
    d[b.used++]=x;d[b.used++]=z;d[b.used++]=rx;d[b.used++]=rz;
    d[b.used++]=angle;d[b.used++]=alpha;d[b.used++]=dark?1:0;
  }
  function draw(ctx,l,t,r,b,dark,light){
    for(const {left,top,right,bottom,data:d,used} of blocks){
      if(left>r||right<l||top>b||bottom<t)continue;
      for(let i=0;i<used;i+=7){
        if(d[i]<l||d[i]>r||d[i+1]<t||d[i+1]>b)continue;
        ctx.fillStyle=d[i+6]?dark:light;
        ctx.globalAlpha=d[i+5];
        ctx.beginPath();
        ctx.ellipse(d[i],d[i+1],d[i+2],d[i+3],d[i+4],0,Math.PI*2);
        ctx.fill();
      }
    }
  }
  return {add,draw};
}

export function shorePainter(scene,stroke){
  const oceans=scene.water.filter(w=>w.kind==='ocean');
  if(!oceans.length)return null;
  const beaches=scene.areas.filter(a=>a.kind==='sand').map(a=>({rings:a.rings,...bounds(a.rings)}))
    .filter(b=>b.left<=b.right&&b.top<=b.bottom);
  if(!beaches.length)return null;

  const wind=marks(beaches,6),stain=rng(468);
  const count=Math.min(26000,Math.round(scene.size*scene.size*.084));
  for(let k=0;k<count;k++){
    const x=(stain()-.5)*scene.size,z=(stain()-.5)*scene.size;
    const width=.16+stain()*4.4,depth=.013+stain()*.37;
    const tone=stain(),turn=stain()*.46-.17;
    wind.add(x,z,width,depth,turn,.043+.04*tone,tone<=.64);
  }

  const shores=new Map();
  for(const ocean of oceans){
    const parts=[];
    for(const ring of ocean.rings){
      if(!ring.length)continue;
      const coast=[...ring,ring[0]],roll=rng(213),shells=marks(beaches,2);
      for(const [x,z,dx,dz] of walkPolyline(coast,.27)){
        const d=(roll()-.5)*11,alpha=.075+.24*roll(),dark=roll()>.31;
        shells.add(x-dz*d,z+dx*d,.023+.09*roll(),.014+.025*roll(),Math.atan2(dz,dx),alpha,dark);
      }
      parts.push({coast,shells,...bounds([ring])});
    }
    shores.set(ocean,parts);
  }

  return function* paintShore(ctx,ocean,x0,z0,span,scale){
    const pad=Math.max(1,2/scale);
    for(const beach of beaches){
      const l=Math.max(x0,beach.left),r=Math.min(x0+span,beach.right);
      const t=Math.max(z0,beach.top),b=Math.min(z0+span,beach.bottom);
      if(l>r+pad||t>b+pad)continue;
      ctx.save();ctx.beginPath();
      for(const ring of beach.rings){
        ring.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.closePath();
      }
      ctx.clip('evenodd');
      wind.draw(ctx,l-6,t-6,r+6,b+6,'#544736','#e4d4b4');
      for(const part of shores.get(ocean)){
        // The widest damp band is 17 m and shell centres drift up to 5.5 m.
        const margin=8.5+pad;
        if(part.left>r+margin||part.right<l-margin||part.top>b+margin||part.bottom<t-margin)continue;
        for(const [width,opacity] of [[17,.085],[10,.135],[6,.20],[3,.24]]){
          ctx.globalAlpha=opacity;
          stroke(ctx,part.coast,width,'#473e35');
        }
        part.shells.draw(ctx,l-pad,t-pad,r+pad,b+pad,'#564637','#fff6dc');
      }
      ctx.restore();
      // A cancelled job must never leave a clipping path on the spare canvas.
      yield;
    }
  };
}
