import * as THREE from 'three';
import {mergeColored,instancedByArea} from '../mesh.js';
import {hash2} from '../geo.js';

// A break at a driveway or crossing needs a second terminal post.
// Snap only the posts, never lengthen the rail into an opening.
export function postLayout(rails) {
  const index=new Map(), posts=[];
  for (const r of rails) {
    const dx=Math.sin(r.rot), dz=Math.cos(r.rot);
    const slope=-(dx*r.up[0]+dz*r.up[2])/r.up[1];
    for (const side of [-1,1]){
      const x=r.x+side*dx,z=r.z+side*dz,y=r.y+side*slope;
      const i=Math.floor(x*4),j=Math.floor(z*4);
      let duplicate=false;
      for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
        const other=index.get(a*65536+b);
        if(other && (x-other.x)**2+(z-other.z)**2<.04 && Math.abs(y-other.y)<.25)duplicate=true;
      }
      if(duplicate)continue;
      const p={x,y,z,rot:r.rot};
      posts.push(p);index.set(i*65536+j,p);
    }
  }
  return posts;
}

function pipe(top,bottom,length,sides,x,y,z,colour,rx=0,rz=0,open=false) {
  return {geometry:new THREE.CylinderGeometry(top,bottom,length,sides,1,open),
    matrix:new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,0,rz)).setPosition(x,y,z),
    ...(typeof colour==='string'?{color:colour}:{gradient:colour}),smooth:true};
}
function paintedMetal(){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.57,metalness:.12});
  m.customProgramCacheKey=()=> 'enamel-pipe-2';
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 pipeP; varying float pipeH;\n'+s.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
        pipeP=position;
        #ifdef USE_INSTANCING
          pipeP=(instanceMatrix*vec4(position,1.)).xyz;
        #endif
        pipeH=position.y;`);
    s.fragmentShader='varying vec3 pipeP; varying float pipeH;\n'+s.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
        float paintDetail=1.-smoothstep(6.,27.,length(vViewPosition));
        vec3 noiseP=floor(pipeP*vec3(130.,114.,130.));
        float wear=fract(dot(fract(noiseP*.1927),fract(noiseP.zxy*.0741+2.9))*26.11);
        float nearJoint=min(abs(pipeH-.74),abs(pipeH-.36));
        float jointK=1.-smoothstep(.02,.13,nearJoint);
        float oxide=smoothstep(.89,.97,wear)*(.12+.35*jointK);
        diffuseColor.rgb*=1.-.39*(1.-smoothstep(.04,.22,pipeH));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.103,.047),oxide*paintDetail);
      `);
  };
  return m;
}

export function pedestrianRail(group,rails){
  if(!rails.length)return [];
  const posts=postLayout(rails);
  const metal=paintedMetal();
  const neutral=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.45,metalness:.28});
  const body=['#9fa5a7','#e3e5e2'];
  const add=(name,parts,items,material,range,shadow)=>{
    const g=mergeColored(parts);
    for(const obj of instancedByArea(g,material,items,name,range,range<=35?25:46)){
      obj.castShadow=shadow;group.add(obj);
    }
  };
  // Tube ends run into the collars. Uprights stay vertical along a slope.
  add('Guardrails',[.74,.36].map(y=>pipe(.027,.027,2.01,7,0,y,0,body,Math.PI/2,0,true)),
    rails,metal,132,true);
  const post=[
    pipe(.046,.046,.935,8,0,.403,0,['#bbbdb9','#f0f1ed'],0,0,true),
    pipe(.037,.051,.038,8,0,.884,0,'#d1d5d6'),
    pipe(.075,.093,.051,8,0,.014,0,'#878780'),
    ...[.74,.36].map(y=>pipe(.057,.057,.087,8,0,y,0,'#cccfca'))];
  add('Guardrail posts',post,posts,metal,132,true);
  const joints=[];
  for(const y of [.74,.36])for(const side of [-1,1]){
    joints.push(pipe(.012,.012,.012,6,.057*side,y,0,'#66635d',0,Math.PI/2));
  }
  joints.push(pipe(.048,.048,.009,8,0,.866,0,'#737472',0,0,true));
  add('Guardrail fittings',joints,posts,neutral,20,false);
  const reflectors=posts.filter(p=>hash2(p.x,p.z)%4===0);
  if(reflectors.length){
    const parts=[pipe(.04,.04,.048,10,0,.8,.073,'#646361',Math.PI/2),
      pipe(.033,.033,.05,10,0,.8,.073,'#fea430',Math.PI/2)];
    add('Guardrail reflectors',parts,reflectors,neutral,32,false);
  }
  return posts;
}
