import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Batch} from '../src/mesh.js';
import {buildSurface} from '../src/surface.js';
import {localFrame} from '../src/coordinates.js';
import {buildingInfo,findCourts,layCourts} from '../src/tower-court.js';
import {buildLandmarks,registerLandmarks} from '../src/landmarks.js';
import {siteMatch} from '../src/landmarks/site.js';
import {rowStations} from '../src/landmarks/torii-rows.js';
import {gatePlans} from '../src/landmarks/gate-plans.js';
import {buildingEvidence} from '../src/feature-evidence.js';
import {approachPoint,walkingEntrances} from '../src/arrival.js';
import {buildScene} from '../src/spec.js';
import {readBuilding} from '../src/mapped-buildings.js';
import {KIYOMIZU,JISHU_OFFICE,ROMON,GEHAIDEN,INNER,REAR,SENBON,INARI_SHELTER,DAIBUTSUDEN,OCTAGON,CHUMON,KINKI,NARA} from '../src/landmarks/kinki-sites.js';
import '../src/landmarks/kiyomizu.js';
import '../src/landmarks/inari.js';
import '../src/landmarks/todaiji.js';

const preset=JSON.parse(readFileSync('presets/japan-city.json'));
registerLandmarks(KINKI);
let samples=0;
function area(m,size=230){
  return {name:m.name,center:[m.lat,m.lon],size,credits:[],buildings:[],roads:[],areas:[],water:[],waterways:[],streams:[],rails:[],bridges:[],pois:[]};
}
function around(scene,m,t=m.facing){
  const [x,z]=localFrame(scene.center).toLocal(m.lat,m.lon),r=t*Math.PI/180;
  return (u,v)=>[x-u*Math.cos(r)+v*Math.sin(r),z-u*Math.sin(r)-v*Math.cos(r)];
}
function building(scene,m,solid=false){
  const [w,d]=m.footprint,at=around(scene,m,m.planAngle??m.facing);
  let ring=[at(w/2,d/2),at(-w/2,d/2),at(-w/2,-d/2),at(w/2,-d/2)];
  if(m.elbow&&!solid){
    const [x,z]=m.elbow,a=Math.sign(m.across),b=Math.sign(m.along);
    const u=Math.abs(m.across),v=Math.abs(m.along);
    ring=[[-5,-5],[u,-5],[u,5],[5,5],[5,v],[-5,v]].map(([i,j])=>around(scene,m)(x+a*i,z+b*j));
  }
  if(m.id===JISHU_OFFICE.id&&!solid){
    ring=[[-10,-6],[1,-6],[1,.5],[10,.5],[10,5.74],[-3.4,6],[-3.6,1.7],[-10,1.7]].map(([x,z])=>at(x,z));
    return {kind:'office',height:3.8,known:false,levels:1,rings:[ring]};
  }
  return {kind:'office',height:11,levels:3,rings:[ring]};
}
function test(scene,features,detailed=true){
  scene.buildings=features.map(q=>building(scene,q));
  const info=buildingInfo(scene),p=findCourts(scene,info,KINKI);
  const prepared={...scene,buildings:scene.buildings.filter(b=>!p.overhead.has(b)).flatMap(b=>p.access.footprints.get(b)||b),
    areas:[...scene.areas,...p.access.courts,...[...p.roofs].filter(([,m])=>m.pave).map(([b])=>({kind:'plaza',rings:b.rings}))]};
  const batch=new Batch(),surface=buildSurface(prepared,preset);
  layCourts(scene,surface,p);
  surface.landmarkWalk=p.access.clear;
  const used=buildLandmarks({scene,info,batch,surface,detailed});
  let tri=0;
  for(const [key,p] of batch.parts){
    assert.ok(!key.includes('undefined'));
    assert.equal(p.pos.n%9,0);
    for(const field of [p.pos,p.uv])assert(field.a.subarray(0,field.n).every(Number.isFinite),key);
    tri+=p.pos.n/9;
  }
  const record=q=>surface.landmarkSites?.find(b=>b.id===q.id);
  const checkRoad=(m,offset,from,to)=>{
    const xy=around(scene,m);
    for(const d of [-.36,0,.36]){
      let y=null;
      for(let i=0;i<=Math.ceil((to-from)*15);i++){
        const [x,z]=xy(offset+d,from+i/15);
        const h=surface.groundAt(x,z,y);
        assert(surface.canWalk(x,z,h,'free'),m.name+' '+[offset+d,from+i/15]);
        assert(y===null||Math.abs(h-y)<.3,'unreachable step');
        y=h;samples++;
      }
    }
  };
  return {surface,info,p,used,tri,record,checkRoad};
}

