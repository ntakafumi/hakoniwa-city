import {facadeReflectance} from './street-finish.js';
import {shadowHeights,wallFraction} from './sun-survey.js';
import * as THREE from 'three';

// A low-resolution horizon survey at pedestrian height. Pack open sky,
// nearby facing walls and the ground level into one town-space lookup.
export function skyAccess(scene,surface,sun){
  const size=scene.size,n=Math.max(48,Math.min(512,Math.ceil(size/1.4))),step=size/n;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d');
  ctx.setTransform(1/step,0,0,1/step,n/2,n/2);
  ctx.globalCompositeOperation='lighten';
  for(const b of scene.buildings){
    if(b.style?.hide||b.minHeight>3||!(b.height>0))continue;
    ctx.beginPath();
    for(const ring of b.rings){
      if(!ring.length)continue;
      ctx.moveTo(...ring[0]);
      for(const [x,z] of ring)ctx.lineTo(x,z);
      ctx.closePath();
    }
    ctx.fillStyle='rgb('+Math.min(255,Math.round(b.height*2))+','+Math.round(255*(facadeReflectance.get(b)??.46))+',0)';ctx.fill('evenodd');
  }
  const heights=ctx.getImageData(0,0,n,n).data;
  const data=new Uint8Array(n*n*4),y=new Float32Array(n*n);
  let low=Infinity,high=-Infinity;
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
    const ground=surface.heightAt((x+.5)*step-size/2,(z+.5)*step-size/2);
    y[z*n+x]=ground;low=Math.min(low,ground);high=Math.max(high,ground);
  }
  const span=Math.max(1,high-low);
  const rays=Array.from({length:12},(_,i)=>[3,6,11,19,34,56].map(r=>{
    const angle=i*Math.PI/6;
    return [Math.round(Math.cos(angle)*r/step),Math.round(Math.sin(angle)*r/step),1/r];
  }));
  const map=new THREE.DataTexture(data,n,n);
  map.magFilter=map.minFilter=THREE.LinearFilter;map.needsUpdate=true;
  const survey=new THREE.DataTexture(new Uint8Array(heights.buffer),n,n);
  survey.magFilter=survey.minFilter=THREE.LinearFilter;
  const direction=sun.clone(),blurred=new Uint8Array(n*n);
  function relight(sun){
    direction.copy(sun);
    const shadow=shadowHeights(n,step,y,heights,sun);
    const gain=Array.from({length:12},(_,i)=>Math.max(0,-Math.cos(i*Math.PI/6)*sun.x-Math.sin(i*Math.PI/6)*sun.z));
    for(let z=0;z<n;z++)for(let x=0;x<n;x++){
      const i=z*n+x;
      let open=0,near=0,bounce=0,sector=0;
      for(const ray of rays){
        let slope=0,wall=0,previous=i;
        for(const [dx,dz,inv] of ray){
          const a=x+dx,b=z+dz;
          if(a<0||a>=n||b<0||b>=n)continue;
          const j=a+b*n,h=heights[j*4]*.5;
          const t=Math.max(0,(h+y[j]-y[i]-1.6)*inv);
          if(t>slope && h>2 && gain[sector]>0){
            // The sample immediately in front of the facade sees the sun
            // above this threshold. Count only the part above nearer roofs.
            const blocked=Math.max(slope,(shadow[previous]-y[i]-1.6)*inv);
            if(blocked<t){
              const reflectance=heights[j*4+1]/255;
              bounce+=gain[sector]*(wallFraction(t)-wallFraction(blocked))*(.42+1.45*reflectance);
            }
          }
          previous=j;
          slope=Math.max(slope,t);
          if(h>2 && inv>.08)wall=Math.max(wall,Math.min(1,t));
        }
        open+=1/(1+slope*slope);near+=wall;sector++;
      }
      data[4*i]=Math.round(255*open/12);
      data[4*i+1]=Math.round(255*near/12);
      data[4*i+2]=Math.round(255*(y[i]-low)/span);data[4*i+3]=Math.round(255*Math.min(1,bounce/4));
    }
    // Diffuse transfer is broad. Soften angular aliasing on the survey,
    // leaving height, ground contact and the direct shadow map intact.

    for(let z=0;z<n;z++)for(let x=0;x<n;x++){
      let total=0,w=0;
      for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
        const a=x+dx,b=z+dz;
        if(a<0||b<0||a>=n||b>=n)continue;
        // Do not borrow the brightness of a roof or the other side of a wall.
        const j=b*n+a;
        if((dx||dz) && (heights[j*4]>4 || Math.abs(y[j]-y[z*n+x])>1.6 ||
          (dx*dx+dz*dz>=4 && heights[(Math.round((z+b)*.5)*n+Math.round((x+a)*.5))*4]>4)))continue;
        const k=(3-Math.abs(dx))*(3-Math.abs(dz));
        total+=data[(b*n+a)*4+3]*k;w+=k;
      }
      blurred[z*n+x]=Math.round(total/w);
    }
    for(let i=0;i<blurred.length;i++)data[i*4+3]=blurred[i];
    // Reuse the footprint raster after the horizon scan. RG already hold
    // roof height above grade and facade reflectance. BA store grade and shade.
    for(let i=0;i<n*n;i++){
      heights[i*4+2]=data[i*4+2];
      heights[i*4+3]=Math.min(255,Math.round(Math.max(0,shadow[i]-y[i])*2));
    }
    map.needsUpdate=true;
    survey.needsUpdate=true;
  }
  relight(sun);
  return {map,survey,sun:direction,relight,strength:{value:1},params:new THREE.Vector3(1/size,low,span)};
}
