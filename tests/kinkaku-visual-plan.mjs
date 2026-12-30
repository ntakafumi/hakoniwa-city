import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Batch} from '../src/mesh.js';
import {buildScene} from '../src/spec.js';
import {buildSurface} from '../src/surface.js';
import {buildingInfo} from '../src/tower-court.js';
import {registerLandmarks,buildLandmarks,placeOf} from '../src/landmarks.js';
import {JAPAN} from '../src/landmarks/japan.js';
import '../src/landmarks/pavilion.js';
const m=JAPAN.find(m=>m.id==='kinkaku'),{visualPlan,...legacy}=m;
assert.equal(JAPAN.filter(q=>q.id===m.id).length,1);
assert.deepEqual(m.gilt,[false,true,true]);
import {kinkakuInput} from './kinkaku-input.mjs'; const raw=kinkakuInput();
const preset=JSON.parse(fs.readFileSync('presets/japan-city.json'));
function verify(model,source=raw){
  registerLandmarks([model]);
  const scene=buildScene(structuredClone(source),preset),surface=buildSurface(scene,preset),batch=new Batch();
  const used=buildLandmarks({scene,surface,batch,info:buildingInfo(scene)});
  return {scene,surface,batch,used:[...used].sort((a,b)=>a-b)};
}
const a=verify(legacy),b=verify(m);
assert.equal(b.scene.landmarksBuilt.filter(s=>s===m.id).length,1);
for(const k of ['water','quiet','modelRecords','landmarksBuilt','buildings','roads'])assert.deepEqual(b.scene[k],a.scene[k],k);
assert.deepEqual(b.used,a.used);
assert.deepEqual(b.surface.solids.list(),a.surface.solids.list());
assert.deepEqual(b.surface.landmarkSites,a.surface.landmarkSites);
const at=placeOf(b.scene,visualPlan.lat,visualPlan.lon),[x,z]=at;
// No new walking space or closure for the surrounding visitor routes.
let samples=0;for(let u=-14;u<=14;u+=.5)for(let v=-12;v<=12;v+=.5){
  for(const mode of ['free','streets'])assert.equal(b.surface.canWalk(x+u,z+v,null,mode),a.surface.canWalk(x+u,z+v,null,mode));samples++;
}
assert.equal(b.surface.canWalk(x,z,null,'free'),false);
let min=Infinity,max=-Infinity,minX=Infinity,maxX=-Infinity,roofDeck=0,tri=0,Ygold=Infinity;
for(const [key,part] of b.batch.parts){
 const pos=part.pos.a.subarray(0,part.pos.n);assert(pos.every(Number.isFinite)&&part.uv.a.subarray(0,part.uv.n).every(Number.isFinite));
 tri+=pos.length/9;
 assert(!key.startsWith('r|slate')&&!key.startsWith('r|kawara'));
 for(let i=0;i<pos.length;i+=3){
  const a=pos[i],y=pos[i+1],c=pos[i+2];min=Math.min(min,y);max=Math.max(max,y);minX=Math.min(minX,a);maxX=Math.max(maxX,a);
  if(key.startsWith('r|kokera')&&a<x-9&&Math.abs(c-z)<4)roofDeck++;
  if(key.startsWith('au|'))Ygold=Math.min(Ygold,y);
 }
}
assert(roofDeck>5);assert(minX<x-11&&maxX<x+10);assert(tri>5000&&tri<40000);
assert(max-min<14&&max-min>12);assert(Ygold-min>3.5);
const empty={...raw,buildings:[]};
const fallbackA=verify(legacy,empty),fallbackB=verify(m,empty);
assert.deepEqual(fallbackA.used,fallbackB.used);assert.deepEqual(fallbackA.scene.modelRecords,fallbackB.scene.modelRecords);
const surfaceArray=x=>[...x.batch.parts].map(([k,v])=>[k,[...v.pos.a.subarray(0,v.pos.n)]]);
assert.deepEqual(surfaceArray(fallbackA),surfaceArray(fallbackB),'clipped/absent mapped plan keeps original model');
console.log('Kinkaku visual plan: identical map, collisions, quiet radius and '+samples+' walk samples; west fishing pavilion and shingle material verified.');
