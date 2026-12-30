import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transformPair,clockSeconds,spatialReference} from '../src/geo-reference.js';
import {buildingEvidence,buildingKeys} from '../src/feature-evidence.js';
import {localFrame} from '../src/coordinates.js';
import {readSpatialLayer,parseRows,layerAt} from '../src/spatial-data.js';
import {createSpatialIndex,distanceTo,intersects} from '../src/spatial-index.js';
import {createStudy,exampleLayer} from '../src/study.js';
import {studyObjects} from '../src/study-view.js';
import {buildScene} from '../src/spec.js';

const near=(p,q,eps=1e-6)=>assert(Math.hypot(p[0]-q[0],p[1]-q[1])<eps,JSON.stringify([p,q]));
const center=[35.681236,139.767125], frame=localFrame(center);
const T=(pair,from,to)=>transformPair(pair,from,to,center);
near(T([0,0],'city','EPSG:6677'),[-35363.237745,-5992.919570],.0001);
near(T([0,0],'city','EPSG:3857'),[15558805.18464,4256848.12022],.0001);
near(T([139.767125,35.681236],'OGC:CRS84','city'),[0,0]);
near(T([0,111.132],'city','twin'),[0,111.32]);
for(const code of ['OGC:CRS84','EPSG:4326','EPSG:3857','EPSG:6677','twin']){
  for(const pt of [[-299,99],[0,0],[230.1,-85.17]])near(T(T(pt,'city',code),code,'city'),pt,1e-5);
}
assert.equal(T([90,140],'EPSG:4326','city'),null);
assert.equal(T([12,87],'OGC:CRS84','EPSG:3857'),null);
assert.equal(T([51,-1],'EPSG:4326','EPSG:6677'),null);
assert.throws(()=>T([1,2],'unknown','city'));
assert.equal(transformPair([1,2],'EPSG:4326','city'),null);
assert.equal(clockSeconds('23:30:01.5'),84601.5);
assert.equal(clockSeconds('24:00'),null);
assert.equal(clockSeconds('05:61'),null);

const rect=(x,z,l,w)=>[[x,z],[x+l,z],[x+l,z+w],[x,z+w]];
const b={rings:[rect(10,-20,35,40),rect(18,-7,10,14)],height:8,levels:2,kind:'shop',osmWay:856,
  mappedFields:['levels','kind'],heightMethod:'storeys',known:false,shopName:'店名',tradeSource:'tile'};
const p={rings:[rect(-40,-10,12,30)],kind:'public',height:28,levels:7,heightSource:'plateau',
  plateauId:'a1',levelsSource:'plateau',known:true,roofSample:'#5a4433',evidence:{dataset:'sample',overlap:.98}};
const scene={name:'Local',size:200,center,buildings:[b,p],roads:[{kind:'street',width:5,points:[[-100,0],[99,0]]}],
  pois:[{class:'station',x:11,z:45,name:'Test'}],mapInfo:{provider:'test',schema:'OpenMapTiles',revision:'a'}};
const world={scene,surface:{heightAt:()=>0,landmarkSites:[{id:'test',name:'Test',modelHeight:30,buildingIndices:[1]}]}};
assert.equal(spatialReference(scene).originCRS,'EPSG:4326');
const keys=buildingKeys(scene,frame);
assert.equal(keys[0].key,'osm:way/856');
assert.equal(keys[1].key,'plateau:a1');
assert.equal(buildingKeys({...scene,buildings:[p,b]},frame)[0].key,keys[1].key);
const duplicate=buildingKeys({...scene,buildings:[b,b]},frame);
assert.notEqual(duplicate[0].key,duplicate[1].key);
assert(duplicate.every(v=>v.identity==='ambiguous'));
const reversed={...p,rings:p.rings.map(r=>[...r].reverse())};
assert.equal(buildingKeys({...scene,buildings:[reversed]},frame)[0].shape,keys[1].shape);
assert.equal(buildingEvidence(scene,{height:2,known:true}).height.source,'input');
assert.equal(buildingEvidence(scene,{height:5,heightSource:'tile'}).height.status,'provided');
assert.equal(buildingEvidence(scene,{height:12,heightSource:'points'}).height.status,'estimated');
assert.equal(buildingEvidence(scene,{height:15,heightSource:'osm'}).height.status,'recorded');
const idx=createSpatialIndex(world);
assert.equal(idx.layers.building,2);
const f=idx.get(keys[0].key);
assert.equal(f.fields.kind.source,'osm');
assert.equal(f.fields.height.status,'estimated');
assert.equal(f.fields.levels.source,'osm');
assert.equal(idx.get(keys[1].key).fields.roof.source,'aerial');
assert.equal(idx.get(keys[1].key).fields.modelHeight.value,30);
assert.equal(idx.get(keys[1].key).fields.height.value,28);
assert.equal(distanceTo(f.geometry,[21,1]),3);
assert.equal(distanceTo(f.geometry,[45,0]),0);
assert(!intersects(f.geometry,[19,-1,26,2]));
assert(intersects(f.geometry,[17,-2,20,5]));
assert.equal(idx.search({bounds:[19,-1,26,2],layer:'building'}).total,0);
assert.equal(idx.search({radius:10,layer:'building'}).total,1);
assert.equal(idx.search({radius:9.9,layer:'building'}).total,0);
assert.equal(idx.search({radius:0,layer:'road'}).total,1);
assert.equal(idx.search({layer:'building',includeEstimated:false}).excluded,1);
assert.equal(idx.search({bounds:[-40,20,6,25],kind:'public',min:25,max:28,source:'plateau'}).total,1);
assert.equal(idx.search({where:{levels:7,kind:'public'}}).total,1);
assert.equal(idx.search({at:[1e24,0],radius:10}).total,0);
assert.throws(()=>idx.search({radius:-1}));
assert.throws(()=>idx.search({bounds:[20,30,1,8]}));
assert.equal(idx.search({limit:0}).hits.length,0);

