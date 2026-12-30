import assert from 'node:assert/strict';
import {pageLayout} from '../src/style/sign-atlas.js';
const list=Array.from({length:530},(_,id)=>({id,w:[512,128,1024,53,327][id%5],h:[128,512,128,448,128][id%5]}));
const pages=pageLayout(list);
assert(pages.length<20);
assert.equal(new Set(pages.flatMap(p=>p.items.map(q=>q.id))).size,list.length);
for(const {items,w,h} of pages){
  assert(w<=2048 && h<=2048);
  for (const q of items){
    assert(q.x>=8 && q.y>=8 && q.x+q.w+8<=w && q.y+q.h+8<=h);
    assert.equal(q.w,list[q.id].w);assert.equal(q.h,list[q.id].h);
    for (const r of items) if(r!==q)
      assert(q.x+q.w+16<=r.x || r.x+r.w+16<=q.x || q.y+q.h+16<=r.y || r.y+r.h+16<=q.y);
  }
}
assert.equal(pageLayout([]).length,0);
assert.throws(()=>pageLayout([{w:2048,h:1}]),RangeError);
console.log('Sign atlas resolution, page bounds and gutters passed');