for(const detailed of [false,true]){
  const k=area(KIYOMIZU),parts=[KIYOMIZU,...KIYOMIZU.shelters];
  const out=test(k,parts,detailed);
  assert.deepEqual([...out.used].sort(),[0,1,2,3]);
  assert.equal(out.p.roofs.size,4);
  assert(!out.p.roofs.get(k.buildings[0]).pave);
  assert.equal(out.tri>10000&&out.tri<142000,true);
  assert.equal(out.record(KIYOMIZU).entryDeck,'butai');
  assert.equal(walkingEntrances(out.surface).length,2);
  for(const policy of ['free','streets']){
    const entry=approachPoint(out.surface,policy,out.record(KIYOMIZU));
    assert(entry);
    const y=out.surface.groundAt(entry.x,entry.z,null);
    for(let j=-60;j<=60;j++){
      const x=entry.x+Math.sin(entry.yaw)*j*.1,z=entry.z+Math.cos(entry.yaw)*j*.1;
      assert.equal(out.surface.decks[out.surface.deck.at(x,z)-1]?.kind,'butai');
      assert(!out.surface.solids.hit(x,z,y+.38,.21),'clear to the follow camera and along the first strides');
    }
  }
  out.checkRoad(KIYOMIZU,0,12,24.57);
  const e=buildingEvidence(k,k.buildings[0],out.record(KIYOMIZU));
  assert.equal(e.surveyHeight.value,22.1);
  assert.equal(e.modelHeight.value,18);
  assert.equal(e.roofSpan,undefined,'no roof profile in LOD1');
  assert.equal(e.inputKind.value,'office');
  assert.equal(e.kind.value,'temple');
  assert.equal(k.buildings[0].kind,'office');
  assert.equal(k.credits.filter(q=>q.text.includes('京都市')).length,1);

  const inari=area(ROMON),halls=[ROMON,GEHAIDEN,INNER,REAR,INARI_SHELTER],t=test(inari,halls,detailed);
  assert.deepEqual([...t.used].sort(),[0,1,2,3,4]);
  assert(t.tri>9000&&t.tri<160000,String(t.tri));
  assert.equal(t.p.roofs.size,2);
  t.checkRoad(ROMON,0,-7,12);
  assert(!t.record(SENBON));
  assert.equal(t.record(INNER).survey,undefined);
  assert.equal(t.record(REAR).survey,undefined);
  assert.equal(inari.credits.filter(q=>q.text.includes('京都市')).length,1);

  const nara=area(DAIBUTSUDEN,346),buildings=NARA.filter(q=>q.matchPlan);
  const n=test(nara,buildings,detailed);
  assert.equal(n.used.size,9);
  assert(n.tri>32000&&n.tri<178000);
  assert.equal(n.p.roofs.size,8);
  assert.equal(n.record(OCTAGON).buildingIndices.length,0);
  assert.equal(n.record(DAIBUTSUDEN).modelHeight,48.742);
  assert.equal(nara.credits.filter(q=>q.text.includes('PLATEAU')).length,0);
  for(const entrance of walkingEntrances(n.surface))for(const policy of ['free','streets'])
    assert(approachPoint(n.surface,policy,entrance),entrance.name);
  assert.equal(walkingEntrances(n.surface).length,3);
  for(const x of [-5.13,0,5.13])n.checkRoad(CHUMON,x,-12,12);
  for(const m of buildings.filter(q=>q.kind==='cloister-gate'))n.checkRoad(m,0,-8,8);
  n.checkRoad(DAIBUTSUDEN,0,26.36,37);
  assert(n.surface.solids.hit(n.record(OCTAGON).x,n.record(OCTAGON).z,.32,.26));
  for(const m of buildings.filter(q=>q.elbow)){
    const q=building(nara,m,true);
    assert(!siteMatch(nara,buildingInfo({...nara,buildings:[q]}),m),'same extent but no elbow');
  }
}

