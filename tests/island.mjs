import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Batch} from '../src/mesh.js';
import {buildDeckGuards} from '../src/ground.js';
import {buildSurface} from '../src/surface.js';
import {localFrame} from '../src/coordinates.js';
import {buildingInfo,findCourts,layCourts} from '../src/tower-court.js';
import {buildLandmarks,registerLandmarks} from '../src/landmarks.js';
import {siteMatch,offshoreParts} from '../src/landmarks/site.js';
import {SEA_SHRINE as shrine} from '../src/landmarks/sea-sites.js';
import {buildingEvidence} from '../src/feature-evidence.js';
import {parseOsmTags} from '../src/fetch.js';
import {tidalPaths,oceanFords} from '../src/coast.js';
import {approachPoint,walkingEntrances} from '../src/arrival.js';
import {reliefSurvey,terrainBeyond} from '../src/terrain-profile.js';
import {rimHeight} from '../src/style/hillside.js';
import {ridgePanorama,atSkyDepth} from '../src/style/ranges.js';
import '../src/landmarks/island.js';

const preset=JSON.parse(readFileSync('presets/japan-city.json'));
const center=[34.29685,132.31874],frame=localFrame(center);
function at(q) {
  const [x,z]=frame.toLocal(q.lat,q.lon),r=(q.planAngle??q.facing)*Math.PI/180;
  const u=-Math.cos(r),v=Math.sin(r);
  return (a,b)=>[x+u*a+v*b,z-v*a+u*b];
}
const p=at(shrine),ocean=[[[-244,-244],[244,-244],[244,244],[-244,244]]];
const terrain={source:'GSI Japan (synthetic datum test)',count:3,heights:[1,1,1,1,1,1,1,1,1],minElevation:-1};
const scene={center,size:488,terrain,roads:[],rails:[],bridges:[],areas:[],water:[{kind:'ocean',rings:ocean}],
  streams:[],waterways:[],credits:[],pois:[],buildings:[shrine,...shrine.shelters].map(q=>{
    const xy=at(q),[w,d]=q.footprint;
    return {kind:'apartment',height:9,levels:2,rings:[[xy(-w/2,-d/2),xy(w/2,-d/2),xy(w/2,d/2),xy(-w/2,d/2)]]};
  })};
registerLandmarks([shrine]);
const info=buildingInfo(scene);
assert(siteMatch(scene,info,shrine));
assert(!siteMatch({...scene,water:[]},info,shrine));
assert(!siteMatch({...scene,water:[{kind:'pond',rings:ocean}]},info,shrine));
assert(!siteMatch(scene,info.filter((_,j)=>j!==2),shrine));
assert(!siteMatch(scene,info.concat(info[0]),shrine));
const plan=findCourts(scene,info);
const wet={...scene,buildings:scene.buildings.filter(b=>!plan.overhead.has(b))};
const surface=buildSurface(wet,preset);
layCourts(scene,surface,plan);
const batch=new Batch();
buildLandmarks({scene,surface,batch,info,night:true,finishFor:()=>({detailed:true})});
assert.equal(surface.terrain.ocean?.method,'gsi-zero');
assert.equal(surface.terrain.ocean.y,1);
assert.equal(surface.maritime?.deck,3.12);
const site=surface.landmarkSites.find(m=>m.marine);
assert(site);
assert(!buildingEvidence(scene,scene.buildings[0],site).modelHeight);
assert(approachPoint(surface,'free',site));
assert.equal(walkingEntrances(surface).length,2);
surface.landmarkSites.push({id:'itsukushima-torii'});
assert.equal(walkingEntrances(surface).length,3);
for(const s of walkingEntrances(surface))assert(approachPoint(surface,'free',s),s.id);
assert.equal(buildDeckGuards(preset,surface).children.length,0,'no unrelated metal rails on the wooden galleries');
assert(!surface.canWalk(...p(0,0),3.12,'roads'));
assert(!surface.canWalk(...p(0,55),3.12,'roads'));
assert(surface.solids.hit(...p(2.55,21),3.12,.32));
for(const y of [0, .57,1.13,1.22]){
  for(const [a,b] of [[2.55,21],[0,26.72],[-2.55,24]]){
    assert(!surface.canWalk(...p(a,b),3.127+y,'free'),'cannot jump into submerged path');
  }
}
let triangles=0,checks=0;
for(const [key,b] of batch.parts){
  for(const f of [b.pos,b.uv])assert(f.a.subarray(0,f.n).every(Number.isFinite),key);
  assert.equal(b.pos.n%9,0);
  triangles+=b.pos.n/9;
}
assert(triangles>2000&&triangles<350000,triangles);
const walks=[
  [[-52.95,20.22],[-48.84,-44.95],[-25.07,-44.65],[-25.07,-19.24],[24.42,-19.21],[24.42,-45.62],[67.86,-45.62],[67.86,-21.53],[112.96,-22.24]],
  [[-17.55,-19.24],[-17.55,5.87],[-5.78,5.87],[-5.78,10.4],[0,10.4],[0,25.53]],
  [[17.55,-19.21],[17.55,5.76],[4.52,5.76],[4.52,11],[0,11],[0,25]],
  [[.38,-19.22],[.38,-4.46],[-4.24,-4.46],[-4.24,6.9],[0,6.9],[0,24]]
];
for(const points of walks)for(let i=1;i<points.length;i++){
  const [a,b]=points[i-1],[x,z]=points[i],len=Math.hypot(x-a,z-b);
  for(const off of [-.29,0,.29])for(let j=0;j<len*5;j++){
    const r=a+((x-a)*j/5-(z-b)*off)/len,s=b+((z-b)*j/5+(x-a)*off)/len,q=p(r,s);
    const y=surface.groundAt(...q,null);
    assert(Math.abs(y-3.12)<.11&&surface.canWalk(...q,y,'roads')&&!surface.solids.hit(...q,y,.32),[r,s,y]);
    checks++;
  }
}
// Two tile pieces belong to one gate. A separate waterside structure
// within the near radius and a touching wall of a different height do not.
const gate={...shrine,span:24.2,height:16.6};
const part=(x,z,dx,dz,h)=>({kind:'apartment',height:h,levels:2,
  rings:[[p(x,z),p(x+dx,z),p(x+dx,z+dz),p(x,z+dz)]]});
