import {coping} from './coping.js';
import {dressedStone} from '../style/dressed-stone.js';
import * as THREE from 'three';
import {rng} from '../geo.js';
import {Batch} from '../mesh.js';

// One point buffer for all jets. Gravity is in m/s². Vertex phases are
// advanced on the GPU; a stationary observer does no per-droplet JS work.
export function fountains(surface,clock,night){
  const pools=surface.formalPools;
  if(!pools?.size)return null;
  const group=new THREE.Group(),batch=new Batch(),positions=[],flight=[],color=[];
  group.name='Fountain courts';
  const random=rng(80703),ice=new THREE.Color(night?'#94ceef':'#d6edf1');
  for(const [water,p] of pools){
    if(!Number.isFinite(p.level))continue;
    const {cx,cz,ux,uz,level,jet}=p;
    const ring=water.rings[0];
    if(jet===0){coping(batch,ring,level,random);continue;}
    for(let i=0;i<ring.length;i++){
      const [x,z]=ring[i],[a,b]=ring[(i+1)%ring.length];
      const l=Math.hypot(x-a,z-b);
      if(l<.04)continue;
      const n=Math.max(1,Math.round(l/1.15));
      for(let j=0;j<n;j++){
        const u=x+(a-x)*(j+.5)/n,v=z+(b-z)*(j+.5)/n;
        const edge=(k,h,w,d)=>batch.box('c|'+k,u,level+h,v,(a-x)/l,(b-z)/l,l/(2*n)-.004,d*.5,w);
        edge('#766e60',-.18,.319,.81);
        edge(random()<.47?'#b9b09f':'#c2b9aa',.292,.414,.145);
        edge('#847e74',.17,.358,.043);
      }
    }
    if(!jet)continue;
    const point=(u,v,y)=>[cx+ux*u-uz*v,y+level,cz+uz*u+ux*v];
    const row=p.long>30?5:3;
    for(let i=-row;i<=row;i++){
      const u=p.long*.382*i/row;
      const h=jet*(1-Math.abs(i)*.51/row)*(i%2===0?1:.54);
      const jets=p.long>30?7:3;
      for(let j=0;j<jets;j++){
        const phi=(j-1)*Math.PI*2/(jets-1),radius=j===0?0:Math.min(1.4,p.short*.102);
        const a=u+radius*Math.cos(phi),b=radius*Math.sin(phi);
        const reach=j===0?0:Math.min(3,p.short*.155);
        const count=(j===0?230:92)*(p.long>30?1:.46);
        for(let s=0;s<count;s++){
          const drift=random()>.78?.56:.12;
          const H=h*(j===0?1:.59)*(.89+random()*.22);
          const t=2*Math.sqrt(2*H/9.81);
          const x=reach*Math.cos(phi)+(random()-.5)*drift,z=reach*Math.sin(phi)+(random()-.5)*drift;
          positions.push(...point(a,b,.048));
          flight.push((ux*x-uz*z)/t,(uz*x+ux*z)/t,t,random());
          const c=.76+random()*.45;
          color.push(c*ice.r,c*ice.g,c*ice.b);
        }
      }
    }
  }
  for(const mesh of batch.meshes(k=>k==='course|copestone'?dressedStone('copestone',night):
    new THREE.MeshStandardMaterial({color:k.slice(2),roughness:.8,side:THREE.DoubleSide}))){
    mesh.name='Pool stonework';group.add(mesh);
  }
  if(positions.length){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('flight',new THREE.Float32BufferAttribute(flight,4));
    g.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
    g.computeBoundingSphere();g.boundingSphere.radius+=10;
    const m=new THREE.PointsMaterial({size:.072,vertexColors:true,transparent:true,opacity:night?.84:.73,
      depthWrite:false,sizeAttenuation:true});
    m.onBeforeCompile=s=>{
      s.uniforms.fountainClock=clock;
      s.vertexShader='uniform float fountainClock; attribute vec4 flight;\n'+s.vertexShader
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          float tm=fract(fountainClock/flight.z+flight.w)*flight.z;
          transformed.xz+=flight.xy*tm;
          transformed.y+=4.905*tm*(flight.z-tm);`)
        .replace('#include <logdepthbuf_vertex>',`gl_PointSize=clamp(gl_PointSize*2.52,1.,9.);
          #include <logdepthbuf_vertex>`);
      s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`
        diffuseColor.a*=1.-smoothstep(.12,.5,length(gl_PointCoord-.5));
        #include <alphatest_fragment>`);
    };
    const spray=new THREE.Points(g,m);
    spray.name='Fountain spray';spray.renderOrder=3;group.add(spray);
  }
  return group.children.length?group:null;
}
