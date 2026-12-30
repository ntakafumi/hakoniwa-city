import {taitoTrees,taitoSource} from './taito.js';
import {treeForm,checkedTrees} from './city-trees.js';
import {TOKYO_TREES} from './street-tree-evidence.js';
import {surveyedTreeJunctionGuard} from './street-tree-junctions.js';
import {rng,hash2} from './geo.js';
import {C} from './surface.js';

// Only supplement safely missing roots after ordinary planting. Existing
// trees are never displaced, deleted, or reseeded by this inventory.
export function plantStreetTrees(scene,surface,spec,add) {
  const extra=taitoTrees(scene);
  if(!scene.streetTreeRoots?.length&&!extra.length)return;
  const roots=checkedTrees(scene.streetTreeRoots||[],scene.size),stats=surface.streetTreeSurvey={records:roots.length,placed:0,excluded:{}};
  const ground=new Set([C.LOT,C.GRASS,C.WOOD,C.CEMETERY,C.PLAZA,C.SIDEWALK]);
  const junctionBlock=surveyedTreeJunctionGuard(scene);
  const added=surface.taitoVegetation={candidates:extra.length,placed:0,excluded:{}};
  const reserved=[...(scene.trees||[]),...(scene.aerialTrees||[])];
  // No per-candidate scan of the whole forest. Prioritise taller crowns
  // in gaps, retaining all existing and surveyed trees.
  const cells=new Map(), key=(i,j)=>i+','+j;
  function insert(x,z,h){
    const k=key(Math.floor(x/12),Math.floor(z/12));
    if(!cells.has(k))cells.set(k,[]);
    cells.get(k).push({x,z,h});
  }
  for(const q of surface.treeList||[])if(q.height>2)insert(q.x,q.z,q.height);
  function occupied(x,z,h){
    const i=Math.floor(x/12),j=Math.floor(z/12);
    for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
      for(const t of cells.get(key(a,b))||[]){
        const gap=h?Math.min(11,Math.max(4,(h+t.h)*.37)):2.7;
        if((x-t.x)**2+(z-t.z)**2<gap*gap)return true;
      }
    }
    return false;
  }
  extra.sort((a,b)=>b.height-a.height);
  for(const p of [...roots,...extra]){
    const model=p.surveyType===taitoSource;
    const statsForTree=model?added:stats;
    const skip=k=>{statsForTree.excluded[k]=(statsForTree.excluded[k]||0)+1;};
    const {x,z}=p,type=surface.grid.at(x,z);
    if(model && (surface.deck2?.at(x,z)||roots.some(q=>(x-q.x)**2+(z-q.z)**2<9))){skip('reserved');continue;}
    if(!ground.has(type)){skip('landUse');continue;}
    if(occupied(x,z,model?p.height:0)||
       (scene.extras?.props||[]).some(q=>q.type==='tree'&&(q.x-x)**2+(q.z-z)**2<2.7**2)||
       reserved.some(q=>Array.isArray(q)&&(q[0]-x)**2+(q[1]-z)**2<2.2**2)){skip('existing-tree');continue;}
    const blocked=surface.wet.at(x,z)||surface.deck.at(x,z)||surface.railAt(x,z)||surface.underViaduct?.(x,z)||
      surface.landmarkWalk?.(x,z)||surface.rideAt?.(x,z)||surface.parkAt?.(x,z)||surface.forecourtAt?.(x,z)||surface.cycleAt?.(x,z)||
      (type!==C.SIDEWALK&&surface.hardAt?.(x,z))||
      (type===C.PLAZA&&(surface.landmarkSites||[]).some(q=>q.view&&Math.hypot(x-q.x,z-q.z)<q.radius));
    if(blocked){skip('blocked');continue;}
    const clearance=Math.min(.8,.30+(p.trunk??.36)*.5);
    if([[1,0],[0,1],[-1,0],[0,-1]].some(([dx,dz])=>!ground.has(surface.grid.at(x+dx*clearance,z+dz*clearance)))||
       surface.solids.hit(x,z,null,clearance)){skip('clearance');continue;}
    const risk=junctionBlock(x,z);if(risk){skip(risk);continue;}
    const kind=treeForm(p.species),draw=rng(hash2(Math.round(x*100),Math.round(z*100))>>>0);
    if(!add(spec.species[kind]?kind:'broadleaf',x,z,1,Infinity,draw,true,model?p:{...p,surveyType:TOKYO_TREES},!model)){skip('crossing');continue;}
    if(p.height>2)insert(x,z,p.height);
    statsForTree.placed++;
  }
  if(added.placed&&!scene.credits?.some(c=>c.text?.includes(taitoSource))){
    scene.credits=[...(scene.credits||[]),{text:taitoSource+' · 台東区 2025 / FORUM8 植生・舗装加工',
      link:'https://www.geospatial.jp/ckan/dataset/plateau-13106-taito-ku-2025'}];
  }
}
