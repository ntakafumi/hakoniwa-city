import assert from 'node:assert/strict';
import {groundUpdates} from '../src/ground-update.js';
let clones=0,t=0;
function canvas(){
  const ctx={resetTransform(){},clearRect(){this.complete=false}};
  return {width:2048,height:2048,getContext:()=>ctx,cloneNode(){clones++;return canvas()}};
}
const levels=[36,130].map(span=>{
  const image=canvas();
  return {span,canvas:image,texture:{image},at:null,rect:{set(...v){this.v=v}}};
});
function* paint(ctx,x,z,span,pixels){
  assert.equal(pixels,2048);
  ctx.v=[x,z,span,1];
  yield;
  yield;
  ctx.complete=true;
}
const step=groundUpdates(levels,paint,()=>t+=2);
const move=(x,z=0)=>{
  step({x,z});
  for(const l of levels)if(l.at){
    assert(l.ctx.complete);
    assert.deepEqual(l.rect.v,l.ctx.v);
    assert.equal(l.texture.image,l.canvas);
    assert.equal(l.ctx,l.canvas.getContext());
  }
  assert.notEqual(levels[0].canvas,levels[1].canvas);
};
move(0);move(0);
const [near,mid]=levels,old=near.canvas;
move(8);move(8);
assert.equal(near.canvas,old);
move(8);
assert.notEqual(near.canvas,old);
assert.deepEqual(near.at,[8,0]);
move(16);move(-55,64);move(-55,64);
assert.deepEqual(near.at,[-55,64]);
assert.deepEqual(mid.at,[-55,64]);
for(let i=0;i<300;i++)move(-55+i*.31,64);
for(let i=0;i<6;i++)move(38,64);
for(const l of levels)assert(Math.abs(l.at[0]-38)<l.span*.2);
assert.equal(clones,1);
console.log('Ground staging, cancellation, teleport and canvas reuse passed');
