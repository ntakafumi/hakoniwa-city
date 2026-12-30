import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group,PerspectiveCamera} from 'three';
import {buildingEvidence} from '../src/feature-evidence.js';
import {Batch} from '../src/mesh.js';
import {C,buildSurface} from '../src/surface.js';
import {localFrame} from '../src/coordinates.js';
import {buildingInfo,findCourts} from '../src/tower-court.js';
import {buildLandmarks,registerBuilder,registerLandmarks} from '../src/landmarks.js';
import {siteMatch,publicRoofs} from '../src/landmarks/site.js';
import {PLACES_JP} from '../src/landmarks/atlas-japan.js';
import {drawShelter} from '../src/landmarks/shelter.js';
import {makeClockFaces,hands} from '../src/landmarks/clock.js';
import {placePlanetaria} from '../src/landmarks/planetarium.js';
import {fountainApproaches} from '../src/landmarks/basins.js';
import {namedDestination,approachPoint} from '../src/arrival.js';
import '../src/landmarks/kanazawa.js';
import '../src/landmarks/kagura.js';
import '../src/landmarks/honkan.js';
import '../src/landmarks/hyokeikan.js';
import {templeRoof} from '../src/landmarks/pavilion.js';
import {coping} from '../src/landmarks/coping.js';
import {poolLevel,reflectingCourt} from '../src/style/calm-water.js';
import {dressedStone,masonryPixels} from '../src/style/dressed-stone.js';
import {gardenCourt,courtPlanting} from '../src/landmarks/garden-court.js';
import '../src/landmarks/heritage.js';
import {courtVista,vistaCache} from '../src/style/court-vista.js';

