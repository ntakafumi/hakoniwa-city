import assert from 'node:assert/strict';
import * as T from 'three';
import {characterFill} from '../src/style/street-light.js';
function check(width,n,transparent=false,custom=false){
 const m=new T.MeshStandardMaterial({map:new T.Texture({width,height:width}),transparent});
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(new Float32Array(3*n),3));
 const obj=new T.Mesh(g,m);
 characterFill(new T.Matrix4()).install(obj);
 const s={...T.ShaderLib.standard,uniforms:{}};
 if(custom)s.vertexShader=s.vertexShader.replace('#include <uv_pars_vertex>','');
 m.onBeforeCompile(s,{});
 const use=width>=2048&&n>80000&&!transparent&&!custom;
 for(const src of [s.vertexShader,s.fragmentShader]){
  assert.equal(src.split('centroid varying vec2 vMapUv;').length-1,Number(use));
  assert(!src.includes('centroid varying vec2 vUv;'));
 }
 assert.equal(m.map.image.width,width);
 assert.equal(m.map.generateMipmaps,true);
}
check(4096,739312);
check(1024,739312);
check(2048,400);
check(2048,100000,true);
check(4096,100000,false,true);
console.log('MSAA centroid on both shader stages for dense opaque atlases, safe fallbacks passed');