assert.deepEqual(parseRows('\ufeffid,name\n1,"ab,""x""\ny"'),[['id','name'],['1','ab,"x"\ny']]);
const csv='id,lat,lon,time,value,label\np,35.681236,139.767125,08:00,0,"A,B"\np,35.681237,139.767124,09:00,,C\np,35.72,139.767,10:00,27,D';
const a=readSpatialLayer(scene,csv);
assert.deepEqual(a.counts,{rows:3,outside:1,clipped:0,withoutValue:1});
assert.equal(layerAt(a,1).items.length,0);
assert.equal(layerAt(a,28900).items[0].value,0);
assert.equal(layerAt(a,32500).items[0].value,null);
assert.equal(layerAt(a,36000).items.length,0);
assert.equal(a.items[0].label,'A,B');
near(a.items[0].geometry.coordinates,[0,0]);
near(readSpatialLayer(scene,'easting,northing\n-5992.919570,-35363.237745',{crs:'EPSG:6677'}).items[0].geometry.coordinates,[0,0],.0001);
for(const text of ['lat,lon\n,139','lat,lon\n0,NaN','x,z\n1,','x,x,z\n1,2,3','x,z\n1,"2','x,z,time\n1,2,24:00','x,z,value\n1,2,true']){
  assert.throws(()=>readSpatialLayer(scene,text));
}
assert.throws(()=>readSpatialLayer({...scene,center:null},csv));
assert.throws(()=>readSpatialLayer(scene,'x,z\n3,4',{crs:'EPSG:9999'}));
const xy=([x,z])=>frame.toLatLon(x,z).reverse();
const geo=JSON.stringify({type:'FeatureCollection',features:[
  {type:'Feature',properties:{label:'station',value:0},geometry:{type:'Point',coordinates:xy([5,5])}},
  {type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[xy([-150,0]),xy([150,0])]}},
  {type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[[[0,0],[0,20],[10,30],[0,0]].map(xy)]}}]});
const l=readSpatialLayer(scene,geo);assert.equal(l.items.length,3);assert.equal(l.counts.clipped,1);
assert.throws(()=>readSpatialLayer(scene,geo,{crs:'city'}));
assert.throws(()=>readSpatialLayer(scene,JSON.stringify({...JSON.parse(geo),crs:{}})));
const study=createStudy(world);
study.add(csv,{name:'CSV'}); study.add(geo,{name:'Values'});
study.add(exampleLayer(scene,0,0),{name:'Example',parameters:{scale:3}});
study.select(f.key);
const display=studyObjects(world.surface,study.at(28800),study.selection);
assert.equal(display.children.length,3);
for(const o of display.children){
  const attr=o.geometry.attributes;
  assert.equal(attr.position.count,attr.color.count);
  assert(attr.position.array.every(Number.isFinite));o.material.dispose();o.geometry.dispose();
}
const snap=JSON.parse(JSON.stringify(study.save({hour:8,weather:'clear',date:'2026-12-19'},{query:{radius:30}})));
const again=createStudy(world);
assert.equal(again.restore(snap).conditions.hour,8);
assert.equal(again.layers.length,3);assert.equal(again.selection.key,f.key);
assert.equal(again.layers[2].parameters.scale,3);
const bad={...snap,layers:[{data:'bad'}]};
assert.throws(()=>again.restore(bad));
assert.throws(()=>again.restore({...snap,selected:'B0'}));
assert.equal(again.layers.length,3);
const wrong={...world,scene:{...scene,buildings:[b,{...p,height:32}]}};
assert.throws(()=>createStudy(wrong).restore(snap));
again.setWorld(wrong,true);assert.equal(again.selection.key,f.key);
again.setWorld(world,false);assert.equal(again.selection,null);assert.equal(again.layers.length,0);
const raw=JSON.parse(readFileSync('examples/demo-town/raw.json'));
raw.rails=[{points:[[-96,0],[96,0]],class:'rail',brunnel:'tunnel',layer:-1,oneway:-1}];
const testScene=buildScene(raw,JSON.parse(readFileSync('presets/japan-city.json')));
const rail=createSpatialIndex({scene:testScene}).search({layer:'transport',where:{layer:-1,brunnel:'tunnel',oneway:-1}});
assert.equal(rail.total,1);
console.log('Spatial queries, source evidence, CRS, time frames, import, display, restore and underground routes passed');

