import assert from 'node:assert/strict';
import {matchStreetTrees} from '../src/street-tree-evidence.js';
import {plantStreetTrees} from '../src/street-tree-plant.js';
import {checkedTrees} from '../src/city-trees.js';
import {C} from '../src/surface.js';
import {prepareRegion} from '../src/regional.js';
const p=(id,x,z,extra={})=>({id,x,z,species:'イチョウ',height:12,trunk:.6,...extra});
const plateau=[p('p1',0,0),p('p2',15,0),p('p3',25,0),p('p4',29,0)];
const official=[p('r1',.8,0,{height:10,crownSpread:3.2}),p('r2',14,0,{species:'ケヤキ',crownSpread:5}),p('r3',27,0,{crownSpread:4}),p('r4',40,0,{crownSpread:5,surveyType:'tokyo-road-tree'})];
const result=matchStreetTrees(plateau,official,100);
assert.equal(result.stats.matched,1);assert.equal(result.stats.ambiguous,2);assert.equal(result.stats.additions,1);
assert.equal(result.plateau.length,plateau.length);
assert.deepEqual(result.plateau.slice(1),plateau.slice(1));
assert.equal(result.plateau[0].height,12);assert.equal(result.plateau[0].x,0);assert.equal(result.plateau[0].trunk,.6);
assert.equal(result.plateau[0].crownSpread,3.2);
assert.equal(result.plateau[0].crownSource,'tokyo-road-tree');
assert.deepEqual(plateau[0],p('p1',0,0));
assert.deepEqual(matchStreetTrees(plateau,[],100).plateau,plateau);
assert.equal(checkedTrees([{...result.plateau[0],crownSpread:999}],100)[0].crownSpread,undefined);
const falseAt={at:()=>false},treeList=[{x:20,z:0,height:5}];
const surface={grid:{at:(x)=>x>30?C.ARTERIAL:C.SIDEWALK},wet:falseAt,deck:falseAt,treeList,railAt:()=>false,solids:{hit:()=>false}};
let added=0;
plantStreetTrees({size:100,streetTreeRoots:[p('new',8,0),p('dupe',21,0),p('road',40,0)]},surface,{species:{}},(_,x,z,sz,max,rng,observed,record)=>{
  assert(observed);assert.equal(record.surveyType,'tokyo-road-tree');assert.equal(x,8);added++;treeList.push({x,z,height:record.height});return true;
});
assert.equal(added,1);assert.equal(surface.streetTreeSurvey.excluded['existing-tree'],1);assert.equal(surface.streetTreeSurvey.excluded.landUse,1);
const raw={center:[35.7,139.7],size:100,buildings:[],trees:[],credits:[],regional:{streetTrees:{center:[35.7,139.7],size:100,credit:{text:'official',link:'https://example.com'},vegetation:official}}};
const prepared=prepareRegion(raw,{});
assert.equal(prepared.streetTreeRoots.length,4);assert(prepared.credits.some(c=>c.text==='official'));
assert.equal(prepareRegion({...raw,center:[35.71,139.71]},{}).streetTreeRoots,undefined);
assert.equal(prepareRegion(raw,{streetTrees:false}).streetTreeRoots,undefined);
console.log('street-tree evidence: distinct root mapping, no replacement, collision/road rejection, coordinate guard and empty inventory passed');

import {surveyedTreeJunctionGuard} from '../src/street-tree-junctions.js';
const road=(points,extra={})=>({kind:'street',width:6,points,...extra});
const straight=[road([[-30,0],[0,0]]),road([[0,0],[30,0]])];
assert.equal(surveyedTreeJunctionGuard({roads:straight})(0,4),null,'collinear tile seam');
const bend=[road([[-30,0],[0,0]]),road([[0,0],[20,10]])];
assert.equal(surveyedTreeJunctionGuard({roads:bend})(0,4),null,'two-leg bend');
const junction=[...straight,road([[0,0],[0,20]])];
assert.equal(surveyedTreeJunctionGuard({roads:junction})(4,2),'junction','three distinct legs');
assert.equal(surveyedTreeJunctionGuard({roads:[road([[-30,0],[30,0]]),road([[0,-25],[0,25]])]})(3,3),'junction','true crossing');
assert.equal(surveyedTreeJunctionGuard({roads:[road([[-30,0],[30,0]]),road([[0,-25],[0,25]],{bridge:true})]})(3,3),null,'different level');
assert.equal(surveyedTreeJunctionGuard({roads:[...straight,road([[0,-1],[30,-1]])]})(0,4),null,'parallel fragments');
assert.equal(surveyedTreeJunctionGuard({roads:[],osm:{nodes:[{kind:'signal',x:5,z:5}]}})(7,5),'mapped-node');
assert.equal(surveyedTreeJunctionGuard({roads:[],osm:{nodes:[{kind:'stop',x:5,z:5}]}})(6,5),'mapped-node');
assert.equal(surveyedTreeJunctionGuard({roads:[],osm:{ways:[{crosswalk:'marked',points:[[0,0],[15,0]]}]}})(8,1),'mapped-crosswalk');
assert.equal(surveyedTreeJunctionGuard({roads:[],pois:[{class:'entrance',subclass:'subway_entrance',x:10,z:0}]})(10,1),'mapped-entrance');
console.log('surveyed roots only: actual junction legs, split road, bend, overpass, signals, entrances and mapped crossings passed');

import {taitoTrees} from '../src/taito.js';
const ueno={center:[35.71835,139.77655],size:560};
const asakusa={center:[35.71334,139.79668],size:592};
for(const area of [ueno,asakusa]){
  const hits=taitoTrees(area);
  assert(hits.length>100);
  assert(hits.every(t=>t.estimated&&t.height>=3.5&&t.height<=18&&Math.max(Math.abs(t.x),Math.abs(t.z))<area.size/2));
  assert.deepEqual(taitoTrees(area),hits);
}
for(const center of [null,[35.705,139.65],[51.5,0],[0,0]])assert.equal(taitoTrees({center,size:560}).length,0);

import {pavementHints} from '../src/taito-paving.js';
import {barkRelief} from '../src/bark-relief.js';
assert.equal(atob(barkRelief).length,256*256);
for(const [center,size,points] of [
  [[35.71835,139.77655],560,[[-139.85,245.2],[-146.64,258.29]]],
  [[35.71334,139.79668],592,[[-25.19,-143.3],[-35.86,-144.75]]]
]){
  const road={kind:'footpath',width:2,points},s={center,size,roads:[road]};
  assert(pavementHints(s)?.has(road));
  for(const changes of [{bridge:true},{layer:-1},{tram:true},{kind:'rail'}])
    assert.equal(pavementHints({...s,roads:[{...road,...changes}]}),null);
  assert.equal(pavementHints({...s,center:null}),null);
  assert.equal(pavementHints({...s,center:[35.7,139.65]}),null);
}
