import {staticVisibility} from './shadow-volume.js';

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

export function wallVisibility(city,THREE,environment=null){
  const walls=[], cells=[], hidden=[], nearby=[], mirrors=[];
  const spans=new WeakMap(), cut=[];
  let mainView=null;
  // Three renders the shadow map first. Static shells with an active
  // shadow must present the full draw range there and in every other pass.
  function installRange(m){
    if(m.onBeforeRender!==THREE.Object3D.prototype.onBeforeRender||
       m.onAfterRender!==THREE.Object3D.prototype.onAfterRender)return;
    let changed=false;
    m.onBeforeRender=function(renderer,scene,view){
      if(view!==mainView || !m.castShadow)return;
      changed=shorten(m,null,true)===true;
    };
    m.onAfterRender=function(){
      if(changed){m.geometry.setDrawRange(0,Infinity);changed=false;}
    };
  }
  // Preserve triangle order. Only the frozen-shadow reflection pass may
  // shorten a static building draw. Never upload a second index buffer.
  function register(m){
    const g=m.geometry,p=g.attributes.position,idx=g.index;
    const n=idx?.count??p.count;
    if(n<1536||m.shopRanges||m.isSkinnedMesh||m.morphTargetInfluences||
       m.children.length||g.groups.length||m.material.transparent||!m.frustumCulled)return;
    const boxes=[];
    for(let j=0;j<n;j+=384){
      const box=new THREE.Box3(),stop=Math.min(j+384,n);
      for(let k=j;k<stop;k++){
        const i=idx?idx.getX(k):k;
        box.expandByPoint(point.fromBufferAttribute(p,i));
      }
      boxes.push(box.expandByScalar(.08));
    }
    if(m.castShadow)installRange(m);
    spans.set(m,{boxes,p,idx,n,pv:p.version,iv:idx?.version});
  }
  const point=new THREE.Vector3();
  city.traverse(m=>{
    if(!m.isMesh)return;
    if(m.isInstancedMesh){
      // A shared unit box is centred at zero. Its cell owns the bounds.
      if(m.name==='Fine detail' && !m.castShadow && m.userData.cull && m.boundingBox)cells.push(m);
      return;
    }
    // During street reflections the shadow map is frozen. The opaque
    // static shells can be clipped too, without removing their shadows.
    if(m.castShadow && m.parent.name==='Buildings' &&
       (m.name==='c|colours'||m.name.startsWith('w|')||m.material.name?.startsWith('f|'))){
      m.geometry.computeBoundingBox();
      mirrors.push(m);register(m);
    }
    if(!m.castShadow && m.userData.cull && (m.name==='Fine detail' ||
       (m.parent.name==='Buildings' && /^(Shop rooms|Window rooms|Window glass)/.test(m.name)))){
      m.geometry.computeBoundingBox();
      cells.push(m);if(m.name==='Fine detail')register(m);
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
        walls.push({m,p:m.geometry.attributes.position,version:m.geometry.attributes.position.version,x,z,u:dx/width,v:dz/width,width,bottom,top});
      i+=9;
    }
  });
  // These cells are baked directly in town coordinates and cast no
  // shadows. A thin street-front block often has a very loose sphere.
  const farthest=new THREE.Vector3(), frustum=new THREE.Frustum(), matrix=new THREE.Matrix4();
  const bounds=m=>m.isInstancedMesh?m.boundingBox:m.geometry.boundingBox;
  const triangles=m=>(m.geometry.index?.count??m.geometry.attributes.position.count)/3*(m.isInstancedMesh?m.count:1);
  const trimmed=[], identity=new THREE.Matrix4();
  // Keep one draw per cell. Interior gaps stay in the draw; only shorten
  // its ends. No index uploads or changes to transparent object ordering.
  function trim(m,clip){
    const g=m.geometry,{runs,position,index,pv,iv}=m.shopRanges;
    if(g.drawRange.start!==0 || g.drawRange.count!==Infinity || m.castShadow ||
       g.attributes.position!==position || g.index!==index || position.version!==pv ||
       index.version!==iv || !m.matrixWorld.equals(identity))return;
    let lo=0,hi=runs.length-1;
    while(lo<=hi && outside(runs[lo].box,clip))lo++;
    if(lo>hi){hidden.push(m);m.visible=false;api.triangles+=index.count/3;return;}
    while(hi>lo && outside(runs[hi].box,clip))hi--;
    const start=runs[lo].start,end=runs[hi].end;
    if(start===0 && end===index.count)return;
    g.setDrawRange(start,end-start);
    trimmed.push(g);
    api.triangles+=(index.count-end+start)/3;
  }
  function shorten(m,clip,drawing=false){
    const span=spans.get(m);
    if(!span)return;
    const {boxes,p,idx,n,pv,iv}=span,g=m.geometry;
    if(p!==g.attributes.position||idx!==g.index||pv!==p.version||iv!==idx?.version||
       g.drawRange.start!==0||g.drawRange.count!==Infinity||!m.matrixWorld.equals(identity))return;
    let lo=0,hi=boxes.length;
    while(lo<hi&&outside(boxes[lo],clip))lo++;
    if(lo===hi&&drawing){g.setDrawRange(0,0);api.triangles+=n/3;return true;}
    if(lo===hi){hidden.push(m);m.visible=false;api.triangles+=n/3;return;}
    while(hi>lo+1&&outside(boxes[hi-1],clip))hi--;
    const start=lo*384,end=Math.min(n,hi*384);
    if(!start&&end===n)return;
    if(!drawing)cut.push(g);g.setDrawRange(start,end-start);
    api.triangles+=(n-end+start)/3;
    return true;
  }
  // Keep a small set of large, nearby occluders. Missing a wall only
  // costs work. A clipped or edited wall must never hide a visible span.
  const occluders=[];
  let viewpoint;
  function gather(camera,clip){
    occluders.length=0;
    if(!camera.isPerspectiveCamera || !api.occlusion)return;
    const eye=viewpoint=camera.position;
    const near=camera.near*Math.hypot(1,1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);
    for(const w of candidates(eye)){
      const dx=w.x-eye.x,dz=w.z-eye.z,plane=dx*w.v-dz*w.u;
      if(Math.abs(plane)<near+.12||Math.abs(plane)>32)continue;
      const along=-(dx*w.u+dz*w.v);
      const miss=Math.max(0,-along,along-w.width);
      const score=w.width*(w.top-w.bottom)/(plane*plane+miss*miss);
      if(miss>24 || score<.04 || (occluders.length===3&&score<=occluders[2].score))continue;
      const m=w.m,g=m.geometry,a=m.material;
      if(!m.visible||!a.visible||a.transparent||a.alphaTest||a.alphaHash||a.wireframe||
         !a.depthWrite||!a.colorWrite||a.side!==THREE.DoubleSide||a.clippingPlanes?.length||
         a.displacementMap||!m.layers.test(camera.layers)||!m.matrixWorld.equals(identity)||
         g.attributes.position!==w.p||w.p.version!==w.version||g.index||g.groups.length||
         g.drawRange.start!==0||g.drawRange.count!==Infinity)continue;
      let parent=m.parent;
      while(parent&&parent.visible)parent=parent.parent;
      if(parent)continue;
      if(clip){
        const n=clip.normal;
        const lo=n.x*w.x+n.z*w.z+clip.constant+Math.min(0,(n.x*w.u+n.z*w.v)*w.width)+
          n.y*(n.y>=0?w.bottom:w.top);
        if(lo<.02)continue;
      }
      // Avoid selecting facades completely behind the observer.
      const dir=camera.matrixWorld.elements;
      if(dx*dir[8]+dz*dir[10]+Math.min(0,(dir[8]*w.u+dir[10]*w.v)*w.width)+
         (dir[9]>=0?w.bottom-eye.y:w.top-eye.y)*dir[9]>=0)continue;
      w.score=score;w.plane=plane;
      let i=Math.min(occluders.length,2);
      while(i>0&&occluders[i-1].score<score){occluders[i]=occluders[i-1];i--;}
      occluders[i]=w;
    }
  }
  function blocked(box){
    for(const w of occluders){
      if(covered(box,viewpoint,w,w.plane)){api.coveredSpans++;return true;}
    }
    return false;
  }
  function outside(box,clip){
    if(!frustum.intersectsBox(box))return true;
    if(!clip)return blocked(box);
    const n=clip.normal;
    return clip.distanceToPoint(farthest.set(n.x>0?box.max.x:box.min.x,
      n.y>0?box.max.y:box.min.y,n.z>0?box.max.z:box.min.z))<-.02||blocked(box);
  }
  // Reuse immutable cell sub-bounds for both cameras. Never compact or
  // reorder buffers. Only remove a contiguous tail of invisible boxes.
  const shortened=[];
  function trimInstances(m,clip){
    const {runs,count,attr,geometry}=m.detailRuns;
    if(m.count!==count||m.geometry!==geometry||attr!==m.instanceMatrix||attr.version||
       m.castShadow||!m.matrixWorld.equals(identity))return;
    let n=runs.length;
    while(n && outside(runs[n-1],clip))n--;
    if(n===runs.length)return;
    api.triangles+=(count-runs[n].start)*geometry.index.count/3;
    if(!n){hidden.push(m);m.visible=false;return;}
    shortened.push(m);m.count=runs[n].start;
  }
  const candidates=wallIndex(walls),blocks=staticVisibility(city,THREE,environment);
  const api={enabled:true,occlusion:true,coveredSpans:0,blocks,wallCount:walls.length,cellCount:cells.length,skipped:0,triangles:0,
    hide(camera,clip=null,sun=null,limit=false){
      api.skipped=api.triangles=0;
      if(!api.enabled)return;
      nearby.length=0;
      api.coveredSpans=0;
      gather(camera,clip);
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      if(clip||sun)blocks.hide(frustum,clip,sun,limit,hidden);
      for(const m of cells)if(m.visible){
        const box=bounds(m);
        if(!frustum.intersectsBox(box) || (clip && clip.distanceToPoint(farthest.set(
          clip.normal.x>0?box.max.x:box.min.x,clip.normal.y>0?box.max.y:box.min.y,
          clip.normal.z>0?box.max.z:box.min.z))<-.02)){
          hidden.push(m);
          m.visible=false;
          api.triangles+=triangles(m);
        }else nearby.push(m);
      }
      for(const m of nearby){
        if(m.shopRanges)trim(m,clip);
        else if(m.detailRuns)trimInstances(m,clip);
      }
      // Never use an occluder behind the glass in the mirror pass.
      if(clip){
        for(const m of mirrors)if(m.visible){
          const box=bounds(m);
          if(!frustum.intersectsBox(box)||clip.distanceToPoint(farthest.set(
             clip.normal.x>0?box.max.x:box.min.x,clip.normal.y>0?box.max.y:box.min.y,
             clip.normal.z>0?box.max.z:box.min.z))<-.02){
            hidden.push(m);m.visible=false;
            api.triangles+=triangles(m);
          }
        }
        for(const m of mirrors)if(m.visible){
          shorten(m,clip);
        }
        for(const m of nearby)if(m.visible&&!m.isInstancedMesh)shorten(m,clip);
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
          if(!m.visible || !covered(bounds(m),eye,w,plane))continue;
          hidden.push(m);
          m.visible=false;
          api.triangles+=Number.isFinite(m.geometry.drawRange.count) ? m.geometry.drawRange.count/3 : triangles(m);
        }
      }
      // staticVisibility has already removed the shadow flag only for
      // casters that cannot contribute to this frame's shadow map.
      if(api.occlusion){
        mainView=camera;
        for(const m of mirrors)if(m.visible&&!m.castShadow)shorten(m,null);
        for(const m of nearby)if(m.visible&&!m.castShadow&&!m.isInstancedMesh)shorten(m,null);
      }
      api.skipped=hidden.length;
    },
    restore(){
      for(const m of shortened)m.count=m.detailRuns.count;
      shortened.length=0;
      mainView=null;
      for(const g of trimmed)g.setDrawRange(0,Infinity);
      trimmed.length=0;
      for(const g of cut)g.setDrawRange(0,Infinity);
      cut.length=0;
      blocks.restore();
      for(const m of hidden)m.visible=true;
      hidden.length=0;
    }
  };
  return api;
}
