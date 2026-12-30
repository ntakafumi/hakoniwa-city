import assert from 'node:assert/strict';
import {buildKerbs} from '../src/ground.js';
const scene={size:100,roads:[]};
const surface={heightAt:(x,z)=>.08*x-.03*z};
const build=grateFrames=>buildKerbs(scene,{ground:{}},{...surface,grateFrames}).children;
assert.equal(build([]).length,0);
assert.equal(build([[50,0,1,0]]).length,0);
for(const [dx,dz] of [[1,0],[0,-1],[.6,.8]]){
 const bars=build([[1,-1,dx,dz]]);
 assert.equal(bars.length,1);
 const {position:p,normal:n}=bars[0].geometry.attributes;
 const spans=[];
 for(let i=0;i<p.count;i+=6){
   const u=[],v=[];
   for(let j=i;j<i+6;j++){
     const x=p.getX(j),z=p.getZ(j);
     assert.ok(Math.abs(p.getY(j)-surface.heightAt(x,z))<.0141);
     u.push((x-1)*dx+(z+1)*dz);v.push((z+1)*dx-(x-1)*dz);
   }
   if(n.getY(i)>.99&&Math.min(...v)<0&&Math.max(...v)>0)spans.push([Math.min(...u),Math.max(...u)]);
 }
 assert.equal(spans.length,6);
 for(let i=1;i<6;i++)assert.ok(Math.abs(spans[i][0]-spans[i-1][1]-.05)<1e-5);
}
console.log('Drain frame: five 50 mm slots, axis and diagonal slopes OK');
