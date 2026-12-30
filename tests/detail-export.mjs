// Round trip the same shared boxes and indexed trim used in a saved city.
import assert from 'node:assert/strict';
import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Batch, FineBatch, cityBlocks} from '../src/mesh.js';

globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class {};
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend?.(); }
};
const city=new T.Group(), raw=new Batch(), fine=new FineBatch(raw);
for (const x of [-72, 61]) for (let i=0;i<240;i++) {
  const key=i%2?'c|#923834':'c|#4c5d65';
  fine.box(key,x+i*.03,3+i*.02,13,Math.cos(i),Math.sin(i),.15,.03,.10,{bottom: i%2===0});
  raw.box(key,x+i*.09,10,9,.8,-.6,.2,.4,.8);
}
const trim=raw.meshes(()=>new T.MeshStandardMaterial()).flatMap(cityBlocks);
city.add(...fine.meshes(),...trim);
city.children.forEach((part,i)=>{part.name='part'+i;});
const file=await new GLTFExporter().parseAsync(city,{binary:true});
const {scene}=await new GLTFLoader().parseAsync(file,'');
let count=0, instances=0;
const a=new T.Matrix4(), b=new T.Matrix4();
for(const part of city.children){
  const next=scene.getObjectByName(part.name);
  assert(next);
  if(part.isInstancedMesh){
    assert(next.isInstancedMesh && next.instanceColor);
    assert.equal(next.count,part.count);
    for(let i=0;i<part.count;i++) {
      part.getMatrixAt(i,a);
      next.getMatrixAt(i,b);
      for(let k=0;k<16;k++) assert(Math.abs(a.elements[k]-b.elements[k])<1e-5);
    }
    assert.deepEqual(next.instanceColor.array,part.instanceColor.array);
    instances+=next.count;
  }
  const left=part.geometry, right=next.geometry;
  assert.equal(left.index.count,right.index.count);
  for(let j=0;j<left.index.count;j++) assert.equal(left.index.getX(j),right.index.getX(j));
  for(const key in left.attributes){
    const u=left.attributes[key],v=right.attributes[key];
    assert.equal(v.count,u.count);
    assert.equal(v.itemSize,u.itemSize);
    for(let i=0;i<u.count;i++)for(let k=0;k<u.itemSize;k++)
      assert(Math.abs(u.getComponent(i,k)-v.getComponent(i,k))<1e-6,key+' '+i+' '+k);
  }
  count++;
}
assert.equal(instances,480);
assert.equal(count,5);
console.log('Three r'+T.REVISION+': GLB positions, transforms, colours, normals and UVs retained for',instances,'parts and indexed trim');

