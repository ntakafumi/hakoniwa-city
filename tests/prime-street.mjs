import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
const src=readFileSync(new URL('../src/play.js',import.meta.url),'utf8');
const scene3=new THREE.Scene(), camera=new THREE.PerspectiveCamera(), mirror=new THREE.PerspectiveCamera();
const city=new THREE.Group(),environment=new THREE.Group(),world={city,environment};
scene3.add(city,environment);
for(const n of ['Bicycles','Bicycles','Lot weeds','Vending glass','Grass stalks']){
 const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial(),1);
 mesh.name=n;(n==='Bicycles'?city:environment).add(mesh);mesh.visible=false;
}
let calls=[],linked=0;
const renderer={compile(batch,view,scene){
 assert.equal(scene,scene3);
 calls.push([view===camera,...batch.children.map(o=>o.name)]);
 return new Set(batch.children.map(o=>o.material));
},properties:{get(){return {currentProgram:{getUniforms(){linked++}}}}}};
const fn=Function('THREE','renderer','scene3','camera','world',src.slice(src.indexOf('  let primeMain='),src.indexOf('  let world ='))+
 'return {main:primeMainStreet,wet:v=>primeStreet(v,true),reset:()=>{primeMain=primeWet=true}}')(THREE,renderer,scene3,camera,world);
fn.main();assert.equal(calls.length,0);
fn.reset();fn.wet(mirror);fn.wet(mirror);fn.main();fn.main();
assert.deepEqual(calls,[[false,'Bicycles','Vending glass'],[true,'Lot weeds']]);assert.equal(linked,3);
for(const parent of [city,environment])for(const m of parent.children){assert.equal(m.parent,parent);assert.equal(m.visible,false)}
assert.equal(city.children.length+environment.children.length,5);
fn.reset();fn.main();assert.equal(linked,4);
city.clear();environment.clear();fn.reset();fn.main();fn.wet(mirror);assert.equal(linked,4);
console.log('First-use compilation per view, batch deduplication, unchanged parents, new town and empty fallback passed');
