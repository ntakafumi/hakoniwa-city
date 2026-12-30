import assert from 'node:assert/strict';
import * as THREE from 'three';
import { treeDistance } from '../src/tree-distance.js';
import {instanced} from '../src/mesh.js';
const lod=treeDistance(),near=new THREE.BoxGeometry(),far=new THREE.IcosahedronGeometry(1,0),material=new THREE.MeshStandardMaterial();
const a=[{x:4,y:0,z:2,scale:8,color:'#ffca60'},{x:48,y:7,z:3,scale:9,color:'#34cba8'}];
const b=[{x:175,y:9,z:10,scale:10,color:'#d97933'}];
const tree=instanced(near,material,a,'Tree'),other=instanced(near,material,b,'Tree');
const group=new THREE.Group();
lod.add(a,[[tree,far]]);lod.add(b,[[other,far]]);lod.prepare(group);
assert.equal(group.children.length,1);
const batch=group.children[0];
const at=(x=0,y=2,z=0)=>({x,y,z});
lod.update(at(100));assert(tree.visible);
lod.update(at(155));assert(!tree.visible && other.visible);
assert.equal(batch.count,2);
assert.deepEqual(batch.instanceMatrix.array.slice(0,32),tree.instanceMatrix.array);
lod.update(at(140));assert(!tree.visible);
lod.update(at(105));assert(tree.visible);
lod.update(at(0,190));assert(!tree.visible && !other.visible);
assert.equal(batch.count,3);
assert.deepEqual(batch.instanceColor.array.slice(6),other.instanceColor.array);
const version=batch.instanceMatrix.version;
lod.update(at(0,191));assert.equal(batch.instanceMatrix.version,version);
await lod.fullResolution(async()=>{
  assert(tree.visible && other.visible && !batch.visible);
  lod.update(at(-180));
  await lod.fullResolution(async()=>assert(tree.visible));
  assert(tree.visible);
});
assert(!tree.visible && batch.visible);
await assert.rejects(lod.fullResolution(()=>{throw Error('cancelled');}));
assert(!tree.visible && !other.visible && batch.visible);
lod.update(at(102));assert(tree.visible && other.visible && !batch.visible);
lod.dispose();
console.log('Tree cell batching, transforms, hysteresis and export passed');

// Culling never changes the instanced geometry used for shadows or for a
// different camera. Visible instances must retain the matching colour.
const park=treeDistance(),forest=new THREE.Group(),oak=new THREE.BoxGeometry(1,1,1);
const eye=new THREE.PerspectiveCamera(52,16/9,.25,720),reflection=eye.clone(),otherView=eye.clone();
const locations=[];
for(let i=0;i<180;i++){
  const angle=i*Math.PI/90;
  locations.push({x:Math.sin(angle)*190,z:Math.cos(angle)*190,y:i%46,
    sx:1+i%5,sy:5+i%9,sz:1+i%7,rot:angle*.73,color:new THREE.Color((i+1)/180,.2,.3)});
}
// Use separate small cells sharing a far buffer where possible.
for(const p of locations){
  const trunk=instanced(near,material,[p],'Oak');
  park.add([p],[[trunk,oak]]);
}
park.prepare(forest);
park.update(at());
function visibleIds(cam){
  const ids=new Set(),m=new THREE.Matrix4(),c=new THREE.Color();
  for(const mesh of forest.children){
    const full=mesh.count;
    mesh.onBeforeRender(null,forest,cam);
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);mesh.getColorAt(i,c);
      const id=Math.round(c.r*180)-1;
      assert(Math.abs(m.elements[12]-locations[id].x)<1e-4);
      ids.add(id);
    }
    mesh.onAfterRender(null,forest,cam);
    assert.equal(mesh.count,full);
  }
  return ids;
}
const frustum=new THREE.Frustum(),matrix=new THREE.Matrix4(),box=new THREE.Box3();
const up=new THREE.Vector3(0,1,0),centre=new THREE.Vector3();
for(const aspect of [.44,1,16/9,2.5])for(const tilt of [0,-.4,-.95,-1.56,.34]){
  eye.aspect=aspect;eye.updateProjectionMatrix();eye.position.set(.31,14,-1.7);
  eye.rotation.set(tilt,2*aspect,tilt*.14,'YXZ');
  park.select(eye,reflection);
  const ids=visibleIds(eye);
  if(!tilt)assert(ids.size>10 && ids.size<locations.length*.6);
  assert.equal(visibleIds(otherView).size,locations.length);
  assert.deepEqual(visibleIds(reflection),ids);
  reflection.position.copy(eye.position);reflection.position.y*=-1;
  eye.getWorldDirection(centre);centre.y*=-1;
  reflection.up.copy(up).applyQuaternion(eye.quaternion);reflection.up.y*=-1;
  reflection.lookAt(centre.add(reflection.position));
  reflection.projectionMatrix.copy(eye.projectionMatrix);reflection.updateMatrixWorld();
  for(const cam of [eye,reflection]){
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    for(const [i,p] of locations.entries()){
      matrix.makeRotationY(p.rot).scale(centre.set(p.sx,p.sy,p.sz)).setPosition(p.x,p.y,p.z);
      box.copy(oak.boundingBox).applyMatrix4(matrix);
      // If any corner is visible to either camera the tree must survive.
      for(let k=0;k<8;k++){
        const point=centre.set(k&1?box.min.x:box.max.x,k&2?box.min.y:box.max.y,k&4?box.min.z:box.max.z);
        if(frustum.containsPoint(point))assert(ids.has(i));
      }
    }
  }
}
park.select(null);
assert.equal(visibleIds(eye).size,locations.length);
park.dispose();
console.log('Distant tree colour, shadows, portrait, steep and mirrored views passed');

await import('./far-rotation.mjs');
