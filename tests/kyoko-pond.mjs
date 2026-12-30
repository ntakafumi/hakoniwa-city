import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildScene} from '../src/spec.js';
import {buildSurface} from '../src/surface.js';
import {pointInPolygon,polygonArea,pointInRing} from '../src/geo.js';
import {kyokoMask,kyokoPond} from '../src/style/kyoko-pond.js';
const preset=JSON.parse(fs.readFileSync('presets/japan-city.json'));
import {kinkakuInput} from './kinkaku-input.mjs'; const raw=kinkakuInput();
const scene=buildScene(raw,preset),s=buildSurface(scene,preset);
const water=JSON.stringify(scene.water),wet=s.wet.data.slice();
const p=kyokoPond(scene),mask=kyokoMask(scene,s.wet);
assert(p&&mask&&p.rings.length===6);const hits=[0,0,0,0,0];
let masked=0,otherWater=0;
for(let i=0;i<mask.length;i++){
  const q=s.wet.center(i),inside=pointInPolygon(...q,p.rings);
  assert.equal(mask[i],inside&&wet[i]?255:0,'only actual pond wet cells are styled');
  if(mask[i])masked++;
  for(let h=0;h<5;h++)if(pointInRing(...q,p.rings[h+1])){assert.equal(mask[i],0);hits[h]++;}
  if(wet[i]&&scene.water.filter(w=>w!==p).some(w=>pointInPolygon(...q,w.rings))) {assert.equal(mask[i],0);otherWater++;}
}
assert(hits.every(h=>h>0),'all five islands checked');assert(otherWater>0);
assert(masked>0);assert.equal(JSON.stringify(scene.water),water);assert.deepEqual(s.wet.data,wet);
assert.equal(kyokoMask({...scene,water:[{...p,rings:p.rings.slice(0,5)}]},s.wet),null,'partial map fallback');
assert.equal(kyokoMask({...scene,water:[p,p]},s.wet),null,'ambiguous map fallback');
assert.equal(kyokoMask({...scene,center:[35,139]},s.wet),null,'no changes in unrelated city');
console.log('Kyoko pond mask',masked,'water cells, five islands',hits,'other water cells left unchanged',otherWater,'mapped sqm',polygonArea(p.rings));
