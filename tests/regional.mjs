import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildScene } from '../src/spec.js';
import { meshCode, cityRecords, regionalData, prepareRegion, roofSamples, matchCity } from '../src/regional.js';
import { tokyoXY, tokyoPoints } from '../src/tokyo-las.js';
import { fetchTerrain } from '../src/fetch.js';
const preset=JSON.parse(fs.readFileSync('presets/japan-city.json'));
const raw={format:'hakoniwa-raw-v1',center:[35.7053,139.6497],size:100,buildings:[{rings:[[[-6,-6],[6,-6],[6,6],[-6,6]]],height:null}],credits:[],areas:[],roads:[],rails:[],trees:[],waterways:[],water:[],pois:[]};
const opts={plateau:true,aerial:true,points:true,commercial:true};
const credit={text:'fixture'};
const aerial={rows:roofSamples(raw,()=>[100,110,120,255]),credit};
const plateau={rows:[{i:0,id:'abc',height:18,levels:5}],credit};
const points={rows:[{i:0,height:9}],credit};
assert.equal(meshCode(...raw.center),'53394541');
assert.deepEqual(cityRecords('missing',raw),[]);
assert.equal(matchCity(raw,[{ring:[...raw.buildings[0].rings[0],[-6,-6]],height:18}]).length,1);
for(let i=0;i<8;i++){
  const regional={plateau:i&1?plateau:null,points:i&2?points:null,aerial:i&4?aerial:null};
  const b=buildScene({...raw,regional},preset,opts).buildings[0];
  assert.equal(b.heightSource,i&1?'plateau':i&2?'points':undefined);
  if(i&1)assert.equal(b.levels,5);
  assert.equal(b.roofSample,i&4?'#646e78':undefined);
}
const bad=async()=>{throw Error('offline')};
const surviving=await regionalData(raw,opts,{plateau:async()=>plateau,aerial:bad});
assert.deepEqual(surviving,{plateau});
const retained=buildScene({...raw,regional:surviving},preset,opts).buildings[0];
assert.equal(retained.heightSource,'plateau');
assert.equal(retained.roofSample,undefined);
assert.deepEqual(await regionalData(raw,opts,{plateau:bad,aerial:async()=>aerial}),{aerial});
assert.deepEqual(await regionalData(raw,opts,{plateau:bad,aerial:bad}),{});
let calls=0;
const old=globalThis.fetch;
globalThis.fetch=async()=>{calls++;throw Error()};
for(const center of [[48.85,2.35],[40,-74],[-33,151],[-23,-46]]){
  assert.deepEqual(await regionalData({...raw,center},opts),{});
  assert.equal(await fetchTerrain(...center,100),null);
  assert.ok(buildScene({...raw,center},preset,opts).buildings.length);
}
globalThis.fetch=old;
assert.equal(calls,0);
assert.equal(prepareRegion({...raw,terrain:{source:'Open-Meteo'}},opts).terrain,null);
assert.equal(prepareRegion({...raw,regional:{plateau}},{}).buildings[0].height,null);
const [x,y]=tokyoXY(...raw.center);
const buf=Buffer.alloc(227+20*64);
buf.write('LASF');buf.writeUInt32LE(227,96);buf.writeUInt16LE(20,105);buf.writeUInt32LE(64,107);
for(const o of [131,139,147])buf.writeDoubleLE(.01,o);
buf.writeDoubleLE(x,155);buf.writeDoubleLE(y,163);
for(let i=0;i<64;i++){const j=227+i*20;buf.writeInt32LE(i<20?3000:4120,j+8);buf[j+15]=i<20?2:6;}
assert.equal((await tokyoPoints(new Blob([buf]),raw)).rows[0].height,11.2);
assert.equal(await tokyoPoints(new Blob([]),raw),undefined);
console.log('Regional layer combinations, overseas, offline, LAS and commercial defaults passed');
import {cityMeshes,groundHints} from '../src/regional.js';
assert.deepEqual(cityMeshes({...raw,size:500}),['53394541','53394542']);
const poly=raw.buildings[0].rings[0], ring=[...poly,poly[0]];
const rec={ring,id:'real',height:8};
assert.equal(matchCity(raw,[rec,{...rec}]).length,1);
assert.equal(matchCity(raw,[rec,{...rec,id:'other'}]).length,0);
assert.equal(matchCity(raw,[{...rec,ring:ring.map(([x,z])=>[x+1.8,z])}]).length,1);
assert.equal(matchCity(raw,[{...rec,ring:ring.map(([x,z])=>[x+4,z])}]).length,0);
const coords=ring.map(([x,z],i)=>[raw.center[0]-z/111132,raw.center[1]+x/(111320*Math.cos(raw.center[0]*Math.PI/180)),i===1?9:8].join(' ')).join(' ');
const xml='<bldg:Building gml:id="one"><bldg:measuredHeight>9</bldg:measuredHeight><bldg:lod0RoofEdge><gml:posList>'+coords+'</gml:posList></bldg:lod0RoofEdge><bldg:RoofSurface><gml:posList>'+coords+'</gml:posList></bldg:RoofSurface></bldg:Building>';
const rows=matchCity(raw,cityRecords(xml,raw));
const lod=buildScene({...raw,regional:{plateau:{rows,credit}}},preset,opts).buildings[0];
assert.equal(lod.roofPlanes.length,1);
assert.deepEqual(lod.roofPlanes[0].map(p=>p[1]),[-1,0,-1,-1]);
assert.equal(cityRecords(xml.replace('<bldg:RoofSurface>','<bldg:RoofSurface><gml:interior/>'),raw)[0].roofPlanes,undefined);
assert.deepEqual(groundHints(8,()=>[50,110,51,255]).green,[0,2,1,3]);
assert.equal(groundHints(8,(x,z)=>Math.abs(x)<2?[75,74,76,255]:[140,141,139,255]).paved.length,4);
assert.deepEqual(groundHints(8,()=>null),{paved:[],green:[]});
console.log('Neighbouring mesh, duplicates, overlap, roof planes, vegetation and paved ground passed');

