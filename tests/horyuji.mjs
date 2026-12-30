import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {Batch} from '../src/mesh.js';
import {buildScene} from '../src/spec.js';
import {buildSurface} from '../src/surface.js';
import {localFrame} from '../src/coordinates.js';
import {buildingInfo,findCourts,layCourts} from '../src/tower-court.js';
import {buildLandmarks,registerLandmarks} from '../src/landmarks.js';
import {siteMatch} from '../src/landmarks/site.js';
import {walkingEntrances,approachPoint} from '../src/arrival.js';
import {HORYUJI,CHUMON} from '../src/landmarks/horyuji-sites.js';
import '../src/landmarks/horyuji.js';
const preset=JSON.parse(readFileSync('presets/japan-city.json'));
registerLandmarks(HORYUJI);
function local(scene,m){
  const [x,z]=localFrame(scene.center).toLocal(m.lat,m.lon),a=m.facing*Math.PI/180,c=-Math.cos(a),s=Math.sin(a);
  return (u,v)=>[x+c*u+s*v,z-s*u+c*v];
}
function building(scene,m){
  const [w,d]=m.footprint,xy=local(scene,m);
  return {kind:'temple',height:8,levels:2,rings:[[[w/2,d/2],[-w/2,d/2],[-w/2,-d/2],[w/2,-d/2]].map(p=>xy(...p))]};
}
function synthetic(){
  const scene={name:'Horyuji test',center:[34.6147,135.7342],size:350,credits:[],roads:[],areas:[],water:[],waterways:[],streams:[],rails:[],bridges:[],pois:[],trees:[]};
  scene.buildings=HORYUJI.map(m=>building(scene,m));return scene;
}
function check(scene,detailed,actual=false){
  const info=buildingInfo(scene),p=findCourts(scene,info,HORYUJI);
  for(const m of HORYUJI)assert(siteMatch(scene,info,m),m.id);
  const prepared={...scene,buildings:scene.buildings.filter(b=>!p.overhead.has(b)).flatMap(b=>p.access.footprints.get(b)||b),
    areas:[...scene.areas,...p.access.courts,...[...p.roofs].filter(([,m])=>m.pave).map(([b])=>({kind:'plaza',rings:b.rings}))]};
  const surface=buildSurface(prepared,preset);layCourts(scene,surface,p);surface.landmarkWalk=p.access.clear;
  const batch=new Batch(),used=buildLandmarks({scene,info,surface,batch,detailed});
  assert.equal(used.size,3);
  assert.deepEqual(scene.landmarksBuilt,HORYUJI.map(m=>m.id));
  assert.equal(p.roofs.size,1,'only the middle gate is marked passable');
  let tri=0;
  for(const [key,b] of batch.parts){
    assert.equal(b.pos.n%9,0,key);
    for(const field of [b.pos,b.uv]) assert(field.a.subarray(0,field.n).every(Number.isFinite),key);
    tri+=b.pos.n/9;
  }
  assert(tri>17000&&tri<150000,String(tri));
  assert.deepEqual(surface.landmarkSites.map(b=>b.modelHeight),[16.07,14.44,13.56]);
  const entrances=walkingEntrances(surface);assert.equal(entrances.length,3);
  if(actual)for(const e of entrances)for(const policy of ['free','streets'])assert(approachPoint(surface,policy,e),e.name+' '+policy);
  const at=local(scene,CHUMON);let samples=0;
  for(const u of [-1.75,1.75])for(const lateral of [-.38,0,.38]){
    let previous=null;
    for(let j=-60;j<=60;j++){
      const [x,z]=at(u+lateral,j/10),y=surface.groundAt(x,z,previous);
      assert(surface.canWalk(x,z,y,'free'),`blocked gate ${u+lateral} ${j/10}`);
      if(previous!==null)assert(Math.abs(previous-y)<.35,'unreachable grade transition');
      previous=y;samples++;
    }
  }
  for(const u of [0,-5.25,5.25]){
    const [x,z]=at(u,0),y=surface.groundAt(x,z,null);
    assert(!surface.canWalk(x,z,y,'free'),'central post and outer bays must stay solid');
  }
  // Exact match only: a nearby wrong-sized rectangular outline and a
  // duplicate plausible outline are left to the regular building pipeline.
  const wrong=synthetic(),m=HORYUJI[0],xy=local(wrong,m);
  wrong.buildings[0].rings=[[[4,4],[-4,4],[-4,-4],[4,-4]].map(p=>xy(...p))];
  assert(!siteMatch(wrong,buildingInfo(wrong),m));
  const ambiguous=synthetic();ambiguous.buildings.push({...ambiguous.buildings[0]});
  assert(!siteMatch(ambiguous,buildingInfo(ambiguous),m));
  console.log(`Horyuji ${actual?'saved map':'synthetic'} ${detailed?'detailed':'standard'}: ${tri} triangles, ${samples} gate samples; preserved central post, two openings and flanking walls.`);
}
for(const detailed of [false,true])check(synthetic(),detailed);
const fixture='examples-local/horyuji/raw.json';
if(existsSync(fixture))check(buildScene(JSON.parse(readFileSync(fixture)),preset),true,true);
