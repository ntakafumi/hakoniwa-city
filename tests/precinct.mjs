import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Batch} from '../src/mesh.js';
import {buildSurface,C} from '../src/surface.js';
import {localFrame} from '../src/coordinates.js';
import {buildingInfo,findCourts} from '../src/tower-court.js';
import {buildLandmarks,registerLandmarks} from '../src/landmarks.js';
import {siteMatch} from '../src/landmarks/site.js';
import {ASAKUSA} from '../src/landmarks/precinct-sites.js';
import {buildingEvidence} from '../src/feature-evidence.js';
import {parseOsmTags} from '../src/fetch.js';
import {hallTags,hallUse,japaneseSite} from '../src/precinct-use.js';
import {hallSection,timberSide,timberRoof} from '../src/landmarks/ordinary-hall.js';
import {gatePlans} from '../src/landmarks/gate-plans.js';
import {buildMappedTorii} from '../src/landmarks/torii.js';
import '../src/landmarks/asakusa.js';

const preset=JSON.parse(readFileSync('presets/japan-city.json'));
const legacy={name:'test',size:180,credits:[],buildings:[],roads:[],areas:[],water:[],waterways:[],streams:[],rails:[],bridges:[],pois:[]};
const point=(q,x=0,z=0)=>{
  const t=(q.planAngle??q.facing)*Math.PI/180,s=Math.sin(t),c=-Math.cos(t);
  return (u,v)=>[x+c*u+s*v,z-s*u+c*v];
};
function footprint(town,q){
  const [w,d]=q.footprint,at=point(q,...localFrame(town.center).toLocal(q.lat,q.lon));
  return {kind:'apartment',height:9,levels:2,rings:[[at(w/2,d/2),at(-w/2,d/2),at(-w/2,-d/2),at(w/2,-d/2)]]};
}
const geometry=batch=>{
  let count=0;
  for(const [key,p] of batch.parts) {
    assert(key&&!key.includes('undefined'));
    for(const field of ['pos','uv'])assert(p[field].a.subarray(0,p[field].n).every(Number.isFinite),key);
    assert.equal(p.pos.n%9,0);count+=p.pos.n/9;
  }
  return count;
};
registerLandmarks(ASAKUSA);
let count=0,max=0,samples=0;
for(const m of ASAKUSA){
  const scene={...legacy,center:[m.lat,m.lon]};
  scene.buildings=[m,...m.parts||[]].map(q=>footprint(scene,q));
  const info=buildingInfo(scene);
  assert.equal(siteMatch(scene,info,m)?.anchor,info[0],m.name);
  assert(!siteMatch(scene,[...info,info[0]],m),'two competing footprints');
  assert(!siteMatch(scene,[...info.slice(1)],m),'missing');
  assert(!siteMatch({...scene,size:19},info,m),'cropped');
  const options=findCourts(scene,info,[m]);
  if(m.walkUnder)assert(options.overhead.has(info[0].b));
  if(m.parts){
    assert(!siteMatch(scene,info.slice(0,-1),m));
    assert.equal(findCourts(scene,info.slice(0,-1),[m]).access.footprints.size,0);
  }
  const buildings=scene.buildings.filter(q=>!options.overhead.has(q)).flatMap(b=>options.access.footprints.get(b)||b);
  const batch=new Batch(),surface=buildSurface({...scene,buildings,areas:options.access.courts},preset);
  const used=buildLandmarks({scene,info,batch,surface,detailed:true});
  assert.deepEqual([...used],[...scene.buildings.keys()],m.id);
  assert.deepEqual(scene.landmarksBuilt,[m.id]);
  const site=surface.landmarkSites[0],q=point(m,site.x,site.z);
  const fields=buildingEvidence(scene,scene.buildings[0],site);
  assert.equal(fields.kind.value,m.usage);
  assert.equal(fields.inputKind.value,'apartment');
  assert.equal(scene.buildings[0].kind,'apartment','retain classifier result for the evidence record');
  if(m.survey){
    assert.equal(fields.roofSpan.method,'lod2-span');
    assert.equal(fields.surveyHeight.value,m.survey.measuredHeight);
    assert.equal(fields.modelHeight.method,m.published?.height?'documented':'lod2-span');
    assert.equal(fields.modelHeight.value,m.height);
    assert.equal(scene.credits.filter(c=>c.text.includes('PLATEAU')).length,1);
  }
  if(m.kind==='precinct-gate'){
    for(const u of m.bays===5?[-4.41,0,4.41]:[0]){
      for(let step=-220;step<=220;step++)for(const x of [-.412,0,.412]){
        const p=q(u+x,step/18);
        assert(surface.canWalk(...p,0,'free'),m.name);
        assert(!surface.solids.hit(...p,.3,.29));
        samples++;
      }
    }
    const edge=q(m.width/2,m.depth/2);
    assert(surface.solids.hit(...edge,.3,.25),m.id+' pillar');
    assert.notEqual(surface.classAt(...q(0,0)),C.BUILDING);
  }
  if(m.kind==='asakusa-hall'||m.kind==='gongen-shrine'){
    const large=m.kind==='asakusa-hall',target=large?3.25:1.013;
    let prev=-.04;
    for(let v=large?32:9;v>(large?15.1:4.09);v-=.065){
      const p=q(0,v),h=surface.groundAt(...p,null);
      assert(h>=prev-.025&&h-prev<.226,m.name+' discontinuous approach '+[v,h,prev]);
      assert(surface.canWalk(...p,h,'free'));
      prev=h;samples++;
    }
    assert(Math.abs(prev-target)<.026);
  }
  const d=geometry(batch);
  assert(d>6 && d<80000,m.id+' triangles '+d);
  count++;max=Math.max(max,d);
}
const way={type:'way',id:1131143799,tags:{man_made:'ceremonial_gate',ceremonial_gate:'torii'},
 geometry:[{lat:35,lon:139.00005},{lat:35,lon:139},{lat:35,lon:138.99995}]};
