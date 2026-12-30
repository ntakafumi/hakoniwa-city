import * as THREE from 'three';

// The active prefix is fully regenerated. A future longer prefix always
// includes every prior change, even when a mesh was culled last frame.
export function prefix(attr,n){
  if(!attr||!n)return;
  attr.clearUpdateRanges();
  attr.addUpdateRange(0,n*attr.itemSize);
  attr.needsUpdate=true;
}

// A pavement render and the following main render share the same world
// matrices. Three otherwise rebuilds and uploads the bone texture twice.
// Do not skip the first call if the avatar was outside the mirror frustum.
export function posePair(){
  const standard=THREE.Skeleton.prototype.update;
  const cache=new WeakMap();
  let entries=null;
  function begin(model){
    entries=cache.get(model);
    if(!entries){
      entries=[];cache.set(model,entries);
      const seen=new Set();
      model?.traverse(o=>{
        const s=o.skeleton;
        if(!o.isSkinnedMesh||!s||seen.has(s)||s.update!==standard||
           Object.hasOwn(s,'update')||!Object.isExtensible(s))return;
        seen.add(s);
        const item={s,done:false,update(){
          if(!item.done){standard.call(s);item.done=true;}
        }};
        entries.push(item);
      });
    }
    for(const item of entries){
      if(item.s.update!==standard||Object.hasOwn(item.s,'update'))continue;
      item.done=false;
      item.s.update=item.update;
    }
  }
  function end(){
    if(!entries)return;
    for(const {s,update} of entries)if(s.update===update)delete s.update;
    entries=null;
  }
  return {begin,end};
}