// An administrative office near a shrine is not a worship hall. Unknown
// storeys use a low-rise prior. Explicit numbers and hand edits win.
{
  const a=area(JISHU_OFFICE),result=test(a,[JISHU_OFFICE]);
  const target=result.record(JISHU_OFFICE);
  assert(target);
  const e=buildingEvidence(a,a.buildings[0],target);
  assert.deepEqual(e.surveyPartHeights.value,[5.2,3.9]);
  assert.equal(e.surveyHeight,undefined);
  assert.equal(e.modelHeight.value,5.2);
  assert.equal(e.modelHeight.method,'lod1-envelope-max');
  assert(a.credits.some(c=>c.text.includes('京都市')));
  const b=a.buildings[0];
  for(const extras of [{style:{height:13}},{style:{kind:'house'}},{height:24,known:true},
    {levelsSource:'citygml',levels:3},{mappedFields:['levels'],levels:4},{osmWay:178}]){
    const scene={...a,buildings:[{...b,...extras}]};
    const used=buildLandmarks({scene,surface:buildSurface(scene,preset),info:buildingInfo(scene),batch:new Batch()});
    assert(!used.size,'preserve independent evidence');
  }
  const make=(tags,code='JP')=>{
    const raw={...area({lat:35,lon:139}),countryCode:code,trees:[],fringe:[]};
    const ring=[[-5,-4],[5,-4],[5,4],[-5,4]];
    const geometry=[...ring,ring[0]].map(([lon,lat])=>({lon,lat}));
    raw.osm={buildingDetails:[readBuilding({tags,id:88,geometry},v=>v,v=>v)]};
    raw.buildings=[{rings:[ring],height:null}];
    return buildScene(raw,preset).buildings[0];
  };
  const tag={name:'地主神社社務所',building:'office',office:'religion',religion:'shinto'};
  const b1=make(tag);
  assert.equal(b1.kind,'office');assert.equal(b1.levels,1);
  assert.equal(b1.heightMethod,'precinct-office');assert.equal(b1.known,false);
  assert.equal(buildingEvidence({},b1).height.status,'estimated');
  assert.equal(make({...tag,name:'寺務所',religion:'buddhist',building:'yes'}).levels,1);
  assert.equal(make({...tag,height:'15 m'}).height,15);
  assert.equal(make({...tag,'building:levels':'5'}).levels,5);
  assert(!make({...tag,name:'本社ビル'}).precinctOffice);
  assert(!make({...tag,name:'営業事務所'}).precinctOffice);
  assert(!make(tag,'GB').precinctOffice);
}

// No broad radius replacement of a shop, cropped tile, unmatched stage or
// second candidate. Without a hall a freestanding lantern is not invented.
for(const m of [KIYOMIZU,ROMON,CHUMON,DAIBUTSUDEN]){
  const s=area(m),q=[m,...m.parts||[]];
  assert.equal(test(s,[...q,m]).used.size,0);
  assert.equal(test(area(m,Math.floor(m.footprint[0]*.8)),q).used.size,0);
  assert.equal(test(area(m),[]).tri,0);
}
assert.equal(test(area(KIYOMIZU),[KIYOMIZU]).used.size,0);
const flood=area(DAIBUTSUDEN);
flood.water=[{kind:'pond',rings:[[[-11,48],[9,48],[9,64],[-11,64]]]}];
assert(!test(flood,[DAIBUTSUDEN]).record(OCTAGON),'wet site');

// A matched centre line may be split into tiles or returned in reverse.
// The number and spacing of inferred gates must not depend on those splits.
const s=area(SENBON),proj=localFrame(s.center);
const paths=SENBON.guides.map(g=>({points:g.line.map(a=>proj.toLocal(...a)),width:2,kind:'footpath'}));
const stations=(roads,extra={})=>rowStations(SENBON,{scene:{...s,roads,...extra},info:[]});
const keys=qs=>qs.map(q=>[q.way,+q.x.toFixed(3),+q.z.toFixed(3)]);
const rows=stations(paths);
assert(rows.length>120&&new Set(rows.map(q=>q.way)).size===2);
assert.deepEqual(keys(stations([...paths,...paths])),keys(rows));
assert.deepEqual(keys(stations(paths.flatMap(r=>[{...r,points:r.points.slice(0,4)},{...r,points:r.points.slice(3)}]))),keys(rows));
assert.deepEqual(keys(stations(paths.map(r=>({...r,points:r.points.toReversed()})))),keys(rows));
assert.equal(stations(paths.map(r=>({...r,bridge:true}))).length,0);
assert.equal(stations(paths.map(r=>({...r,kind:'residential'}))).length,0);
const m=rows[25],gate={id:7,endpoints:[[m.x-1.5,m.z],[m.x+1.5,m.z]],material:'wood',colour:'vermilion'};
const osm={torii:[gate]};
assert(stations(paths,{osm}).length<rows.length);
const [actual]=gatePlans({...s,osm});
assert.equal(actual.material,'wood');assert.equal(actual.colour,'vermilion');
const trial=area(SENBON);trial.roads=paths;
const t=test(trial,[]);
assert.equal(t.record(SENBON).rows.method,'inferred-along-way');
assert(t.record(SENBON).rows.count>110&&t.tri<177000);
assert.equal(t.used.size,0);
console.log('Kinki precincts, gate placement, ground and evidence passed. Walk samples',samples);
