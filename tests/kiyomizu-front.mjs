import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {Batch} from '../src/mesh.js';
import {pointInPolygon,distToPolyline} from '../src/geo.js';
import {buildScene} from '../src/spec.js';
import {buildSurface} from '../src/surface.js';
import {localFrame} from '../src/coordinates.js';
import {buildingInfo,findCourts,layCourts} from '../src/tower-court.js';
import {buildLandmarks,registerLandmarks} from '../src/landmarks.js';
import {siteMatch} from '../src/landmarks/site.js';
import {walkingEntrances,approachPoint} from '../src/arrival.js';
import {KIYOMIZU,JISHU_OFFICE} from '../src/landmarks/kinki-sites.js';
import {KIYOMIZU_FRONT,NIOMON,SANJUNOTO} from '../src/landmarks/kiyomizu-front-sites.js';
import '../src/landmarks/kiyomizu.js';
import '../src/landmarks/inari.js';
import '../src/landmarks/kiyomizu-front.js';
const preset=JSON.parse(readFileSync('presets/japan-city.json'));
const all=[KIYOMIZU,JISHU_OFFICE,...KIYOMIZU_FRONT];
registerLandmarks(all);
function at(scene,m){
  const [x,z]=localFrame(scene.center).toLocal(m.lat,m.lon),a=m.facing*Math.PI/180,c=-Math.cos(a),s=Math.sin(a);
  return (u,v)=>[x+c*u+s*v,z-s*u+c*v];
}
function building(scene,m){
  const [w,d]=m.footprint,xy=at(scene,m);
  return {kind:'temple',height:8,levels:2,rings:[[[w/2,d/2],[-w/2,d/2],[-w/2,-d/2],[w/2,-d/2]].map(p=>xy(...p))]};
}
function mock(){
  const scene={name:'Kiyomizu front test',center:[34.99525,135.7836],size:180,credits:[],roads:[],areas:[],water:[],waterways:[],streams:[],rails:[],bridges:[],pois:[],trees:[]};
  scene.buildings=KIYOMIZU_FRONT.map(m=>building(scene,m));return scene;
}
function check(scene,detailed,actual=false){
  const info=buildingInfo(scene),entries=actual?all:KIYOMIZU_FRONT,c=findCourts(scene,info,entries);
  for(const m of KIYOMIZU_FRONT)assert(siteMatch(scene,info,m),m.id);
  if(actual){
    const anchor=siteMatch(scene,info,SANJUNOTO).anchor.b,r=anchor.rings[0];
    const distances=scene.buildings.filter(b=>b!==anchor).map(b=>{
      const t=b.rings[0];
      assert(!r.some(v=>pointInPolygon(...v,b.rings))&&!t.some(v=>pointInPolygon(...v,[r])),'pagoda outline overlaps another map object');
      return Math.min(...r.map(v=>distToPolyline(...v,[...t,t[0]])),...t.map(v=>distToPolyline(...v,[...r,r[0]])));
    });
    assert(Math.min(...distances)>3,'pagoda maximum roof stays in its surveyed map envelope');
  }
  const roof=c.roofs.get(siteMatch(scene,info,NIOMON).anchor.b);
  assert(roof&&roof.pave===false,'no new paved or level plaza under the gate');
  assert(!c.roofs.has(siteMatch(scene,info,SANJUNOTO).anchor.b),'solid pagoda');
  const prepared={...scene,buildings:scene.buildings.filter(b=>!c.overhead.has(b)).flatMap(b=>c.access.footprints.get(b)||b),
    areas:[...scene.areas,...c.access.courts,...[...c.roofs].filter(([,m])=>m.pave).map(([b])=>({kind:'plaza',rings:b.rings}))]};
  const surface=buildSurface(prepared,preset);layCourts(scene,surface,c);surface.landmarkWalk=c.access.clear;
  const batch=new Batch(),used=buildLandmarks({scene,info,surface,batch,detailed});
  assert.equal(used.size,actual?7:2);
  for(const m of entries){
    assert(scene.landmarksBuilt.includes(m.id));
    const record=surface.landmarkSites.find(q=>q.id===m.id);
    assert(record);if(KIYOMIZU_FRONT.includes(m))assert.equal(record.modelHeight,m.height);
  }
  let tri=0;
  for(const [key,b] of batch.parts){assert.equal(b.pos.n%9,0,key);
    for(const f of [b.pos,b.uv])assert(f.a.subarray(0,f.n).every(Number.isFinite),key);
    tri+=b.pos.n/9;
  }
  assert(tri>12000&&tri<(actual?310000:150000),String(tri));
  const p=at(scene,NIOMON);assert(surface.landmarkWalk(...p(3.8,3.1)));assert(!surface.landmarkWalk(...p(11,7)));let samples=0,worst=0;
  for(const u of [-.5,0,.5]){
    let previous=null;
    for(let i=-59;i<=59;i++){
      const [x,z]=p(u,i/10),y=surface.groundAt(x,z,previous);
      assert(surface.canWalk(x,z,y,'free'),`Niomon center ${u} ${i/10}`);
      if(actual)assert(surface.canWalk(x,z,y,'streets'),`mapped pedestrian path ${u} ${i/10}`);
      if(previous!==null){worst=Math.max(worst,Math.abs(y-previous));assert(worst<.35);}
      previous=y;samples++;
    }
  }
  for(const u of [-3.55,3.55]){
    const [x,z]=p(u,0),y=surface.groundAt(x,z,null);
    assert(!surface.canWalk(x,z,y,'free'),'side chambers remain solid');
  }
  const [x,z]=at(scene,SANJUNOTO)(0,0);
  assert(!surface.canWalk(x,z,null,'free'));
  if(actual){
    const sites=walkingEntrances(surface);
    assert(sites.some(s=>s.id==='kiyomizu-hondo'&&s.entryDeck==='butai'));
    assert(sites.some(s=>s.id==='kiyomizu-west-gallery'));
    const gate=sites.find(s=>s.id===NIOMON.id);
    for(const policy of ['free','streets'])assert(approachPoint(surface,policy,gate));
    const pagoda=sites.find(s=>s.id===SANJUNOTO.id);
    assert(pagoda);for(const policy of ['free','streets'])assert(approachPoint(surface,policy,pagoda));
  }
  const wrong=mock(),m=NIOMON,xy=at(wrong,m);wrong.buildings[0].rings=[[[4,4],[-4,4],[-4,-4],[4,-4]].map(p=>xy(...p))];
  assert(!siteMatch(wrong,buildingInfo(wrong),m));
  const duplicate=mock();duplicate.buildings.push({...duplicate.buildings[0]});assert(!siteMatch(duplicate,buildingInfo(duplicate),m));
  console.log('Kiyomizu front',actual?'saved map':'synthetic',detailed?'detailed':'standard',tri,'triangles',samples,'walk samples, largest step',worst);
}
for(const detailed of [false,true])check(mock(),detailed);
const input='examples-local/kiyomizu/raw.json';
if(existsSync(input))check(buildScene(JSON.parse(readFileSync(input)),preset),true,true);
