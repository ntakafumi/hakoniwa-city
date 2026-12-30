import {treeForm,checkedTrees} from './city-trees.js';
import {rng,hash2} from './geo.js';
import {C} from './surface.js';

// Only the root is georeferenced. Never move a conflicting survey point
// to a nearby pavement or use the LOD0 point elevation (frequently zero).
export function plantSurvey(scene,surface,spec,add) {
  if(!scene.plateauTrees?.length)return null;
  const points=checkedTrees(scene.plateauTrees,scene.size);
  const stats=surface.treeSurvey={candidates:points.length,placed:0,withHeight:0,withSpecies:0,excluded:{}};
  const terrain=new Set([C.GRASS,C.WOOD,C.CEMETERY,C.LOT,C.PLAY,C.PLAZA]);
  const bins=new Map(),key=(x,z)=>Math.floor(x/6)*65536+Math.floor(z/6);
  function near(x,z,clearance){
    const centre=key(x,z);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const list=bins.get(centre+i*65536+j);
      if(!list)continue;
      for(const p of list){
        const r=clearance??Math.min(5.75,2.3+.19*(p.height||7));
        if((p.x-x)**2+(p.z-z)**2<r*r)return true;
      }
    }
    return false;
  }
  const skip=k=>{stats.excluded[k]=(stats.excluded[k]||0)+1;};
  const userTrees=(scene.extras?.props||[]).filter(p=>p.type==='tree');
  // Keep real positions and heights. Where two sources overlap, give
  // user edits priority, then the record with more attributes.
  for(const p of points.sort((a,b)=>(b.height||0)-(a.height||0)||a.id.localeCompare(b.id))){
    const {x,z}=p,type=surface.grid.at(x,z);
    if(!terrain.has(type)){skip('landUse');continue;}
    // A mapped plaza may include planted islands. Accept only observed
    // roots, well clear of the paths and of interactive arrival points.
    if(type===C.PLAZA && (surface.landmarkSites||[]).some(q=>q.view&&
      Math.hypot(x-q.x,z-q.z)<q.radius)){skip('forecourt');continue;}
    const blocked=surface.wet.at(x,z)?'water':surface.deck.at(x,z)?'deck':surface.railAt(x,z)?'rail':
      surface.hardAt?.(x,z)?'hardscape':surface.underViaduct?.(x,z)?'underBridge':
      surface.landmarkWalk?.(x,z)?'approach':surface.rideAt?.(x,z)?'ride':
      surface.parkAt?.(x,z)?'parking':surface.forecourtAt?.(x,z)?'forecourt':surface.cycleAt?.(x,z)?'cycle':null;
    if(blocked){skip(blocked);continue;}
    if(near(x,z,.83)||userTrees.some(q=>(q.x-x)**2+(q.z-z)**2<3.61)){skip('duplicate');continue;}
    const clearance=Math.min(1.1,.42+(p.trunk??.36)*.5);
    if([[1,0],[0,1],[-1,0],[0,-1]].some(([dx,dz])=>!terrain.has(surface.grid.at(x+dx*clearance,z+dz*clearance)))||
      surface.solids.hit(x,z,null,clearance)){skip('clearance');continue;}
    const kind=treeForm(p.species);
    const draw=rng(hash2(Math.round(x*100),Math.round(z*100))>>>0);
    if(!add(spec.species[kind]?kind:'broadleaf',x,z,1,Infinity,draw,true,p)){skip('crossing');continue;}
    const cell=key(x,z);
    if(!bins.has(cell))bins.set(cell,[]);
    bins.get(cell).push(p);stats.placed++;
    if(p.height)stats.withHeight++;
    if(p.species)stats.withSpecies++;
  }
  return near;
}