const preset=JSON.parse(readFileSync('presets/japan-city.json'));
const town=(m,buildings=[])=>({name:m.name,center:[m.lat,m.lon],size:400,buildings,roads:[],areas:[],water:[],waterways:[],streams:[],rails:[],bridges:[],pois:[]});
function shape(m,record=m) {
  const [x,z]=localFrame([m.lat,m.lon]).toLocal(record.lat,record.lon);
  const [w,d]=record.footprint,a=(record.planAngle??m.facing)*Math.PI/180,c=-Math.cos(a),s=Math.sin(a);
  return {rings:[[[-1,-1],[-1,1],[1,1],[1,-1]].map(([u,v])=>[x+c*u*w/2+s*v*d/2,z-s*u*w/2+c*v*d/2])],height:12};
}
function verify(batch) {
  let triangles=0;
  for(const [key,p] of batch.parts) {
    for(const field of ['pos','uv'])assert(p[field].a.subarray(0,p[field].n).every(Number.isFinite),key);
    assert.equal(p.pos.n%9,0); triangles+=p.pos.n/9;
  }
  assert(triangles>8&&triangles<80000,triangles);
  return triangles;
}
registerLandmarks(PLACES_JP);
let max=0;
for(const m of PLACES_JP) {
  const shapes=[m,...m.parts||[]].map(b=>shape(m,b));
  const scene=town(m,shapes),info=buildingInfo(scene),q=info[0];
  assert.equal(siteMatch(scene,info,m).anchor,q,m.name);
  assert(!siteMatch(scene,[...info,q],m),'duplicate');
  if(m.footprint[0]>m.footprint[1]*1.15)
    assert(!siteMatch(scene,info,{...m,planAngle:(m.planAngle??m.facing)+45}),'rotated');
  assert(!siteMatch(scene,info.slice(1),m),'missing');
  assert(!siteMatch(scene,info,{...m,lat:m.lat+.002}),'distant');
  assert(!siteMatch(scene,info,{...m,footprint:[4,5,2]}),'unrelated plan');
  assert(!siteMatch(scene,info.map(e=>({...e,b:{...e.b,style:{hide:true}}})),m),'respect edits');
  assert(!siteMatch({...scene,size:20},info,m),'clipped');
  if(m.parts) {
    const partial=info.slice(0,-1);
    assert(!siteMatch(scene,partial,m));
    const plan=findCourts(scene,partial,[m]);
    assert.equal(plan.overhead.size+plan.access.footprints.size+plan.access.courts.length,0);
    assert.equal(findCourts(scene,info,[m]).access.footprints.get(info[1].b).length,2);
  }
  const batch=new Batch(),surface=buildSurface(town(m),preset);
  const windows=[];
  const replaced=buildLandmarks({scene,info,batch,surface,detailed:true,glaze(...pts){
    windows.push(pts);
    assert(pts.slice(0,4).every(p=>p.every(Number.isFinite)));
  }});
  assert.equal(replaced.size,shapes.length,m.name);
  assert.deepEqual(scene.landmarksBuilt,[m.id]);
  max=Math.max(max,verify(batch));
  const site=surface.landmarkSites[0];
  if(m.kind==='museum-hyokeikan'){
    const theta=m.facing*Math.PI/180,c=-Math.cos(theta),s=Math.sin(theta);
    const xy=(u,v)=>[site.x+c*u+s*v,site.z-s*u+c*v];
    let last=-.01;
    for(let v=18.8;v>8.79;v-=.057){
      const p=xy(0,v),h=surface.groundAt(...p,null);
      assert(h>=last-.03 && h-last<.19,'continuous rise '+[v,h,last]);
      assert(surface.canWalk(...p,h,'free'));
      last=h;
    }
    assert(Math.abs(last-2.44)<.02);
    for(const u of [-5.087,5.087])assert(surface.solids.hit(...xy(u,16.14),2,.27));
    for(const u of [-3.87,-1.56,1.56,3.87])assert(surface.solids.hit(...xy(u,12.08),2.5,.27));
    assert(surface.solids.hit(...xy(0,8.36),2.5,.27));
    let top=-Infinity;
    for(const p of batch.parts.values())for(let i=1;i<p.pos.n;i+=3)top=Math.max(top,p.pos.a[i]);
    assert(Math.abs(top-site.datum-30.27)<.082,top);
    assert.equal(site.survey.measuredHeight,24.4);
    assert.equal(site.survey.roofSpan,30.27);
  }
  if(m.view) {
    assert.equal(namedDestination(m.names[0]+'、日本',[site]),site);
    assert.equal(namedDestination(m.names.at(-1)+', Japan',[site]),site);
    assert(!namedDestination(m.names[0]+'前ビル',[site]));
    assert(!namedDestination('35.4, 139.4',[site]));
    const simple={...surface,roomy:()=>true,classAt:()=>C.PLAZA,canWalk:()=>true,solids:null};
    const arrival=approachPoint(simple,'roads',site);
    assert(arrival&&arrival.lift>=0&&arrival.lift<=.135);
    if(site.approachPath){
      assert(approachPoint({...simple,classAt:()=>C.FOOTPATH},'roads',site));
      assert(!approachPoint({...simple,classAt:()=>C.GRASS},'free',site));
      const blocked={beds:[{x:arrival.x-13*Math.sin(arrival.yaw),z:arrival.z-13*Math.cos(arrival.yaw),r:52}]};
      assert(!approachPoint({...simple,gardenCourt:blocked},'free',site));
    }
    if(m.id==='nagoya-planetarium')assert(arrival.lift>.1);
    assert(!approachPoint({...simple,classAt:()=>C.ARTERIAL},'free',site));
    assert(!approachPoint({...simple,railAt:()=>true},'free',site));
    assert(!approachPoint({...simple,solids:{hit:()=>true}},'free',site));
  }
  if(m.kind==='museum-honkan'){
    const angle=m.facing*Math.PI/180,x=-Math.cos(angle),z=-Math.sin(angle);
    const xy=(u,v)=>[site.x+u*x-v*z,site.z+u*z+v*x];
    const floor=(u,v)=>surface.groundAt(...xy(u,v),5);
    for(const [k,{pos}] of batch.parts){
      for(let i=1;i<pos.n;i+=3)assert(pos.a[i]>-4&&pos.a[i]<m.height+1,k+' escaped museum height');
    }
    const record=buildingEvidence(scene,scene.buildings[0],site);
    assert.equal(record.surveyHeight.value,29.7);
    assert.equal(record.roofSpan.value,30.66);
    assert.equal(record.modelHeight.method,'lod2-span');
    assert.equal(record.ridgeAboveCourt.value,29.4);
    assert.equal(record.porchAboveCourt.value,12);
    assert.equal(record.porchAboveCourt.source,'points');
    assert.equal(record.porchAboveCourt.status,'estimated');
    assert.equal(record.porchAboveCourt.baseElevation,17.04);
    assert.equal(record.porchAboveCourt.fetched,null);
    assert.equal(scene.credits.filter(c=>c.link?.endsWith('/tokyopc-23ku-2024')).length,1);
    let crown=-Infinity,centre=-Infinity,porch=-Infinity,under=-Infinity;
    for(const p of batch.parts.values())for(let i=0;i<p.pos.n;i+=3){
      const dx=p.pos.a[i]-site.x,dz=p.pos.a[i+2]-site.z;
      const a=Math.abs(x*dx+z*dz),b=x*dz-z*dx,y=p.pos.a[i+1]-site.datum;
      crown=Math.max(crown,y);
      if(a<1 && b>=23 && b<=24)centre=Math.max(centre,y);
      if(a<14.6 && b>36 && b<51)porch=Math.max(porch,y);
      if(a<2 && b>43 && b<46 && y<5)under=Math.max(under,y);
    }
    assert(Math.abs(crown-30.66)<.08,'end tiles '+crown);
    assert(Math.abs(centre-29.37)<.1,'main ridge '+centre);
    assert(11.8<porch&&porch<12.7,'portal '+porch);
    assert(under<2,'walkway not clear '+under);
    const faces=[0,0,0,0];
    for(const [a,b,c,d,n] of windows){
      const h=Math.hypot(a[0]-b[0],a[2]-b[2]);
      assert.ok((a[2]-b[2])*n[0]+(b[0]-a[0])*n[2]>h*.999,'inverted pane');
      const u=n[0]*x+n[2]*z,v=n[2]*x-n[0]*z;
      faces[Math.abs(u)>.9?u>0?0:1:v>0?2:3]++;
    }
    assert(faces.every(n=>n>=48),'unfenestrated elevation '+faces);
    const hit=(u,v)=>surface.solids.hit(...xy(u,v),floor(u,v),.26);
    for(const sign of [-1,1]){
      assert(hit(sign*2.95,46.86),'can walk through a stone pier');
      assert(hit(sign*8.73,45.18),'can walk through a cheek');
      assert(!hit(sign*2.95,44.37),'blocked behind a freestanding pier');
      assert(!hit(sign*5.95,44.37),'blocked side doors');
      assert(!hit(sign*13.57,49.11),'blocked ramp');
      assert(hit(sign*13.57,49.11+1.374),'missing handrail');
      assert(Math.abs(floor(sign*13.57,49.11)-.9)<.14);
      let at=0;
      // Go up the ramp, turn toward the recessed gallery and walk to
      // the side door. There must be a landing where the ramp bends.
      for(let j=0;j<=144;j++){
        const u=sign*(21.83-Math.min(j,114)*.123),v=49.11-Math.max(0,j-114)*.14;
        const y=floor(u,v);
        assert(!hit(u,v)&&Math.abs(y-at)<.1,'ramp discontinuity '+[u,v,at,y]);
        at=y;
      }
      assert(Math.abs(at-1.42)<.02);
      assert(hit(sign*7.76,50.48),'missing landing guard');
      assert(!hit(sign*7.76,48.397),'landing turn obstructed');
    }
    assert(hit(0,42.57),'no door');
    assert(!hit(0,43.55),'can no longer reach entrance');
    let previous=0;
    for(let i=0;i<=100;i++){
      const v=53-i*.095,y=floor(0,v);
      assert(!hit(0,v) && y>=previous-.002 && y-previous<.098,'blocked or discontinuous steps '+[v,previous,y]);
      previous=y;
    }
    assert(Math.abs(previous-1.42)<.01);
    for(const k of ['course|terracotta','course|limestone','course|bronze','cg|#86a39e'])
      assert(batch.parts.has(k),k);
  }
  if(m.kind==='drum-gate') {
    assert(surface.solids.list().length>=2);
    for(let d=-6;d<=6;d+=.25)assert(!surface.solids.hit(d*Math.sin(m.facing*Math.PI/180),-d*Math.cos(m.facing*Math.PI/180),.5,.25));
  }
  if(m.kind==='harbour-terminal') {
    const city=new Group(),clock=makeClockFaces(surface,city,12);
    clock(3.25);assert.equal(city.children.length,1);
    assert.deepEqual(city.children[0].children.map(o=>o.rotation.z),hands(3.25));
    assert.equal(hands(3.25)[1],-Math.PI/2);
    assert.deepEqual(hands(NaN),hands(12));
  }
  if(m.kind==='planetarium') {
    const city=new Group();placePlanetaria(city,surface);
    const sphere=city.children[0];
    assert(Math.abs(sphere.position.y-sphere.geometry.parameters.radius-m.clearance)<1e-4);
    assert.equal(sphere.material.map.image.width,1024);
    sphere.geometry.dispose();sphere.material.map.dispose();sphere.material.dispose();
  }
}
// A generic map roof with a hole leaves a walkable court and has no road posts.
const m={lat:1,lon:2,footprint:[25,15],facing:0},roof={...shape(m),roofOnly:true};
roof.rings.push([[2,2],[-2,2],[-2,-2],[2,-2]]);
const scene=town(m,[roof]),info=buildingInfo(scene),surface=buildSurface(town(m),preset),batch=new Batch();
const roofs=publicRoofs(scene,info,[]);
assert.equal(roofs.get(roof).source,'osm');
drawShelter(info[0],roofs.get(roof),batch,{...surface,classAt:()=>C.ARTERIAL});
assert.equal(surface.solids.list().length,0); verify(batch);
registerBuilder('extension-test',(_m,tools)=>tools.replace(tools.site.anchor));
registerLandmarks([{...m,id:'external',kind:'extension-test',footprint:'already used by an extension',parts:[1,2]}]);
assert.equal(buildLandmarks({scene,info,batch,surface}).size,1);
assert.deepEqual(scene.landmarksBuilt,['external']);
{
  const water={formalPools:new Map([[1,{id:'ueno-fountain',jet:6.1,cx:20,cz:15}]])};
  fountainApproaches(water);
  assert.equal(water.landmarkSites,undefined);
  water.formalPools.get(1).level=15;
  fountainApproaches(water);
  assert.equal(namedDestination('上野恩賜公園、日本',water.landmarkSites).id,'ueno-fountain');
  assert.equal(namedDestination('上野駅',water.landmarkSites),null);
}
console.log('Verified mapped landmark approaches, shelter, fallback, third-party registration. Maximum static triangles',max);

