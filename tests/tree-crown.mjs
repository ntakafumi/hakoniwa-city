import assert from 'node:assert/strict';
import fs from 'node:fs';
import {crownGeometry} from '../src/tree-crown.js';
const valid=JSON.parse(fs.readFileSync(new URL('../presets/japan-city.json',import.meta.url))).trees.species;
let count=0;
for(const [kind,spec] of Object.entries(valid)) {
  const t=crownGeometry(kind,spec);
  if(kind==='shrub'||kind.startsWith('potted')){assert.equal(t,null);continue;}
  count++;
  const copy=crownGeometry(kind,spec);
  const cost=t=>((t.fringe?.index.count||0)+t.trunk.index.count)/3;
  assert(cost(t)<2000 && cost(t.far)<500 && cost(t.far)<.37*cost(t),kind);
  for(const band of [t,t.far]){
    for(const g of [band.trunk,band.fringe]){
      assert(g.index.array.every(i=>i<g.attributes.position.count));
      assert(Object.values(g.attributes).every(a=>a.count===g.attributes.position.count && a.array.every(Number.isFinite)));
      g.computeBoundingBox();
      assert(g.boundingBox.max.y<=1.12&&g.boundingBox.min.y>-.095,kind);
    }
    assert(band.fringe.attributes.uv.array.every(v=>v>0&&v<1),kind);
    assert(band.trunk.boundingBox.min.y<.015);
  }
  assert.deepEqual(t.fringe.attributes.position.array,copy.fringe.attributes.position.array);
  assert.deepEqual(t.trunk.attributes.position.array,copy.trunk.attributes.position.array);
  const winter=crownGeometry(kind,{...spec,bare:.72});
  if(['pine','camphor','conifer'].includes(kind))assert(winter.fringe && winter.far.fringe);
  else {
    assert.equal(winter.fringe,null);
    assert.equal(winter.far.fringe,null);
    assert(winter.trunk.index.count>t.trunk.index.count);
    assert.deepEqual(t.trunk.attributes.position.array.slice(0,54),winter.trunk.attributes.position.array.slice(0,54));
  }
}
assert.equal(count,9);
assert.equal(crownGeometry('extension',valid.broadleaf),null);
console.log('Nine canopy profiles, geometry, seasonal leaf drop, repeatability, detail budgets passed');