import {readCityStream} from '../src/regional.js';
import {speciesArchive,treeRecords,treeForm,checkedTrees} from '../src/city-trees.js';
import {plantSurvey} from '../src/tree-survey.js';
import {zipSync,strToU8} from 'three/addons/libs/fflate.module.js';
import {C} from '../src/surface.js';
{
  const bytes=(data,width=17)=>new ReadableStream({
    start(s){
      const a=strToU8(data);
      for(let i=0;i<a.length;i+=width)s.enqueue(a.subarray(i,i+width));
      s.close();
    }
  });
  const collection='<gml:Collection><bldg:BuildingPart>敷地</bldg:BuildingPart>'+xml+xml.replace('one','two')+'</gml:Collection>';
  const list=await readCityStream(bytes(collection,1),raw);
  assert.deepEqual(list.map(r=>r.id),['one','two'],'split tags and multibyte text');
  assert.equal((await readCityStream(bytes(xml.slice(0,-6)),raw)).length,0);
  assert.equal((await readCityStream(bytes(xml.slice(0,-12)+xml),raw)).length,1);
  assert.equal((await readCityStream(bytes('<bldg:Building gml:id="huge">'+' '.repeat(9437271)+'</bldg:Building>'+xml,16384),raw)).length,1);
  assert.equal(await readCityStream(bytes(collection),raw,undefined,50),undefined);
  let cancelled=0;
  const stream=new ReadableStream({cancel(){cancelled++}});
  const abort=new AbortController();abort.abort();
  assert.equal(await readCityStream(stream,raw,abort.signal),undefined);
  assert.equal(stream.locked,false);assert.equal(cancelled,1);
  const courtyard={...raw,buildings:[{rings:[poly,[[-1,-1],[-1,1],[1,1],[1,-1]]]}]};
  const match=matchCity(courtyard,cityRecords(xml,courtyard));
  assert.equal(match[0]?.height,9);assert(!match[0].roofPlanes);
  const result=prepareRegion({...courtyard,regional:{plateau:{rows:match,credit}}},opts);
  assert.equal(result.buildings[0].rings.length,2);
  assert(!result.buildings[0].cityRoof);

  const tree='<veg:SolitaryVegetationObject gml:id="veg_1"><veg:species codeSpace="codelists/SolitaryVegetationObject_species.xml">F44</veg:species>'+
    '<veg:height uom="m">9.2</veg:height><veg:trunkDiameter uom="cm">27.2</veg:trunkDiameter>'+
    '<uro:lod0Geometry><gml:Point><gml:pos>35.7053 139.6497 0</gml:pos></gml:Point></uro:lod0Geometry>'+
    '<veg:lod2Geometry><gml:pos>35.7054 139.6497 55</gml:pos></veg:lod2Geometry></veg:SolitaryVegetationObject>';
  const [r]=treeRecords(tree,raw);
  assert.deepEqual(r,{id:'veg_1',x:0,z:0,height:9.2,trunk:.272,code:'F44'});
  assert.equal(treeRecords(tree.replaceAll('lod0Geometry','lod2Geometry'),raw).length,0);
  assert.equal(treeRecords(tree.replace('35.7053','36.7053'),raw).length,0);
  assert.equal(treeRecords(tree.replace('uom="m"','uom="ft"'),raw)[0].height,undefined);
  assert.equal(checkedTrees([r,{...r,id:'veg_2'},{...r,x:4},{...r,x:Infinity}],100).length,1);
  const name='root/codelists/SolitaryVegetationObject_species.xml',dict=strToU8('<gml:Definition><gml:description>イチョウ</gml:description><gml:name>F44</gml:name></gml:Definition>');
  const zip=zipSync({[name]:dict,'other.xml':strToU8('not a tree')});
  assert.equal((await speciesArchive(zip)).get('F44'),'イチョウ');
  assert.equal((await speciesArchive(zipSync({[name]:new Uint8Array(512001)}))).size,0);
  assert.equal((await speciesArchive(new Uint8Array(2000001))).size,0);
  assert.equal(treeForm('ケヤキ'),'zelkova');
  assert.equal(treeForm('ソメイヨシノ'),'sakura');
  const unicode=tree.replace(/<veg:species.*<\/veg:species>/,'<veg:species>ケヤキ</veg:species>');
  assert.equal((await readCityStream(bytes(unicode,1),raw,undefined,3000,'veg'))[0].species,'ケヤキ');

  const prefix='https://assets.cms.plateau.reearth.io/assets/qa/';
  const files={bldg:[{code:'53394541',url:prefix+'b.gml',fileSize:147000000}],veg:[{code:'53394541',url:prefix+'v.gml',fileSize:2000000}]};
  const city={year:2025,cityName:'Test',cityCode:'00000',metadataZipUrls:[prefix+'t_codelists.zip'],files};
  const urls=[];
  let missing=false;
  globalThis.fetch=async url=>{
    urls.push(url);
    if(url.startsWith('https://api.plateauview.mlit.go.jp/'))return Response.json({cities:[city,city]});
    if(url===prefix+'b.gml')return new Response(bytes(xml));
    if(url===prefix+'v.gml')return new Response(bytes(tree));
    if(url===prefix+'t_codelists.zip'&&!missing)return new Response(zip);
    throw Error('unavailable');
  };
  try{
    const data=await regionalData(raw,{plateau:true});
    assert.equal(data.plateau?.vegetation?.[0].species,'イチョウ');
    assert.equal(data.plateau.rows[0].id,'one');
    assert.equal(urls.length,4,'one request per unique source');
    const rich=buildScene({...raw,regional:data},preset,opts);
    assert.equal(rich.plateauTrees[0].trunk,.272);
    const noTrees=buildScene({...raw,regional:data},preset,{...opts,plateau:false});
    assert(!noTrees.plateauTrees?.length);
    missing=true;
    const fallback=await regionalData(raw,{plateau:true});
    assert.equal(fallback.plateau.vegetation[0].species,undefined);
    assert.equal(fallback.plateau.vegetation[0].code,'F44');
    assert.equal(fallback.plateau.rows.length,1);
    const n=urls.length;
    assert.deepEqual(await regionalData({...raw,center:[45.5,-73.5]},{plateau:true}),{});
    assert.equal(n,urls.length);
  }finally{globalThis.fetch=old;}
  const clear={at:()=>false},surface={grid:{at:x=>x>=8?C.ARTERIAL:C.GRASS},railAt:()=>false,
    landmarkWalk:x=>x===4,solids:{hit:()=>false},wet:clear,deck:clear};
  const scene={size:100,plateauTrees:[r,{...r,x:.51,id:'v2'},{...r,x:4,id:'v3'},{...r,x:10,id:'v4'}]};
  plantSurvey(scene,surface,{species:{}},()=>true);
  assert.equal(surface.treeSurvey.placed,1);assert.deepEqual(surface.treeSurvey.excluded,{duplicate:1,approach:1,landUse:1});
}
console.log('Stream limits, partial CityGML, courtyards, vegetation records, species and offline fallback passed');