// On a raised site the soffit must not sink into the gallery or door lights.
function roofAt(base){
  const box=new Batch();
  templeRoof(box,(x,z,y)=>[x,base+y,z],{iw:5,id:.001,ow:16,od:14,yTop:21,yEave:16.82,
    roofKey:'tiles',fascia:'fascia',soffit:'soffit',thick:.33});
  const p=box.parts.get('soffit').pos;
  return p.a.subarray(0,p.n).filter((v,i)=>i%3===1).map(y=>y-base);
}
const reference=roofAt(0);
for(const h of [-15,13.71,141.5,1563.3]){
  const elevated=roofAt(h);
  assert.equal(elevated.length,reference.length);
  assert(elevated.every((v,i)=>Math.abs(v-reference[i])<.0002 && v>=16.48 && v<=17.45));
}
{
  const p={cx:0,cz:20,long:41,short:18,ux:0,uz:-1,level:13.85,jet:0,id:'honkan-pool'};
  const b={...p,cz:161,level:10.73,jet:6.1,id:'ueno-fountain'};
  assert.equal(poolLevel([b,p],1,66,0,-1,11),p.level);
  assert.equal(poolLevel([p,b],1,66,0,1,11),b.level);
  assert.equal(poolLevel([b,p],-33,450,0,1,11),11);
  const q={},basins=new Map([[1,p],[2,b]]);
  assert(!reflectingCourt(q,new Map(),false)&&!q.mirrorLevel);
  assert(reflectingCourt(q,basins,false));
  const shell=new Batch();
  coping(shell,[[8,7],[10,14],[-9,14],[-9,-3],[6,-3],[8,7]],p.level,()=>.44);
  verify(shell);
  const garden={formalPools:basins,classAt:()=>C.GRASS,wet:{at:()=>0},deck:{at:()=>0},
    railAt:()=>false,heightAt:()=>0,solids:{hit:()=>false}};
  const ground=gardenCourt(garden,{conditions:{season:'spring'}});
  assert(ground.beds.length>10&&ground.beds.length<48);
  assert(ground.trees.every(t=>Math.abs(t.x)>6));
  assert(ground.seats.every(t=>Math.abs(t.x)>12));
  assert(!gardenCourt({formalPools:new Map([[1,b]])},preset));
  const unplantable=gardenCourt({...garden,classAt:()=>C.FOOTPATH},preset);
  assert(!unplantable.beds.length&&!unplantable.trees.length&&!unplantable.seats.length);
  assert.equal(courtPlanting(unplantable),null);
  const winter=gardenCourt(garden,{conditions:{season:'winter',weather:'snow'}});
  assert(!winter.flowering);
  const summer=courtPlanting(ground),snow=courtPlanting(winter);
  assert(snow.geometry.index.count<summer.geometry.index.count);
  for(const plant of [summer,snow]){
    const g=plant.geometry;
    assert(g.index.count/3<110000);
    assert(g.index.array.every(n=>n>=0&&n<g.attributes.position.count));
    for(const attr of Object.values(g.attributes))assert(attr.array.every(Number.isFinite));
    g.dispose();plant.material.dispose();
  }
}
for(const kind of ['limestone','terracotta','plinth','dressed','copestone','bronze']){
  const a=masonryPixels(kind,64),b=masonryPixels(kind,64);
  assert.deepEqual(a,b,'repeatable stone');
  assert.equal(a.normal.length,16384);
  const map=dressedStone(kind);
  assert(map.map.isDataTexture&&map.normalMap.isDataTexture&&map.emissiveMap===map.map);
  map.map.dispose();map.normalMap.dispose();map.dispose();
}
console.log('Museum stair, portal and ramps, elevated roof, formal pool level, planting, masonry and fallback passed');