const split=buildingInfo({...scene,buildings:[part(-11,-5,22,10,17),part(-11,5,2,1.1,17),
  part(8,5.91,1,1.1,17),part(11,-5,1,1.1,3)]});
assert.deepEqual(offshoreParts(scene,split,gate).map(q=>q.i),[0,1]);
assert.equal(offshoreParts({...scene,water:[]},split,gate),null);
const seaPath={class:'path',points:[[-27,3],[0,3]],brunnel:'ford'};
const spur={class:'path',points:[[0,3],[20,3]]};
const cross={class:'path',points:[[-2,-3],[-2,7]]};
const bridge={...spur,brunnel:'bridge'};
const raw={water:[{class:'ocean',rings:ocean}],roads:[seaPath,spur,cross,bridge]};
const way={type:'way',id:19,tags:{highway:'path',tidal:'yes'},geometry:spur.points.map(([x,z])=>{
  const [lat,lon]=frame.toLatLon(x,z);return {lat,lon};
})};
raw.osm=parseOsmTags({elements:[way]},...center);
assert.equal(tidalPaths(raw).get(spur),19);
assert.equal(tidalPaths(raw).size,1);
assert.equal(tidalPaths({...raw,osm:null}).size,0);
assert.deepEqual([...oceanFords(raw)],[seaPath,spur]);
assert(!oceanFords({...raw,water:[{class:'pond',rings:ocean}]}).size);
assert(!oceanFords({...raw,roads:[spur,cross,bridge]}).size);
const positions=[];
for(const e of [10,20,30])for(const [x,z] of [[-e,-e],[e,-e],[e,e],[-e,e]])positions.push(x,x*.1+z*.5,z);
const floor=rimHeight(positions,[0,10,20],4,10);
for(const [x,z] of [[4,12],[-29,3],[15,-15],[-12,-12],[21,23],[10,0],[20,5]]){
  assert(Math.abs(floor(x,z,0)-(x*.1+z*.5))<1e-5);
}
assert.equal(floor(3,-1,-7),-7);
const hills=reliefSurvey(...center);
assert.equal(hills.result(0),null);
assert(hills.order.length<=13);
for(const t of hills.order)hills.add(t,new Float32Array(65536).fill(t.z===13?66:225));
const horizon=hills.result(11);
assert.equal(horizon.tan.length,180);
const partial=reliefSurvey(...center);
partial.add(partial.order[0],new Float32Array(65536).fill(NaN));
assert.equal(partial.result(0),null);
const lone=partial.order.find(t=>t.z===13);
partial.add(lone,new Float32Array(65536).fill(36.5));
const sparse=partial.result(1);
assert(sparse.relief.heights.some(v=>v===null)&&sparse.relief.heights.includes(36.5));
assert(terrainBeyond({terrain,horizon:sparse}));
assert.equal(terrainBeyond({terrain,horizon:{relief:{...sparse.relief,heights:[1]}}}),null);
assert.equal(horizon.bands.length,3);
assert.equal(terrainBeyond({terrain,horizon})(500,300),67);
assert.equal(terrainBeyond({terrain,horizon})(1700,300),null);
assert.equal(terrainBeyond({terrain:{...terrain,source:'unknown'},horizon}),null);
const view=ridgePanorama({horizon},preset,0,680);
assert(view.geometry.attributes.position.array.every(Number.isFinite));
assert(view.geometry.attributes.color.array.every(Number.isFinite));
const skyMat=atSkyDepth(view.material);
const vertex={vertexShader:'#include <project_vertex>'};
skyMat.onBeforeCompile(vertex);
assert.equal(skyMat.depthWrite,false);
assert.equal(skyMat.depthTest,true);
assert(vertex.vertexShader.endsWith('gl_Position.z = gl_Position.w;'));
assert.equal(ridgePanorama({horizon:{tan:[]}},preset,0,680),null);
view.geometry.dispose();
view.material.dispose();
console.log('Island gallery, data gaps, tide paths, ridge profiles:',checks,'walk samples and',triangles,'triangles');
