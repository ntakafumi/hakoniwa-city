// The sun is directional. A shadow receiver must be in the view frustum
// and somewhere on a ray from the casting box, travelling away from the sun.
// Intersect the six allowed intervals in ray parameter space. Each plane
// uses its own farthest box corner, so the test can only overestimate.
// A margin covers shadow filtering, depth bias and short camera movements.
function support(n,min,max) {
  return n.x*(n.x<0?min.x:max.x)+n.y*(n.y<0?min.y:max.y)+n.z*(n.z<0?min.z:max.z);
}
export function canShade(box,planes,toSun,margin=2.5){
  let start=0,end=Infinity;
  for(let i=0;i<planes.length;i++){
    const p=planes[i],n=p.normal;
    const d=support(n,box.min,box.max)+p.constant+margin;
    const r=n.x*toSun.x+n.y*toSun.y+n.z*toSun.z;
    if(r>0) end=Math.min(end,d/r);
    else if(r<0) start=Math.max(start,d/r);
    else if(d<0)return false;
    if(start>end)return false;
  }
  return true;
}

// Keep the shadow map's actual XY footprint. It can be much smaller
// than a distant city block's bounding sphere at street level.
function shadowLimits(n,c,lo,hi,out) {
  const mid=n.x*c.x+n.y*c.y+n.z*c.z;
  out.x=n.x<0?0:3;out.y=n.y<0?1:4;out.z=n.z<0?2:5;
  out.lo=mid+lo-.2;out.hi=mid+hi+.2;
}
export function staticVisibility(city,T,environment=null){
  const list=[],omitted=[],identity=new T.Matrix4();
  const target=new T.Vector3(), horizontal={}, vertical={};
  const L=new T.Vector3(),X=new T.Vector3(),Y=new T.Vector3();
  function collect(m){
    if(!m.isMesh||m.isSkinnedMesh||m.morphTargetInfluences||m.children.length)return;
    if(m.isInstancedMesh){
      if(!m.staticBlock||!m.count)return;
      m.computeBoundingBox();
    }else{
      if(m.parent.name!=='Buildings'||!m.castShadow||!m.frustumCulled)return;
      if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
    }
    const b=m.isInstancedMesh?m.boundingBox:m.geometry.boundingBox;
    if(!b||b.isEmpty()||!Number.isFinite(b.min.x+b.min.y+b.min.z+b.max.x+b.max.y+b.max.z))return;
    const pos=m.geometry.attributes.position;
    list.push({m,b:b.clone().expandByScalar(m.isInstancedMesh?1.4:.24),
      pos,version:pos.version,matrices:m.instanceMatrix?.version,count:m.count,
      tris:(m.geometry.index?.count??pos.count)/3*(m.count??1)});
  }
  city.traverse(collect);
  // The distant skyline is a sibling of the playable city. Only its
  // immutable, non-shadow-casting batches use the same camera planes.
  environment?.traverse(m=>{if(m.districtBlock && !m.castShadow)collect(m);});
  // Keep the six extents of each immutable padded box side by side.
  // Resolve positive vertex indices once per plane instead of per mesh.
  const bounds=new Float64Array(list.length*6), corner=new Uint8Array(18), coeff=new Float64Array(24);
  list.forEach(({b},i)=>bounds.set([b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z],6*i));
  function rejected(i){
    for(let k=0,j=0;k<24;k+=4,j+=3){
      if(coeff[k]*bounds[i+corner[j]]+coeff[k+1]*bounds[i+corner[j+1]]+coeff[k+2]*bounds[i+corner[j+2]]+coeff[k+3]<0)return true;
    }
    return false;
  }
  function misses(n,i,r){
    const a=i+r.x,b=i+r.y,c=i+r.z;
    return n.x*bounds[a]+n.y*bounds[b]+n.z*bounds[c]<r.lo||
      n.x*bounds[i+3-r.x]+n.y*bounds[i+5-r.y]+n.z*bounds[i+7-r.z]>r.hi;
  }
  const api={enabled:true,blocks:list.length,pruned:0,triangles:0,
    hide(frustum,clip,light,limit,hidden){
      api.pruned=api.triangles=0;
      if(!api.enabled)return;
      const sh=light?.shadow,cam=sh?.camera;
      const active=!!(!clip&&light?.castShadow&&sh&&(sh.autoUpdate||sh.needsUpdate));
      let fit=false;
      if(active&&cam?.isOrthographicCamera&&cam.zoom===1&&!cam.view?.enabled){
        // onBeforeRender runs once the scene has updated its world matrices.
        // Both objects usually belong to the Environment group.
        target.setFromMatrixPosition(light.target.matrixWorld);
        L.setFromMatrixPosition(light.matrixWorld).sub(target).normalize();
        X.crossVectors(cam.up,L);
        if(X.lengthSq()>.00001&&L.y>0){
          X.normalize();Y.crossVectors(L,X);
          // Each axis and target projection is common to every casting block.
          shadowLimits(X,target,cam.left,cam.right,horizontal);
          shadowLimits(Y,target,cam.bottom,cam.top,vertical);
          fit=true;
        }
      }
      const planes=frustum.planes;
      for(let i=0;i<6;i++){
        const n=planes[i].normal;
        coeff[4*i]=n.x;coeff[4*i+1]=n.y;coeff[4*i+2]=n.z;coeff[4*i+3]=planes[i].constant;
        corner[3*i]=n.x<0?0:3;
        corner[3*i+1]=n.y<0?1:4;
        corner[3*i+2]=n.z<0?2:5;
      }
      api.fit=fit;api.limit=!!limit;
      for(let i=0;i<list.length;i++){
        const entry=list[i],m=entry.m;
        // Never use last frame's bounds for changing instance pools,
        // editor moves, third-party transforms or a replacement geometry.
        if(!m.visible)continue;
        // Reflections need the entire shadow footprint. A caster inside
        // it must stay even outside the main view, so skip its frustum test.
        const caster=active&&m.castShadow;
        if(caster&&!fit)continue;
        const b=entry.b;
        const inShadow=caster&&!misses(X,6*i,horizontal)&&!misses(Y,6*i,vertical);
        if(inShadow&&!limit)continue;
        const outside=rejected(6*i)||
          !!(clip&&support(clip.normal,b.min,b.max)+clip.constant<-.05);
        if(!outside&&!caster)continue;
        if(inShadow&&(!outside||canShade(b,frustum.planes,L)))continue;
        // Validate only a prospective cull. Stale geometry must always
        // keep both its visibility and its shadow.
        const {count,pos,version,matrices,tris}=entry;
        if(m.count!==count||pos!==m.geometry.attributes.position||pos.version!==version||
            matrices!==m.instanceMatrix?.version||!m.matrixWorld.equals(identity))continue;
        if(!outside){
          m.castShadow=false;
          omitted.push(m);
        }else{
          hidden.push(m);m.visible=false;
          api.pruned++;api.triangles+=tris;
        }
      }
    },
    restore(){
      for(let i=0;i<omitted.length;i++)omitted[i].castShadow=true;
      omitted.length=0;
    }
  };
  return api;
}