// The view reflected by the entrance is shared across all of its windows.
// A suppressed post effect, a failed pass and moving to a different town
// must not leave the live renderer, player or camera in a different state.
{
  const eye=new PerspectiveCamera(),scene=new Group(),player=new Group(),puffs=new Group();
  const cache=vistaCache(),prev={camera:'main'};
  let renders=0,current=prev,failure=false,allocated=0,disposed=0;
  const captures=new Set();
  const renderer={
    shadowMap:{autoUpdate:true},
    getRenderTarget(){return current;},
    setRenderTarget(next){current=next;},
    clear(){assert.notEqual(current,prev);},
    render(actual,view){
      assert.equal(actual,scene);assert(view.isPerspectiveCamera);
      assert.equal(this.shadowMap.autoUpdate,false);
      assert.equal(player.visible,false);assert.equal(puffs.visible,false);
      if(!captures.has(current)){
        allocated++;captures.add(current);
        current.addEventListener('dispose',()=>disposed++);
      }
      renders++;
      if(failure)throw Error('test');
    }
  };
  const a=courtVista({origin:[0,6,0],normal:[0,0,1]});
  const b=courtVista({origin:[12,6,0],normal:[0,0,1]});
  const refresh=v=>cache.prepare(v,renderer,scene,eye,player,puffs);
  eye.position.set(0,0,155);refresh(a);assert.equal(renders,0);
  eye.position.set(0,6,0);puffs.visible=false;
  refresh(a);refresh(a);assert.equal(renders,1);
  assert(a.uniforms.uCourtView.value?.isTexture);
  assert.equal(a.uniforms.uCourtActive.value,1);
  assert(player.visible&&!puffs.visible);
  refresh(b);assert.equal(renders,2);
  assert.equal(a.uniforms.uCourtView.value,null);
  assert.equal(a.uniforms.uCourtActive.value,0);
  assert.equal(allocated,1);
  cache.invalidate();assert.equal(b.uniforms.uCourtActive.value,0);
  failure=true;puffs.visible=true;renderer.shadowMap.autoUpdate=false;
  assert.throws(()=>refresh(b),/test/);
  assert.equal(current,prev);assert.equal(renderer.shadowMap.autoUpdate,false);
  assert(player.visible&&puffs.visible);assert.equal(b.uniforms.uCourtView.value,null);
  failure=false;renderer.shadowMap.autoUpdate=true;refresh(b);cache.invalidate(true);
  assert(renderer.shadowMap.autoUpdate);assert.equal(current,prev);
  assert.equal(disposed,1);assert.equal(b.uniforms.uCourtActive.value,0);
  refresh(a);cache.invalidate(true);
  assert.equal(allocated,2);assert.equal(disposed,2);
}
console.log('Court reflection cache, failure recovery and release passed');
