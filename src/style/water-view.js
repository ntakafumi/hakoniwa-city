// Conservative frustum test for the actual triangles of a water sheet.
// An overall sphere can enclose a whole city even when the viewer is between
// two canals. Each box contains complete triangles (including shore padding).
import * as THREE from 'three';

export function waterView(positions) {
  const bins=new Map(),p=new THREE.Vector3();
  const span=positions.length<90000?7:20;
  for(let i=0;i+8<positions.length;i+=9) {
    const id=Math.floor(positions[i]/span)+','+Math.floor(positions[i+2]/span);
    if(!bins.has(id)) bins.set(id,new THREE.Box3());
    const box=bins.get(id);
    for(let j=0;j<9;j+=3)box.expandByPoint(p.fromArray(positions,i+j));
  }
  const boxes=[...bins.values()].map(box=>box.expandByScalar(.25));
  const frustum=new THREE.Frustum(),matrix=new THREE.Matrix4(),visible=[];
  function distance(camera) {
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(matrix);
    let closest=Infinity;
    visible.length=0;
    for(const box of boxes) if(frustum.intersectsBox(box)) {
      closest=Math.min(closest,box.distanceToPoint(camera.position));
      visible.push(box);
      // On a broad lake just use the whole target, as for the open sea.
      if(closest<30 && visible.length>180)break;
    }
    return closest;
  }

  // After distance(), project the visible areas onto the exact sampling
  // matrix of the reflected view. Only that viewport needs to be drawn.
  // The shader keeps its original full-size UVs (same texels and ripples).
  const crop=new THREE.Matrix4(),point=new THREE.Vector4();
  distance.fit=(view,project,target)=>{
    if(!visible.length||visible.length>180)return false;
    let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
    for(const {min,max} of visible)for(let i=0;i<8;i++){
      point.set(i&1?max.x:min.x,i&2?max.y:min.y,i&4?max.z:min.z,1).applyMatrix4(project);
      if(!(point.w>.001))return false;
      const x=point.x/point.w,y=point.y/point.w;
      left=Math.min(left,x);right=Math.max(right,x);
      bottom=Math.min(bottom,y);top=Math.max(top,y);
    }
    // 0.035 = the maximum normal offset in the water shader. Include a
    // guard for linear filtering, clamped rays and one reused distant frame.
    const {width:w,height:h}=target;
    const l=Math.max(0,Math.floor((Math.min(1,left)-.053)*w)-2);
    const r=Math.min(w,Math.ceil((Math.max(0,right)+.053)*w)+2);
    const b=Math.max(0,Math.floor((Math.min(1,bottom)-.053)*h)-2);
    const t=Math.min(h,Math.ceil((Math.max(0,top)+.053)*h)+2);
    const dx=r-l,dy=t-b;
    if(!(dx>0&&dy>0&&dx*dy<w*h*.82))return false;
    crop.set(w/dx,0,0,(w-r-l)/dx, 0,h/dy,0,(h-t-b)/dy, 0,0,1,0, 0,0,0,1);
    view.projectionMatrix.premultiply(crop);
    view.projectionMatrixInverse.copy(view.projectionMatrix).invert();
    target.viewport.set(l,b,dx,dy);
    return true;
  };
  return distance;
}

// The texture and its projection must always be reused as a pair. Only
// skip one pass for a short, grounded step. The ripples still run at the
// main frame rate. Near the edge of a pool the parallax is too strong.
export function waterSample() {
  const eye=new THREE.Vector3(),rotation=new THREE.Quaternion();
  let previous=null,at=-Infinity,plane,width,height,fov,wasNear;
  return function canReuse(source,time,camera,level,tw,th,distance,court) {
    const near=distance<=42;
    if (!source || !Number.isFinite(distance) || (near && (!court || distance<=3.35))) {
      previous=null;
      return false;
    }
    const step=near?Math.min(.18,.042*distance):.25;
    if (previous===source && near===wasNear && time>at && time-at<(near?44:70) &&
        tw===width && th===height && camera.fov===fov && plane===level &&
        (!near || Math.abs(camera.position.y-eye.y)<.012) &&
        Math.abs(rotation.dot(camera.quaternion))>(near?.999994:.99996) &&
        eye.distanceToSquared(camera.position)<step*step) {
      previous=null;
      return true;
    }
    previous=source;at=time;plane=level;wasNear=near;
    width=tw;height=th;fov=camera.fov;
    eye.copy(camera.position);rotation.copy(camera.quaternion);
    return false;
  };
}
