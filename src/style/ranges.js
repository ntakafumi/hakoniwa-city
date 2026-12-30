import * as THREE from 'three';

// Compress the distances of the three DEM profiles into a ring behind
// the playable area. Preserve their angles. This scenery has no collision
// surface and must not become a selectable building or a GIS observation.
export function ridgePanorama(scene,preset,baseY,radius) {
  const bands=scene.horizon?.bands;
  if(!Array.isArray(bands)||bands.length!==3||
     bands.some(a=>!Array.isArray(a)||a.length!==360||a.some(q=>!Number.isFinite(q)||q<0||q>3)))return null;
  const m=preset.mood,weather=preset.conditions?.weather;
  const snow=weather==='snow',cloud=m.night?.75:weather==='rain'?.58:snow?.4:0;
  const sky=new THREE.Color(m.skyHorizon),v=new THREE.Vector3(...m.sunDirection).normalize();
  const tint=sky.clone().multiplyScalar(.34);
  const shade=new THREE.Color(m.night?'#1e2c42':snow?'#93a5b5':'#304857').lerp(tint,.13);
  const sunny=new THREE.Color(m.night?'#363d52':snow?'#c5d5df':'#6d805e').lerp(tint,.09);
  const pos=[],col=[],idx=[];
  const tau=Math.PI/180;
  for(let b=2;b>=0;b--){
    const a=bands[b],R=radius*(1+.15*b);
    const angle=i=>a[(i+360)%360];
    const sample=i=>.13*angle(i-1)+.74*angle(i)+.13*angle(i+1);
    const offset=pos.length/3;
    for(let j=0;j<=720;j++){
      const k=j>>1,t=j/2*tau,dx=Math.sin(t),dz=-Math.cos(t);
      const y=j%2?(sample(k)+sample(k+1))*.5:sample(k);
      const slope=(sample(k+1)-sample(k-1))/(2*tau);
      const light=Math.min(1,Math.max(0,(-v.x*dx-v.z*dz)*.63+v.y*.43-
        Math.max(-.56,Math.min(.56,slope*.45))*(v.x*Math.cos(t)+v.z*Math.sin(t))));
      const air=Math.min(.88,[.19,.47,.69][b]+cloud*.42);
      const ridge=shade.clone().lerp(sunny,light*(1-cloud)*.81).lerp(sky,air);
      const foot=shade.clone().lerp(sky,Math.min(.96,air+.25));
      const flank=ridge.clone().lerp(foot,.38);
      const top=baseY+R*y;
      pos.push(dx*R,baseY-R*.09,dz*R,dx*R,baseY+R*y*.41,dz*R,dx*R,top,dz*R);
      // A zero-angle direction can be open sea. Do not draw a new coast.
      const f=Math.min(1,y*180);
      col.push(foot.r,foot.g,foot.b,0,flank.r,flank.g,flank.b,f,ridge.r,ridge.g,ridge.b,f);
      if(j===720)continue;
      const o=offset+j*3;
      idx.push(o,o+1,o+3,o+1,o+4,o+3,o+1,o+2,o+4,o+2,o+5,o+4);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,4));
  g.setIndex(idx);
  const material=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide});
  material.forceSinglePass=true;
  const ridge=new THREE.Mesh(g,material);
  ridge.userData.ridgePanorama=true;
  return ridge;
}

// This mesh stores apparent elevations, never a surface at the radius of
// the proxy cylinder. A tree 800 m away can lie behind the 666 m proxy.
// Draw the panorama only at cleared depth. Keep depth testing on so it
// cannot cover a canopy, including during the reflection pass.
export function atSkyDepth(material) {
  material.depthWrite=false;
  material.depthTest=true;
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\ngl_Position.z = gl_Position.w;');
  };
  material.customProgramCacheKey=()=>'dem-angular-backdrop';
  return material;
}
