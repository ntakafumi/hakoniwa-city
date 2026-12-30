import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(process.argv[2]||'play/three/build/three.module.js','utf8');
const start=source.indexOf('function getUniformList( materialProperties )');
const end=source.indexOf('\n\t\t}',start);
assert(start>0&&end>start);
const listOf=Function('WebGLUniforms',source.slice(start,end+4)+';return getUniformList;')({seqWithValue:(a,v)=>a.filter(x=>x.id in v)});
for(const ids of [['map','normalMap','envMap','emissiveMap'],['envMap','map'],['map'],[],['envMap']]){
 const seq=ids.map(id=>({id})),values=Object.fromEntries(ids.map(id=>[id,true]));
 const p={currentProgram:{getUniforms:()=>({seq})},uniforms:values,uniformsList:null};
 const out=listOf(p);
 assert.deepEqual(out,[...seq.filter(u=>u.id==='envMap'),...seq.filter(u=>u.id!=='envMap')]);
 assert.equal(out,listOf(p));assert.deepEqual(seq.map(u=>u.id),ids);
 delete values.envMap;p.uniformsList=null;
 assert.deepEqual(listOf(p),seq.filter(u=>u.id!=='envMap'));
}
console.log('shared texture order, cached list, shader change and fallback OK')
