import {buildScene} from '../src/spec.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = path => JSON.parse(readFileSync(path));
const base=read('examples/demo-town/raw.json'), preset=read('presets/japan-city.json');
const rect=(x,w,h)=>[[[x-w/2,6],[x+w/2,6],[x+w/2,6+h],[x-w/2,6+h]]];
function trial(station,shops,zone='',width=8,poi=''){
 const raw={...base,roads:[{points:[[-90,0],[90,0]],class:'minor',layer:0}],rails:[],water:[],waterways:[],
 areas:zone?[{class:zone,rings:rect(0,120,40)}]:[],buildings:[0,-13,13].map(x=>({rings:rect(x,width,11),height:null})),
 pois:[-13,13].slice(0,shops).map(x=>({class:'cafe',x,z:10})),osm:{nodes:station?[{kind:'station_entrance',x:32,z:0}]:[],ways:[]}};
 if(poi)raw.pois.push({class:poi,x:0,z:10});
 const b=buildScene(raw,preset).buildings[0];
 console.log(station,shops,zone,width,poi,b.kind,b.inferredUse);
 return b.kind;
}
assert.equal(trial(false,0),'house');
assert.equal(trial(true,0,'residential'),'house');
assert.equal(trial(false,1),'house');
assert.equal(trial(true,1),'shop');
assert.equal(trial(false,2),'shop');
assert.equal(trial(false,0,'retail',5),'shop');
assert.equal(trial(false,0,'',5),'townhouse');
assert.equal(trial(true,2,'school'),'house');
assert.equal(trial(true,2,'commercial',8,'lodging'),'townhouse');
import {parseOsmTags} from '../src/fetch.js';
import {mappedTrade} from '../src/trades.js';
const osm=parseOsmTags({elements:[
 {type:'way',center:{lat:0,lon:0},tags:{shop:'convenience',level:'0'}},
 {type:'node',lat:0,lon:0,tags:{shop:'books',level:'2'}}
]},0,0);
assert.equal(osm.businesses.length,1);
const raw={...base,roads:[],waterways:[],water:[],rails:[],areas:[],buildings:[{rings:rect(0,8,10),height:null}],pois:[]};
for (const trade of ['cafe','pharmacy','florist','bakery','books','hairdresser','convenience','sushi','clinic','bank','restaurant']) {
 raw.pois=[{class:'shop',subclass:trade,x:0,z:9}];
 const b=buildScene(raw,preset).buildings[0];
 assert.equal(b.trade,trade);assert.equal(b.kind,'shop');assert.ok(mappedTrade(b.trade));
}
osm.businesses[0].z=10;raw.osm=osm;
const chosen=buildScene(raw,preset).buildings[0];
assert.equal(chosen.trade,'convenience');assert.equal(chosen.tradeSource,'osm');
assert.deepEqual(chosen.businesses,['convenience','restaurant']);
console.log('Trade tests passed');
const way={type:'way',id:723,tags:{building:'apartments','building:levels':'4',height:'13.5 m',
 'roof:shape':'hipped','building:colour':'#af9165','roof:colour':'grey'},
 geometry:[...rect(0,8,10)[0],[-4,6]].map(([x,z])=>({lon:x/111320,lat:-z/111132}))};
function address(elements){
 const osm=parseOsmTags({elements},0,0);
 return buildScene({...raw,pois:[],osm},preset).buildings[0];
}
const apt=address([way]);
assert.equal(apt.osmWay,723);
assert.equal(apt.kind,'apartment');
assert.equal(apt.levels,4);
assert.equal(apt.height,13.5);
assert.deepEqual(apt.style,{wall:'#af9165',roof:'#919191',roofShape:'hip'});
assert.equal(address([way,{...way,id:724}]).osmWay,undefined);
assert.equal(address([{...way,geometry:way.geometry.map(p=>({...p,lon:p.lon+.0001}))}]).osmWay,undefined);
assert.equal(address([{...way,tags:{building:'yes',height:'20 ft','roof:colour':'invalid'}}]).osmWay,undefined);
console.log('Footprint tests passed');

const named=(pois,buildings=raw.buildings)=>buildScene({...raw,osm:null,pois,buildings},preset).buildings[0];
const tenant={x:0,z:9,class:'fast_food',subclass:'noodle',source:'osm',name:'試験店舗'};
assert.equal(named([tenant]).shopName,tenant.name);
assert.equal(named([tenant]).trade,'noodle');
assert.equal(named([{...tenant,x:5}]).shopName,undefined);
assert.equal(named([tenant,{...tenant,name:'別店舗'}]).shopName,undefined);
assert.equal(named([tenant,{...tenant,ground:true,name:'一階店'}]).shopName,'一階店');
assert.equal(named([{...tenant,name:'a|x|b'}]).shopName,undefined);
assert.equal(named([tenant],[raw.buildings[0],raw.buildings[0]]).shopName,undefined);
const tag=parseOsmTags({elements:[{type:'node',id:7,lat:0,lon:0,tags:{shop:'books',name:'Test','name:ja':'試験書店',level:0}}]},0,0);
assert.equal(tag.businesses[0].name,'試験書店');
assert.equal(tag.businesses[0].ground,true);
