import assert from 'node:assert/strict';
import {streetFinish,envelope} from '../src/style/street-finish.js';
import {readBuilding} from '../src/mapped-buildings.js';
import {printSheet} from '../src/shop-print.js';
const tag={'building:material':'brick',start_date:'1973-10'};
const geometry=[[0,0],[0,1],[1,1],[0,0]].map(([lat,lon])=>({lat,lon}));
const old=readBuilding({tags:{building:'yes',...tag},geometry,id:12},Number,Number);
assert.equal(old.fabric,'brick');
assert.equal(old.builtYear,1973);
assert.deepEqual(envelope({start_date:'circa 1930','building:material':'unknown'}),{});
const b={seed:17,...old};
const appearance=streetFinish(b,'office','#ffffff',false);
assert.notEqual(appearance.wall,'#ffffff');
assert.equal(streetFinish(b,'office','#123456',true).wall,'#123456');
assert.equal(streetFinish({...b,fabric:'glass'},'office','#cccccc',false).finish,'curtain');
const noData={seed:456};
assert.deepEqual(streetFinish(noData,'shop','#778899',false),streetFinish(noData,'shop','#778899',false));
assert(!('builtYear' in noData));
// One atlas, eight motifs. Verify trade-specific choices and non-repeating
// neighbouring prints without a DOM or a new per-shop texture.
function printIndex(seed,trade,slot,salt=0){
  let uv;
  printSheet({quad(...args){uv=args.at(-1);}},(x,y)=>[x,y,0],0,1,.2,.3,1,seed,trade,slot,salt);
  assert(uv[0]>0&&uv[2]<1&&uv[1]>0&&uv[3]<1&&uv[0]<uv[2]&&uv[1]<uv[3]);
  return Math.round((uv[0]-.002)/.25)+4*Math.round((1-(uv[3]+.003))/.5);
}
for(const [trade,kind] of [[0,5],[1,7],[3,2],[6,6],[10,0],[11,4]]){
  assert.equal(printIndex(123,trade,0),kind);
  assert.equal(new Set([0,1,2].map(slot=>printIndex(123,trade,slot))).size,3);
}
for(const seed of [1,2,3,123,0xffffffff]){
  const posters=[0,1,2].map(slot=>printIndex(seed,undefined,slot,17));
  assert.equal(new Set(posters).size,3);
  assert(posters.every(i=>[1,3,7].includes(i)));
  assert.deepEqual(posters,[0,1,2].map(slot=>printIndex(seed,undefined,slot,17)));
}
console.log('Street finish and shop-print variation tests passed');