const scene={...legacy,center:[35,139],osm:parseOsmTags({elements:[way,way,{...way,id:1,geometry:[{},{}]}]},35,139)};
assert.equal(scene.osm.torii.length,1);
assert.equal(gatePlans(scene)[0].heightSource,'estimated');
const batch=new Batch(),surface=buildSurface(scene,preset);
assert.equal(buildMappedTorii(scene,surface,batch)[0].form,'shinmei');
assert(!surface.solids.hit(0,0,null,.315));
assert(surface.solids.hit(gatePlans(scene)[0].span*.313,0,null,.3));
assert(geometry(batch)>0);
assert.equal(gatePlans({...scene,osm:{torii:[{},null,{id:1,endpoints:[[0,0],[NaN,2]]}]}}).length,0);
assert.equal(gatePlans({...scene,osm:null}).length,0);
assert.equal(gatePlans({...scene,size:4}).length,0);
console.log('Precinct models',count,'walk checks',samples,'max triangles',max);

// Use the tagged footprint, not the denomination of the nearest precinct.
{
  const jp=japaneseSite({center:[35.714,139.797]});
  assert(jp);
  assert(!japaneseSite({center:[35.714,139.797],countryCode:'US'}));
  assert(!japaneseSite({center:[48.86,2.36]}));
  assert(!japaneseSite({}));
  const use=hallTags({building:'shrine',religion:'buddhist',name:'観音堂'});
  assert.equal(hallUse(use,jp),'temple');
  assert.equal(hallUse(use,false),'public');
  assert.equal(hallUse(hallTags({building:'temple',religion:'shinto'}),jp),'shrine');
  assert.equal(hallTags({building:'shrine',name:'薬師堂'}).kind,'temple');
  assert.equal(hallTags({building:'yes',tourism:'museum'}).basis,'museum');
  assert.equal(hallTags({building:'church',amenity:'place_of_worship'}).kind,'public');
  assert.equal(hallTags({building:'yes',amenity:'place_of_worship',religion:'muslim'}).kind,'public');
  for(const t of [null,{}, {building:'house',religion:'shinto'},
    {building:'yes',religion:'shinto',name:'社務所'}, {building:'yes',name:'公園'},
    {building:'temple',shop:'gift'}, {building:'shrine',name:'神輿庫'},
    {building:'temple',disused:'yes'}, {building:'temple',amenity:'toilets'}])assert(!hallTags(t));
  const b={seed:12,rings:[[[-6,-4],[6,-4],[6,4],[-6,4]]],kind:'temple',known:true,
    height:8,levels:1,hallUse:use,mappedFields:['kind'],osmWay:42};
  const original=buildingEvidence({},b,null);
  assert.equal(original.religion.value,'buddhist');
  const fields=buildingEvidence({},b,{usage:'shrine',id:'different'});
  assert.equal(fields.inputReligion.value,'buddhist');
  assert(!fields.religion);
  const plan={ux:1,uz:0,cx:0,cz:0,long:12,short:8};
  for(const shrine of [true,false]){
    const base=12.5,batch=new Batch(),edge={len:12,a:[-6,4],dx:1,dz:0,nx:0,nz:1};
    const p=hallSection(b,plan,1,null,{},shrine,7.5,.5);
    assert(p.custom&&p.wallTop<7.5);
    assert.equal(p.top,7.5);
    timberSide(p,edge,base,p.wallTop,true,batch,batch,b.seed);
    timberRoof(batch,plan,base,p,'r|kawara|#454545');
    const triangles=geometry(batch);
    assert(triangles>100&&triangles<8200);
    let highest=-Infinity;
    for(const g of batch.parts.values())for(let i=1;i<g.pos.n;i+=3)highest=Math.max(highest,g.pos.a[i]);
    assert(Math.abs(highest-(base+p.top))<.01);
    const section=(b,ratio=1,survey=null,style={})=>hallSection(b,plan,ratio,survey,style,shrine,4,.5);
    assert(!section(b,.92).custom);
    assert(!section(b,1,[{}]).custom);
    for(const style of [{roofShape:'flat'},{height:6}])assert(!section(b,1,null,style).custom);
    for(const extra of [{rings:[...b.rings,[]]},{minHeight:1},{hallUse:{form:'pagoda'}}])assert(!section({...b,...extra}).custom);
  }
}

