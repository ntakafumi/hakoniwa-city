import * as THREE from 'three';
import { clipLineRect } from './geo.js';
import { C } from './surface.js';

// Only the plan is mapped. Clearance, structure and colours are inferred.
// No vehicle or physics is attached to the visual track.
export function parkTracks(scene, surface) {
  const tracks=scene.osm?.parkTracks;
  if (!tracks?.length) return null;
  const half=scene.size/2, parts=[];
  const up=new THREE.Vector3(0,1,0);
  function beam(a,b,r,color) {
    const dir=b.clone().sub(a), length=dir.length();
    if (length<.01) return;
    const matrix=new THREE.Matrix4().compose(a.clone().lerp(b,.5),
      new THREE.Quaternion().setFromUnitVectors(up,dir.normalize()),
      new THREE.Vector3(r,length,r));
    parts.push({matrix,color});
  }
  for (const track of tracks) {
    for (const line of clipLineRect(track.points,-half,-half,half,half)) {
      let last=null, nextSupport=0;
      const clearance=6+Math.max(0,Math.min(4,track.layer||0))*3;
      const path=line.map(([x,z])=>new THREE.Vector3(x,surface.heightAt(x,z)+clearance,z));
      // Resample by arc length so widely spaced OSM nodes do not leave gaps.
      const curve=new THREE.CurvePath();
      for (let i=1;i<path.length;i++) if(path[i].distanceTo(path[i-1])>.01)
        curve.add(new THREE.LineCurve3(path[i-1],path[i]));
      if (!curve.curves.length) continue;
      const steps=Math.ceil(curve.getLength()/2);
      for(let i=0;i<=steps;i++){
        const p=curve.getPoint(i/steps), tangent=curve.getTangent(i/steps);
        const side=new THREE.Vector3(-tangent.z,0,tangent.x).normalize().multiplyScalar(.7);
        const left=p.clone().sub(side), right=p.clone().add(side);
        const ground=surface.heightAt(p.x,p.z);
        if (p.y-ground<4 || surface.classAt(p.x,p.z)===C.BUILDING) {last=null;continue;}
        if(last) {
          beam(last.left,left,.105,0xb73c22);
          beam(last.right,right,.105,0xb73c22);
          beam(last.spine,p.clone().addScaledVector(up,-.36),.21,0x832a13);
        }
        beam(left,right,.09,0x993422);
        const spine=p.clone().addScaledVector(up,-.36);
        beam(p,spine,.11,0x993422);
        if (i>=nextSupport && [C.LOT,C.GRASS,C.WOOD].includes(surface.classAt(p.x,p.z)) &&
            !surface.railAt(p.x,p.z) && !surface.deck.at(p.x,p.z) && !surface.hardAt?.(p.x,p.z)) {
          beam(new THREE.Vector3(p.x,ground,p.z),spine,.24,0x748692);
          nextSupport=i+6;
        }
        last={left,right,spine};
      }
    }
  }
  if (!parts.length) return null;
  const mesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,7),new THREE.MeshStandardMaterial({roughness:.65}),parts.length);
  parts.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new THREE.Color(color));});
  mesh.name='Coaster tracks (mapped plan, estimated height)';
  mesh.receiveShadow=true;
  return mesh;
}
