import assert from 'node:assert/strict';
import fs from 'node:fs';
import {matchRoadWidths,validObservedRoadWidths} from '../src/road-width-evidence.js';
import {buildScene} from '../src/spec.js';
import {buildSurface} from '../src/surface.js';
import {createSpatialIndex} from '../src/spatial-index.js';
import {exportSim} from '../src/sim-export.js';
const line=(x=0,z=0,end=30)=>[[x,z],[x+end,z]];
const road=(points=line(),more={})=>({class:'minor',subclass:'',layer:0,oneway:0,points,...more});
const way=(width=3,points=line(),more={})=>({id:1,highway:'residential',layer:0,oneway:0,bridge:false,width,points,...more});
const matched=(r,w)=>matchRoadWidths([r],[w]).get(r);
assert.deepEqual(matched(road(),way()),{width:3,way:1,maxDistance:0,projectedLengthRatio:1,along:1});
assert.equal(matched(road(line(),{oneway:1}),way(3,line().reverse(),{oneway:-1})).along,-1);
for(const [a,b] of [
  [road(line(),{oneway:1}),way(3,line().reverse(),{oneway:1})],
  [road(),way(3,[[15,-30],[15,30]])], [road(),way(3,line(0,1.1))],
  [road(line(),{width:5}),way()],[road(line(),{class:'path'}),way()],
  [road(),way(3,line(),{highway:'footway'})],[road(line(),{brunnel:'tunnel'}),way()],
  [road(),way(3,line(),{bridge:true})],[road(),way(3,line(),{layer:-1})],
  [road(),way(3,line(),{widthIneligible:true})],[road(),way(3,line(),{busOnly:true})],
  [road(line(),{lanes:2}),way(3)],[road(),way('3')],[road(),way(1.6)],[road(),way(30)],
  [road(),way(3,line(0,0,14))]
])assert.equal(matched(a,b),undefined);
assert.equal(matched(road(line(8,0,15)),way()).way,1);
const a=road(),b=road(line(0,.4));
assert.equal(matchRoadWidths([a,b],[way()]).size,0);
assert.equal(matchRoadWidths([a,road(line(0,.4),{class:'service'})],[way()]).size,0);
assert.equal(matchRoadWidths([a],[way(),way(null,line(0,.5),{id:2,highway:'service'})]).size,0);
assert.equal(matchRoadWidths([a],[way(),way(null,line(0,.5),{id:2})]).size,0);
assert.equal(matchRoadWidths([a],[way(3,line(0,0,14)),way(3,line(14,0,16),{id:2})]).size,0);
assert.equal(matchRoadWidths([road(line(0,0,14)),road(line(14,0,16))],[way()]).size,2);
const preset=JSON.parse(fs.readFileSync(new URL('../presets/japan-city.json',import.meta.url)));
const raw={format:'hakoniwa-raw-v1',name:'test',size:100,center:[35,139],roads:[road()],rails:[],buildings:[],areas:[],water:[],waterways:[],pois:[],trees:[],osm:{ways:[way()],fetched:'2026-12-20'}};
const scene=buildScene(raw,preset), noEvidence={...scene};delete noEvidence.roadWidthEvidence;
assert.equal(scene.roads[0].width,5);
assert.equal(scene.roadWidthEvidence[0].observedWidth,3);
assert.equal(scene.roadWidthEvidence[0].renderedWidth,5);
assert.equal(scene.roadWidthEvidence[0].disposition,'tag-narrower-not-applied');
const field=createSpatialIndex({scene}).get('road:0').fields;
assert.equal(field.width.value,5);assert.equal(field.width.status,'estimated');
assert.equal(field.observedWidth.value,3);assert.equal(field.observedWidth.status,'recorded');
assert.equal(field.observedWidth.validation,'tag-recorded-not-field-verified');
assert.equal(field.observedWidth.reference,'https://www.openstreetmap.org/way/1');
const stale=structuredClone(scene);stale.roads[0].points[0][0]+=.1;
assert.equal(validObservedRoadWidths(stale).length,0);
assert.equal(createSpatialIndex({scene:stale}).get('road:0').fields.observedWidth,undefined);
const surface=buildSurface(scene,preset),baselineSurface=buildSurface(noEvidence,preset);
assert.deepEqual(surface.grid.data,baselineSurface.grid.data);
assert.deepEqual(surface.wet.data,baselineSurface.wet.data);
const x=exportSim({scene,surface,preset}).json, y=exportSim({scene:noEvidence,surface:baselineSurface,preset}).json;
assert.equal(x.roadWidthEvidence[0].observedWidth,3);assert.equal(x.roads[0].width,5);
const {roadWidthEvidence,...remainder}=x;
assert.notEqual(remainder.meta.fingerprint,y.meta.fingerprint,'metadata is included in the export identity');
delete remainder.meta.fingerprint;delete y.meta.fingerprint;
assert.equal(JSON.stringify(remainder),JSON.stringify(y));
for(const [name,expected] of [['asakusa',4],['miyajima',3],['koenji',0],['ueno',0],['fushimi',0],['horyuji',0],['kiyomizu',0],['todaiji',0]]){
  const p=new URL('../play/'+name+'.json',import.meta.url);if(!fs.existsSync(p))continue;
  const data=JSON.parse(fs.readFileSync(p)),before=JSON.stringify(data),model=buildScene(data,preset);
  assert.equal(validObservedRoadWidths(model).length,expected,name);
  const baselineRaw=structuredClone(data);for(const w of baselineRaw.osm?.ways||[])delete w.width;
  const control=buildScene(baselineRaw,preset);
  const {roadWidthEvidence:e,osm:m,...newCore}=model,{osm:o,...oldCore}=control;
  assert.equal(JSON.stringify(newCore),JSON.stringify(oldCore),name+' core geometry unchanged');
  assert.equal(JSON.stringify(data),before,name+' source data unchanged');
}
console.log('Observed OSM road width: 7 source-backed observations, strict no-false-match guards, separate width fields, stale identity rejection and unchanged scene/surface/export core passed');
