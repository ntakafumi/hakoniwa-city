import {entryPaving,paintEntry} from '../src/landmarks/entry-paving.js';
import {C} from '../src/surface.js';
import assert from 'node:assert/strict';
const edge={cx:0,cz:0,dx:1,dz:0,nx:0,nz:1,l:6};
const safe={at:()=>false};
const s={grid:{at:(x,z)=>x<0?C.STREET:C.PLAZA},railAt:(x,z)=>z>3,deck:{at:x=>x>2.5},wet:safe};
entryPaving(s,edge,6);
const cells=s.entryPaving[0].tiles;
assert(cells.length>0 && cells.every(t=>t.x>=.29&&t.x<=2.21&&t.z<2.71));
let a=0;const ctx={save(){},restore(){},transform(){a++},fillRect(){}};
paintEntry(ctx,s,-10,-10,20);assert.equal(cells.length,a);
for(const kind of [C.RAIL,C.GRASS,C.BUILDING,C.WATER,C.LOT,C.STEPS,C.LANE]){
 const b={...s,grid:{at:()=>kind},entryPaving:null};
 entryPaving(b,edge,6);assert(!b.entryPaving);
}
for(const blocked of ['wet','deck','deck2']){
 const b={...s,[blocked]:{at:()=>true},entryPaving:null};
 entryPaving(b,edge,6);assert(!b.entryPaving);
}
console.log('Entry slabs pass road, vegetation, water, railway, upper deck and tile clipping checks');
