import assert from 'node:assert/strict';
import {buildKerbs} from '../src/ground.js';

const scene={roads:[],size:100};
const ring=[[0,0],[1,0],[2,0],[2,14],[1,14],[0,14]];
const surface={heightAt:x=>.05*x,plantingPlots:[{ring}]};
const build=overrides=>buildKerbs(scene,{ground:{}},{...surface,...overrides}).children;
assert.equal(build({plantingPlots:[]}).length,0);
assert.equal(build({restAreas:[{x:1,z:0,dx:1,dz:0,side:1}]}).length,0);
assert.equal(build({heightAt:x=>.3*x}).length,0);
const edges=build({});
assert.equal(edges.length,1);
const {position:p,normal:n}=edges[0].geometry.attributes;
let top=0;
for(let i=0;i<p.count;i++){
 const x=p.getX(i),z=p.getZ(i),rise=p.getY(i)-.05*x;
 assert.ok(Math.abs(z)<.071&&Math.abs(x-1)>.0049);
 assert.ok(rise<.06001&&rise>-.04501);
 if(n.getY(i)>.99){assert.ok(Math.abs(rise-.06)<1e-6);top++}
}
assert.ok(top>0);
console.log('Lawn kerbs follow slope, leave joints and rest bays clear');
