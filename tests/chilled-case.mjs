import assert from 'node:assert/strict';
import {chilledCase} from '../src/chilled-case.js';
for(const half of [.30,.4,.5]){
  const boxes=[],glass=[];
  chilledCase((...args)=>boxes.push(args),{quad:(...args)=>glass.push(args)},(x,d,y)=>[x,y,d],{dx:1,dz:0,nx:0,nz:1},2,.42,5,half,313);
  assert.equal(glass.length,3);
  for(const [,x,z,y,w,h,d] of boxes){
    assert(w>0&&h>0&&d>0);
    assert(Math.abs(x-2)+w<=half+.0001);
    assert(Math.abs(z-.42)+d<=.305);
    assert(y-h>=4.999&&y+h<6.2);
  }
}
console.log('Display case geometry and footprint passed');
