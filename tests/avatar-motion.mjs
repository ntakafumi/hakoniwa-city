import assert from 'node:assert/strict';
import {namedMotion} from '../src/style/avatar-motion.js';
import {packDeltas} from '../src/style/sparse-morph.js';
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
