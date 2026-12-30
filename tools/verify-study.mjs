import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildScene} from '../src/spec.js';
import {createSpatialIndex} from '../src/spatial-index.js';
const bytes=readFileSync(process.argv[2] || 'play/koenji.json');
const preset=JSON.parse(readFileSync('presets/japan-city.json'));
function check(withRegional){
 const raw=JSON.parse(bytes);
 if(!withRegional) delete raw.regional;
 const scene=buildScene(raw,structuredClone(preset));
 const idx=createSpatialIndex({scene,surface:{heightAt:()=>0,landmarkSites:[]}});
 const q={at:[0,0],layer:'building',radius:80};
 const all=idx.search(q), provided=idx.search({...q,includeEstimated:false}),pl=idx.search({...q,source:'plateau'});
 const keys=xs=>xs.map(h=>h.feature.key);
 assert(all.total>0);
 assert.deepEqual(keys(provided.hits),keys(all.hits.filter(h=>h.feature.fields.height.status!=='estimated')));
 assert.equal(all.total,provided.total+provided.excluded);
 if(!withRegional)assert.equal(pl.total,0);
 const chosen=(pl.hits[0]||all.hits[0]).feature;
 assert.deepEqual(idx.get(chosen.key).fields.height,chosen.fields.height);
 return {withRegional,total:all.total,withoutEstimated:provided.total,excluded:provided.excluded,plateau:pl.total,key:chosen.key,height:chosen.fields.height};
}
const results=[check(true),check(false)];
assert.deepEqual(results,[check(true),check(false)]);
console.log(JSON.stringify({sha256:createHash('sha256').update(bytes).digest('hex'),radius:80,at:[0,0],results},null,2));
