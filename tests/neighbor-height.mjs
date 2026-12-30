import assert from 'node:assert/strict';
import { estimateNeighborhoodHeights } from '../src/neighbor-height.js';
import { buildingEvidence } from '../src/feature-evidence.js';

const preset={kinds:{house:{floor:3,ground:3},shop:{floor:3,ground:3}}};
const square=(x,z,side=10)=>[[x,z],[x+side,z],[x+side,z+side],[x,z+side],[x,z]];
const known=(x,z,height,id,extra={})=>({rings:[square(x,z)],kind:'house',height,levels:3,known:true,heightSource:'plateau',plateauId:id,...extra});
const target=(extra={})=>({rings:[square(0,0)],kind:'house',height:6,levels:2,known:false,...extra});
const refs=[known(20,0,12,'a'),known(30,0,10,'b'),known(0,40,14,'c'),known(22,0,50,'a'),
  known(12,0,100,'d',{kind:'shop'}),known(12,0,100,'e',{heightSource:'osm'}),
  known(0,-15,100,'f',{rings:[square(0,-15,50)]}),known(210,0,50,'g')];
const protectedRows=[target({known:true}),target({heightSource:'tile'}),target({heightMethod:'storeys'}),target({levelsSource:'plateau'}),target({mappedFields:['levels']}),target({style:{roofShape:'gable'}}),target({roofPlanes:[{}]}),target({minHeight:2}),target({roofOnly:true}),target({inPark:true}),target({precinctOffice:{}}),target({hallUse:{}}),target({kind:'apartment'})];
const original=[...refs,...protectedRows,target()];
const changed=estimateNeighborhoodHeights(original,preset);
for(let i=0;i<original.length-1;i++)assert.strictEqual(changed[i],original[i]);
const estimated=changed.at(-1);
assert.equal(estimated.height,11);
assert.equal(estimated.levels,4);
assert.equal(estimated.known,false);
assert.equal(estimated.heightEstimate.sampleCount,3);
assert.equal(estimated.heightEstimate.median,12);
assert.equal(estimated.heightSource,undefined);
assert.equal(estimated.heightMethod,'neighbor-plateau-median-cap5m');
assert.equal(original.at(-1).height,6);
assert.equal(buildingEvidence({dataSources:{}},estimated).height.status,'estimated');
assert.equal(buildingEvidence({dataSources:{}},estimated).height.source,'rule');
assert.equal(buildingEvidence({dataSources:{}},estimated).height.reference.sampleCount,3);
// Two unique survey references cannot be made into three by duplicate parts.
const tooFew=[refs[0],refs[1],refs[3],target()];
assert.strictEqual(estimateNeighborhoodHeights(tooFew,preset).at(-1),tooFew.at(-1));
// Estimate is not itself allowed to become a measurement, nor is it changed
// by repeating the estimator with the same evidence.
assert.deepEqual(estimateNeighborhoodHeights(changed,preset),changed);
// A negative coordinate across a spatial-bin boundary is still nearby.
const left=target({rings:[square(-105,0)]});
const lrefs=[known(-85,0,8,'x'),known(-125,0,8,'y'),known(-95,22,8,'z')];
assert.equal(estimateNeighborhoodHeights([...lrefs,left],preset).at(-1).height,8);
const fractional=target({height:6.04});
assert(Math.abs(estimateNeighborhoodHeights([...refs,fractional],preset).at(-1).height-fractional.height)<=5);
console.log('neighbor-height: evidence, local range, distinct ids, cap, source, protected geometry and repeatability passed');
