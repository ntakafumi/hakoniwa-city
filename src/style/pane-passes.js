// Three r180 resets DoubleSide transparent materials twice per draw.
// Preserve back then front blending, including overlaps between panes.
// Use stable shaders and adjacent groups on the same object (same sort key).
// Only borrow the geometry during the main pass, never during GLB export.
export function panePasses(T){
  const cache=new WeakMap(),changed=[];
  function pair(source){
    let state=cache.get(source);
    if(!state){
      const mats=[source.clone(),source.clone()];
      state={mats,version:-1};
      cache.set(source,state);
      source.addEventListener('dispose',function release(){
        source.removeEventListener('dispose',release);
        cache.delete(source);
        for(const m of mats)m.dispose();
      });
    }
    if(state.version!==source.version){
      for(let i=0;i<2;i++){
        const m=state.mats[i];
        m.copy(source);
        m.side=i?T.FrontSide:T.BackSide;
        m.onBeforeCompile=source.onBeforeCompile;
        m.customProgramCacheKey=source.customProgramCacheKey;
        m.needsUpdate=true;
      }
      state.version=source.version;
    }
    return state.mats;
  }
  const groups=[0,1].map(materialIndex=>({start:0,count:Infinity,materialIndex}));
  return {
    begin(sheet){
      if(!sheet)return;
      for(const mesh of sheet.meshes){
        const g=mesh.geometry,m=mesh.material;
        if(!mesh.visible||!m.visible||g.groups.length||!m.transparent||m.side!==T.DoubleSide||
           m.forceSinglePass||m.name!=='Window glass')continue;
        const mats=pair(m);
        changed.push(mesh,m,g.groups);
        mesh.material=mats;g.groups=groups;
      }
    },
    end(){
      while(changed.length){
        const groups=changed.pop(),m=changed.pop(),mesh=changed.pop();
        mesh.geometry.groups=groups;mesh.material=m;
      }
    }
  };
}
