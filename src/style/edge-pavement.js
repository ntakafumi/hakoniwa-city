import * as THREE from 'three';
import {groundPattern} from '../textures.js';

// One moving, depth-writing patch. UVs use the same coordinate system as
// fringeGround. Keep the border clear so clamped texels cannot fill the horizon.
export function edgePavement(parent,apron,edge,size){
  const n=1024,scale=16,span=n/scale;
  let patch,ctx,map,road,paving,lastX,lastZ;
  function setup(){
    const c=document.createElement('canvas');c.width=c.height=n;ctx=c.getContext('2d');
    road=ctx.createPattern(groundPattern('asphalt','#535661','#35373b',47,128,true),'repeat');
    paving=ctx.createPattern(groundPattern('paving','#b5ada1','#88847c',25,64,true),'repeat');
    for(const p of [road,paving])p.setTransform(new DOMMatrix().scale(1/scale));
    map=new THREE.CanvasTexture(c);map.flipY=false;map.colorSpace=THREE.SRGBColorSpace;
    map.repeat.setScalar((size+2*(edge.reach||125)+50)/span);map.anisotropy=4;
    const mat=new THREE.MeshLambertMaterial({map,alphaTest:.65,side:THREE.DoubleSide,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    const region=new THREE.BufferGeometry();
    for(const name of ['position','normal','uv'])region.setAttribute(name,apron.geometry.getAttribute(name));
    const list=apron.geometry.index.array;
    region.setIndex(new THREE.BufferAttribute(new list.constructor(list.length),1).setUsage(THREE.DynamicDrawUsage));
    patch=new THREE.Mesh(region,mat);
    patch.name='Outer street pavement';patch.receiveShadow=true;parent.add(patch);
  }
  return point=>{
    if(!point||Math.max(Math.abs(point.x),Math.abs(point.z))<size/2-22){
      if(patch)patch.visible=false;
      return;
    }
    if(!patch)setup();
    patch.visible=true;
    const x=Math.round(point.x/16)*16,z=Math.round(point.z/16)*16;
    if(x===lastX&&z===lastZ)return;
    lastX=x;lastZ=z;
    map.offset.set(.5-map.repeat.x/2-x/span,.5-map.repeat.y/2-z/span);
    // Keep far terrain out of the alpha-tested pass.
    const source=apron.geometry.index.array,indices=patch.geometry.index;
    const coords=patch.geometry.attributes.position.array;
    let count=0;
    for(let i=0;i<source.length;i+=3){
      const a=source[i]*3,b=source[i+1]*3,d=source[i+2]*3;
      if(Math.min(coords[a],coords[b],coords[d])>x+span/2||Math.max(coords[a],coords[b],coords[d])<x-span/2||
        Math.min(coords[a+2],coords[b+2],coords[d+2])>z+span/2||Math.max(coords[a+2],coords[b+2],coords[d+2])<z-span/2)continue;
      indices.array[count++]=source[i];indices.array[count++]=source[i+1];indices.array[count++]=source[i+2];
    }
    indices.needsUpdate=true;patch.geometry.setDrawRange(0,count);
    const c=ctx;
    c.resetTransform();c.clearRect(0,0,n,n);c.save();
    c.beginPath();c.rect(3,3,n-6,n-6);c.clip();
    c.setTransform(scale,0,0,scale,n/2-x*scale,n/2-z*scale);
    c.beginPath();
    for(const [a,b,u,v] of edge.tiles)c.rect(a,b,u-a,v-b);
    c.clip();c.lineJoin=c.lineCap='round';
    const paths=[];
    for(const [w,line] of edge.roads){
      const d=span/2+w+2;
      if(line.every(p=>p[0]<x-d)||line.every(p=>p[0]>x+d)||line.every(p=>p[1]<z-d)||line.every(p=>p[1]>z+d))continue;
      const path=new Path2D();
      line.forEach(([a,b],i)=>i?path.lineTo(a,b):path.moveTo(a,b));
      paths.push([w,path]);
    }
    for(let i=0;i<5;i++)for(const [w,path] of paths){
      if(w<2&&i>0)continue;
      const margin=w>=5?.56:.12;
      c.strokeStyle=[paving,'#807f7b','#48494b',w>=5?'#d4d1bf':road,road][i];
      c.lineWidth=w+[2.3,.44,.13,-margin,-margin-.21][i];
      c.stroke(path);
    }
    for(const [a,b,w,d,r] of edge.blocks){
      if(Math.max(Math.abs(a-x),Math.abs(b-z))>span/2+w+d+3)continue;
      c.save();c.translate(a,b);c.rotate(-r);
      for(const pad of [2,1,.55,.25]){
        c.fillStyle='rgba(26,31,40,.18)';
        c.fillRect(-w/2-pad,-d/2-pad,w+2*pad,d+2*pad);
      }
      c.restore();
    }
    c.restore();map.needsUpdate=true;
  };
}
