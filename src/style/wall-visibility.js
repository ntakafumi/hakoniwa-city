// An opaque vertical rectangle casts a convex visibility cone. Test both
// heights at each footprint corner, never just the centre of a detail cell.
export function covered(box,eye,w,plane) {
  const {min,max}=box;
  for(let i=0;i<4;i++){
    const dx=(i&1?max.x:min.x)-eye.x, dz=(i&2?max.z:min.z)-eye.z;
    const t=plane/(dx*w.v-dz*w.u);
    if(!(t>0 && t<.997))return false;
    const along=(eye.x-w.x+t*dx)*w.u+(eye.z-w.z+t*dz)*w.v;
    if(along<.06 || along>w.width-.06 ||
       eye.y+t*(min.y-eye.y)<w.bottom+.06 ||
       eye.y+t*(max.y-eye.y)>w.top-.06)return false;
  }
  return true;
}

// Each camera cell lists every wall within the 32 m along/normal
// limits. The diagonal margin covers oblique walls and both endpoints.
export function wallIndex(walls){
  const bins=new Map(), span=32, margin=Math.hypot(span,span);
  for(const w of walls){
    const x=w.x+w.width*w.u,z=w.z+w.width*w.v;
    const x0=Math.floor((Math.min(w.x,x)-margin)/span),x1=Math.floor((Math.max(w.x,x)+margin)/span);
    const z0=Math.floor((Math.min(w.z,z)-margin)/span),z1=Math.floor((Math.max(w.z,z)+margin)/span);
    for(let a=x0;a<=x1;a++)for(let b=z0;b<=z1;b++){
      const k=a+','+b;
      if(!bins.has(k))bins.set(k,[]);
      bins.get(k).push(w);
    }
  }
  return eye=>bins.get(Math.floor(eye.x/span)+','+Math.floor(eye.z/span))||[];
}

export function wallVisibility(city,THREE){
  const walls=[], cells=[], hidden=[], nearby=[], mirrors=[];
  city.traverse(m=>{
    if(!m.isMesh || m.isInstancedMesh)return;
    // During street reflections the shadow map is frozen. The opaque
    // static shells can be clipped too, without removing their shadows.
    if(m.castShadow && m.parent.name==='Buildings' &&
       (m.name==='c|colours'||m.name.startsWith('w|')||m.material.name?.startsWith('f|'))){
      m.geometry.computeBoundingBox();
      mirrors.push(m);
    }
    if(!m.castShadow && m.userData.cull && (m.name==='Fine detail' ||
       (m.parent.name==='Buildings' && /^(Shop rooms|Window rooms|Window glass)/.test(m.name)))){
      m.geometry.computeBoundingBox();
      cells.push(m);
    }
    if(!m.material.name?.startsWith('f|') || m.material.transparent ||
       m.material.alphaTest || m.geometry.index)return;
    const p=m.geometry.attributes.position.array;
    // Only accept intact a,b,c / a,c,d rectangles from Batch.quad.
    for(let i=0;i+17<p.length;i+=9){
      if(p[i]!==p[i+9] || p[i+1]!==p[i+10] || p[i+2]!==p[i+11] ||
         p[i+6]!==p[i+12] || p[i+7]!==p[i+13] || p[i+8]!==p[i+14] ||
         p[i+1]!==p[i+4] || p[i+7]!==p[i+16] ||
         p[i]!==p[i+15] || p[i+2]!==p[i+17] ||
         p[i+3]!==p[i+6] || p[i+5]!==p[i+8])continue;
      const x=p[i],z=p[i+2],dx=p[i+3]-x,dz=p[i+5]-z,width=Math.hypot(dx,dz);
      const bottom=Math.min(p[i+1],p[i+7]),top=Math.max(p[i+1],p[i+7]);
      if(width>=3 && top-bottom>=2)
        walls.push({m,x,z,u:dx/width,v:dz/width,width,bottom,top});
      i+=9;
    }
  });
  // These cells are baked directly in town coordinates and cast no
  // shadows. A thin street-front block often has a very loose sphere.
  const farthest=new THREE.Vector3(), frustum=new THREE.Frustum(), matrix=new THREE.Matrix4();
  const candidates=wallIndex(walls);
  const api={enabled:true,wallCount:walls.length,cellCount:cells.length,skipped:0,triangles:0,
    hide(camera,clip=null){
      api.skipped=api.triangles=0;
      if(!api.enabled)return;
      nearby.length=0;
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      for(const m of cells)if(m.visible){
        const box=m.geometry.boundingBox;
        if(!frustum.intersectsBox(box) || (clip && clip.distanceToPoint(farthest.set(
          clip.normal.x>0?box.max.x:box.min.x,clip.normal.y>0?box.max.y:box.min.y,
          clip.normal.z>0?box.max.z:box.min.z))<-.02)){
          hidden.push(m);
          m.visible=false;
          api.triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3;
        }else nearby.push(m);
      }
      // Never use an occluder behind the glass in the mirror pass.
      if(clip){
        for(const m of mirrors)if(m.visible){
          const box=m.geometry.boundingBox;
          if(!frustum.intersectsBox(box)||clip.distanceToPoint(farthest.set(
             clip.normal.x>0?box.max.x:box.min.x,clip.normal.y>0?box.max.y:box.min.y,
             clip.normal.z>0?box.max.z:box.min.z))<-.02){
            hidden.push(m);m.visible=false;
            api.triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3;
          }
        }
        api.skipped=hidden.length;return;
      }
      const eye=camera.position;
      const near=camera.near*Math.hypot(1,1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);
      const local=candidates(eye);
      api.candidates=local.length;
      for(const w of local){
        const dx=w.x-eye.x,dz=w.z-eye.z;
        if(Math.abs(dx)>32+w.width || Math.abs(dz)>32+w.width)continue;
        const along=-(dx*w.u+dz*w.v);
        if(along< -32 || along>w.width+32)continue;
        const plane=dx*w.v-dz*w.u;
        if(Math.abs(plane)<near+.1 || Math.abs(plane)>32 || !w.m.material.visible)continue;
        let parent=w.m;
        while(parent && parent.visible)parent=parent.parent;
        if(parent)continue;
        for(const m of nearby){
          if(!m.visible || !covered(m.geometry.boundingBox,eye,w,plane))continue;
          hidden.push(m);
          m.visible=false;
          api.triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3;
        }
      }
      api.skipped=hidden.length;
    },
    restore(){
      for(const m of hidden)m.visible=true;
      hidden.length=0;
    }
  };
  return api;
}
