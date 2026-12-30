import assert from 'node:assert/strict';
import * as THREE from 'three';
import {posePair,prefix} from '../src/style/frame-uploads.js';
const a=new THREE.InstancedBufferAttribute(new Float32Array(160),16);
prefix(a,3);assert.deepEqual(a.updateRanges,[{start:0,count:48}]);
prefix(a,0);assert.equal(a.version,1);
prefix(a,9);assert.deepEqual(a.updateRanges,[{start:0,count:144}]);
const root=new THREE.Group(),joint=new THREE.Bone(),s=new THREE.Skeleton([joint]);
s.computeBoneTexture();
for(let i=0;i<2;i++){const m=new THREE.SkinnedMesh();m.bind(s);root.add(m)}
const pair=posePair(),standard=s.update;
const custom=new THREE.Skeleton(),other=new THREE.SkinnedMesh();
let called=0;custom.update=()=>called++;other.bind(custom);root.add(other);
for(const mirrored of [true,false,true]){
 joint.position.x++;joint.updateMatrixWorld();
 const before=s.boneTexture.version;
 pair.begin(root);
 try{
  if(mirrored)s.update();
  s.update();
  custom.update();custom.update();
  assert.equal(s.boneTexture.version,before+1);
  assert.equal(s.boneMatrices[12],joint.position.x);
 }finally{pair.end()}
 assert.equal(s.update,standard);assert(!Object.hasOwn(s,'update'));
}
assert.equal(called,6);
const next=new THREE.Group();pair.begin(next);
assert.equal(s.update,standard);pair.end();
pair.begin(root);pair.end();assert.equal(s.update,standard);
console.log('Prefix, shared skeleton, main-only pose, replacement, custom update and restoration passed');
