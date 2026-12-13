import assert from 'node:assert/strict';
import {fringeCollector,fringePlan} from '../src/style/fringe.js';

const rect=(x,z)=>[[[x,z],[x+10,z],[x+10,z+6],[x,z+6]]];
const sample=fringeCollector(50);
const a=sample.tile(-500,-500,500);
const b=sample.tile(0,-500,500);
a(rect(-40,-10),22); // inside
a(rect(-57,-10),30); // crossing playable edge
a(rect(-250,-10),15); // too far
a(rect(73,-20),17); // duplicate copy in the neighbour's tile buffer
a(rect(-80,-31),5); // unknown height
b(rect(73,-20),17);
sample.road([[-3,-3],[0,20]],'minor');
sample.road([[-80,-26],[80,-26]],'primary');
sample.road([[1,-80],[1,80]],'rail');
const p=fringePlan(sample.finish(),50);
assert(p.covers(73,-15));
assert.equal(p.tiles.length,2);
assert(!p.covers(90,80));
assert.deepEqual(p.blocks.map(row=>row[5]),[0,17]);
assert.equal(p.roads.length,1);
assert.equal(fringePlan(null,50),null);
assert.equal(fringePlan({tiles:[],blocks:[[NaN]]},50),null);
const limited=fringeCollector(50,125,1);
const tile=limited.tile(-200,-200,400);
tile(rect(-80,3),17);tile(rect(60,10),19);
assert.equal(limited.finish(),null);
console.log('Fringe coverage, seams, unknown heights and overflow passed');
