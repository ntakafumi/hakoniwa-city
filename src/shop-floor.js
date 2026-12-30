import * as THREE from 'three';
import {rng} from './geo.js';

// One sheet for 128 interiors. UVs start at the shop threshold.
// Paint once as each piece of furniture is installed, not once per frame.
export function shopFloors(){
  const pages=[], W=192,H=96,S=1536;
  let count=0;
  function room(batch,R,a,b,d,level,cell,colour,seed){
    const id=count++, page=Math.floor(id/128);
    if(!pages[page]){
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=S;
      pages.push(canvas);
    }
    const ctx=pages[page].getContext('2d'), x=id%8*W,y=(id>>3)%16*H;
    const width=b-a, depth=d+.02, rand=rng(seed^0x7251);
    const timber=[2,3,4,6,9,10,11,12,13,19].includes(cell);
    ctx.setTransform(W/width,0,0,H/depth,x,y);
    ctx.fillStyle=colour;ctx.fillRect(0,0,width,depth);
    // Short wet-area tiles, wider bookshop boards, narrow cafe planks.
    const wet=cell===16||cell===17, cafe=cell===3, books=cell===2;
    const step=wet?.23:books?.205:cafe?.125:timber?.155:.42;
    const length=books?1.65:cafe?.91:timber?1.32:step;
    for(let u=0;u<width;u+=step){
      for(let v=timber?-rand()*length:0;v<depth;v+=length){
        const start=Math.max(0,v),w=Math.min(step,width-u),h=Math.min(v+length,depth)-start;
        ctx.fillStyle=rand()<.5?'rgba(255,229,190,.08)':'rgba(24,15,10,.09)';
        ctx.fillRect(u,start,w,h);
        ctx.fillStyle='rgba(30,23,18,.46)';
        ctx.fillRect(u,start,Math.min(w,.012),h);ctx.fillRect(u,start,w,Math.min(h,.012));
        if(wet && ((Math.round(u/step)+Math.round(v/length))&1)){
          ctx.fillStyle='rgba(49,94,106,.14)';ctx.fillRect(u,start,w,h);
        }
        if(timber){
          ctx.fillStyle='rgba(244,209,166,.075)';
          const grain=w*rand()*.7;
          ctx.fillRect(u+grain,start,Math.min(.026,w-grain),h);
        }
      }
    }
    // Inlay follows the cafe walls. Keep the threshold and aisle unobstructed.
    if(cafe && width>1.4 && depth>1.2){
      ctx.fillStyle='rgba(69,36,19,.46)';
      for(const edge of [.14,width-.19])ctx.fillRect(edge,0,.05,depth-.19);
      ctx.fillRect(.14,depth-.19,width-.28,.05);
    }
    // Occlusion in the rear corners and light spilling through the glazing.
    for(const [dx,dz] of [[width,0],[0,depth]]){
      const g=ctx.createLinearGradient(0,0,dx,dz);
      g.addColorStop(0,dx?'#120c08b0':'#fff1c83a');
      g.addColorStop(.08,dx?'#28190500':'#ffedbc2a');
      g.addColorStop(.62,'#502a1100');g.addColorStop(.93,'#160e0820');g.addColorStop(1,'#120b08aa');
      ctx.fillStyle=g;ctx.fillRect(0,0,width,depth);
    }
    batch.quad('shopFloor|'+page,R(a,-.02,level),R(b,-.02,level),R(b,d,level),R(a,d,level),
      [(x+2)/S,(y+2)/S,(x+W-2)/S,(y+H-2)/S]);
    const contact=(t,z,bottom,hx,hz)=>{
      if(bottom>level+.24 || hx<=0 || hz<=0)return;
      for(const r of [.16,.08,.032]){
        const lo=Math.max(0,t-a-hx-r),hi=Math.min(width,t-a+hx+r);
        const near=Math.max(0,z+.02-hz-r),far=Math.min(depth,z+.02+hz+r);
        if(hi<=lo||far<=near)continue;
        ctx.fillStyle=r>.1?'#1c140e18':r>.05?'#140e092a':'#100d0955';
        ctx.fillRect(lo,near,hi-lo,far-near);
      }
    };
    contact.pool=(t,z,radius,strength=1)=>{
      ctx.save();
      ctx.setTransform(W/width,0,0,H/depth,x,y);
      ctx.beginPath();ctx.rect(0,0,width,depth);ctx.clip();
      const u=t-a,v=z+.02;
      const lamp=ctx.createRadialGradient(u,v,0,u,v,radius);
      lamp.addColorStop(0,'#ffdc9663');lamp.addColorStop(.46,'#ffbc612d');lamp.addColorStop(1,'#ffaa4100');
      ctx.globalAlpha=strength;
      ctx.globalCompositeOperation='screen';ctx.fillStyle=lamp;
      ctx.fillRect(u-radius,v-radius,radius*2,radius*2);
      ctx.restore();
    };
    return contact;
  }
  function material(page){
    const map=new THREE.CanvasTexture(pages[page]);
    map.flipY=false;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
    const m=new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:'#ffe3b2',emissiveIntensity:.19,roughness:.48,side:THREE.DoubleSide});
    m.name='shopFloor|'+page;
    return m;
  }
  return {room,material,get count(){return count}};
}
