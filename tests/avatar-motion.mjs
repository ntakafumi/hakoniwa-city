import assert from 'node:assert/strict';
import {namedMotion} from '../src/style/avatar-motion.js';
import {sparsePositions,parseAvatar} from '../src/style/sparse-avatar.js';
import {packDeltas} from '../src/style/sparse-morph.js';
import {guideFigure} from '../src/guide-figure.js';
import {Box3} from 'three';
const actions=['Rig|Walking_Backwards','Rig|Walking.001','Armature|Standing','Base_RunFast','跳躍','Catwalk'].map(name=>({name}));
for(const [i,state] of ['walk','idle','run','jump'].entries())
  assert.equal(namedMotion(actions,state),actions[i+1]);
assert(!namedMotion([actions[0],actions[5]],'walk'));
assert(!namedMotion([],'idle'));
const count=1500;
const targets=Array.from({length:7},(_,k)=>{
  const array=new Float32Array(count*3);
  for(let i=k;i<300;i+=7)array[i*3+k%3]=(k-2)*.007;
  return {array,itemSize:3,count};
});
const {ids,pixels}=packDeltas(targets,count);
for(let i=0;i<count;i++)for(let k=0;k<7;k++)for(let d=0;d<3;d++)
  assert.equal(ids[i]?pixels[((ids[i]-1)*7+k)*4+d]:0,targets[k].array[i*3+d]);
targets[0].array.fill(1);
assert.equal(packDeltas(targets,count),null);

const walker=guideFigure(), group=walker.group;
const limbs=group.children.filter(c=>c.isInstancedMesh);
const feet=group.children.filter(c=>c.isBone);
assert.equal(feet.length,2);
assert(limbs.length<=6);
assert(!group.getObjectByProperty('isSkinnedMesh',true));
assert(limbs.reduce((sum,m)=>sum+m.count*m.geometry.index.count/3,0)<9000);
const start=new Box3().setFromObject(group);
assert(Math.abs(start.max.y-1.7)<.002);
assert(Math.abs(start.min.y)<.003);
const initial=limbs.map(m=>m.instanceMatrix.array.slice());
const heights=[];
let spread=0;
for(let i=0;i<240;i++){
  const run=i>=90,grounded=i<150||i>=180;
  walker.update(1/60,(run?10:4.6)/60,run,grounded);
  for(const m of limbs)assert(m.instanceMatrix.array.every(Number.isFinite));
  const [a,b]=feet.map(f=>f.position);
  if(i<150)spread=Math.max(spread,Math.abs(a.z-b.z));
  if(i===173)assert(a.y>.18&&b.y>.18);
  heights.push(Math.min(a.y,b.y));
}
assert(spread>.45&&Math.min(...heights)>.078);
for(let i=0;i<120;i++)walker.update(1/60,0,false,true);
for(const foot of feet)assert(Math.abs(foot.position.z)<.001,'a blocked walker returns to rest');
walker.reset();
limbs.forEach((m,i)=>assert.deepEqual(m.instanceMatrix.array,initial[i]));
console.log('Standard walker dimensions, gait, foot contact, jump and reset passed');

// Direct glTF sparse rows and the stock dense loader must describe the
// same positions, including tiny corrections and disjoint index sets.
const vertices=32000;
const rows=Array.from({length:5},(_,k)=>({
  indices:new Uint16Array([1,19+k,210+k,vertices-1]),
  values:new Float32Array([.001,-2e-7,k,0,0,0,.3*k,.5,3,1,2,3])
}));
const dense=rows.map(({indices,values})=>{
  const array=new Float32Array(vertices*3);
  indices.forEach((v,i)=>array.set(values.subarray(i*3,i*3+3),3*v));
  return {array,itemSize:3,count:vertices};
});
const standard=packDeltas(dense,vertices),fast=sparsePositions(rows,vertices);
assert.equal(fast.active,standard.active);
for(let i=0;i<vertices;i++)for(let j=0;j<5;j++)for(let k=0;k<3;k++){
  const delta=(p)=>p.ids[i]?p.pixels[((p.ids[i]-1)*5+j)*4+k]:0;
  assert.equal(delta(fast),delta(standard));
}
for(const bad of [[1,2,2,4],[1,2,4,3],[1,2,3,32000]]){
  assert.equal(sparsePositions([{indices:bad,values:rows[0].values},...rows],vertices),null);
}
assert.equal(sparsePositions(rows,vertices-1),null);
assert.equal(sparsePositions(rows.slice(0,3),vertices),null);
assert.equal(sparsePositions([{indices:[1],values:[1]},...rows],vertices),null);

// Exercise the plugin contract with a small, synthetic glTF description.
// An unsupported mesh is re-read from the original source, never shown
// with placeholder morphs.
let parses=0;
const mockFile={nodes:[{mesh:0,skin:0}],buffers:[{byteLength:500}],
  meshes:[{primitives:[{attributes:{POSITION:0,JOINTS_0:9,WEIGHTS_0:10},
    targets:rows.map((_,i)=>({POSITION:i+1}))}]}],
  accessors:[{count:vertices},...rows.map((_,i)=>({count:vertices,type:'VEC3',componentType:5126,
      sparse:{count:4,indices:{componentType:5123,bufferView:i*2},values:{bufferView:i*2+1}}}))],
  bufferViews:rows.flatMap(r=>[r.indices,r.values].map(a=>({buffer:0,byteLength:a.byteLength})))};
class MockLoader{
  register(create){this.create=create;}
  async parseAsync(file){
    parses++;
    const json=structuredClone(file);
    if(this.create)await this.create({json,getDependency(type,i){
      assert.equal(type,'bufferView');
      return rows[i>>1][i%2?'values':'indices'].buffer;
    }}).beforeRoot();
    return {scene:{traverse(fn){
      fn({isMesh:true,isSkinnedMesh:true,material:{isMeshStandardMaterial:!file.unsupported},
        geometry:{morphTargetsRelative:true,attributes:{position:{count:vertices}},
          morphAttributes:{position:rows}},morphTargetInfluences:Array(5).fill(0)});
    }},json};
  }
}
const direct=await parseAvatar(MockLoader,mockFile);
const packed=direct.atlas;
assert.equal(packed.compact,true);
assert.equal(packed.active,fast.active);
for(let i=0;i<vertices;i++){
  const first=packed.ids[i]-1, count=first<0?0:Math.floor(packed.pixels[first*4+3]/64);
  let offset=0;
  for(let k=0;k<rows.length;k++){
    const expected=dense[k].array.slice(3*i,3*i+3);
    if(!expected.some(Boolean))continue;
    const pos=(first+offset++)*4;
    assert.equal(packed.pixels[pos+3],count*64+k);
    assert.deepEqual(packed.pixels.slice(pos,pos+3),expected);
  }
  assert.equal(offset,count);
}
assert.equal(parses,1);
assert.equal(mockFile.accessors.length,6);
assert.equal(direct.data.json.accessors.length,7);
const unsupported=await parseAvatar(MockLoader,{...mockFile,unsupported:true});
assert(!unsupported.atlas);
assert.equal(parses,3);
assert.equal(unsupported.data.json.accessors.length,6);
for(const file of [{...mockFile,extensionsUsed:['X']},{...mockFile,nodes:[{mesh:0,skin:0,weights:[.1]}]},
                   {...mockFile,buffers:[{uri:'a.bin'}]},{...mockFile,meshes:[{},{}]}]){
  assert(!(await parseAvatar(MockLoader,file)).atlas);
}
console.log('Direct sparse positions, unsupported material and ordinary GLB fallbacks passed');
