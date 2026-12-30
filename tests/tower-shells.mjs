import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildScene} from '../src/spec.js';
import {redundantTowers} from '../src/style/tower-shells.js';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const raw=read('examples-local/tokyo-station/raw.json');
const {buildings}=buildScene(raw,read('presets/japan-city.json'));
const select=(bs,exclude=()=>false)=>[...redundantTowers(bs.map((b,i)=>({b,i})),exclude).hidden];
const original=structuredClone(buildings),hidden=select(buildings);
assert.deepEqual(hidden.map(i=>buildings[i].height),[161]);
assert.deepEqual(buildings,original);
const a=buildings[hidden[0]],b=buildings.find(t=>t.height===169);
assert.deepEqual(select([a,b]),[0]);
assert.equal(redundantTowers([{i:0,b:a},{i:1,b}],()=>false).frontages.get(1).trade,'clinic');
assert.deepEqual(select([a,{...b,trade:'books'}]),[]);
assert.deepEqual(select([b,a]),[1]);
const r=b.rings[0];
assert.deepEqual(select([a,{...b,rings:[[...r.slice(1),r[0]].reverse()]}]),[0]);
for(const change of [{minHeight:2},{style:{}},{known:false},{name:'office'},{height:201},
 {rings:[r,r]},{rings:[r.map(([x,z])=>[x+.1,z])]}, {kind:'office'},{roofPlanes:[[]]}]){
 assert.deepEqual(select([a,{...b,...change}]),[]);
}
assert.deepEqual(select([a,b],i=>i===1),[]);
console.log('Tokyo Station: suppressed only a duplicate 161 m shell, retained 169 m shell. Source records unchanged.');
