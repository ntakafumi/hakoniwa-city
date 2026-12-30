import {prefix} from './style/frame-uploads.js';
import * as THREE from 'three';
// One set of instance matrices for walking, reflections, shadow passes and export.
// Switch a whole spatial cell only after its nearest point has passed the threshold.
// Core, twigs and leaf sprays always switch together, even on steep ground.
export function treeDistance() {
  const cells=[], pools=new Map(), pending=new Set();
  // Distant cells of the same species share an instance buffer. Upload it
  // only when a cell changes band or a tree crosses a visibility margin.
  function flush() {
    for(const bundle of pending){
      const dst=bundle.mesh;
      let start=0;
      // Keep the full buffer, in two stable runs. Shadows and independent
      // cameras use all instances. For horizontal reflections the x/z
      // footprint lies in the same wedge as the main view.
      const matrices=dst.instanceMatrix.array,colours=dst.instanceColor?.array;
      for(let pass=0;pass<=1;pass++) {
        for(const {cell,mesh} of bundle.list)if(cell.low){
          const m=mesh.instanceMatrix.array,c=mesh.instanceColor?.array;
          for(let i=0;i<mesh.count;i++)if(cell.hidden[i]===pass){
            for(let j=0;j<16;j++)matrices[start*16+j]=m[i*16+j];
            if(colours)for(let j=0;j<3;j++)colours[start*3+j]=c[i*3+j];
            start++;
          }
        }
        if(!pass)bundle.shown=start;
      }
      bundle.total=start;
      dst.count=start;
      dst.visible=start>0;
      if(start) {
        prefix(dst.instanceMatrix,start);
        prefix(dst.instanceColor,start);
        // Camera rotation permutes exactly the same transforms. A band
        // change must invalidate even when the new count is identical.
        if(bundle.boundsDirty || !dst.boundingSphere){
          dst.computeBoundingSphere();
          dst.boundingSphere.radius+=1.4;
          bundle.boundsDirty=false;
        }
      }
    }
    pending.clear();
  }
  function prepare(parent) {
    for(const bundle of pools.values()){
      if(bundle.mesh)continue;
      const src=bundle.list[0].mesh;
      const dst=bundle.mesh=new THREE.InstancedMesh(bundle.far,src.material,bundle.count);
      dst.name=src.name+' (far)';
      dst.castShadow=src.castShadow;dst.receiveShadow=src.receiveShadow;
      dst.customDepthMaterial=src.customDepthMaterial;
      if(src.instanceColor)dst.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(bundle.count*3),3);
      dst.count=0;dst.visible=false;dst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // Three.js issues shadow draws before the object draw hook. Never
      // trim the shared buffer for the light, a window, or an export.
      dst.onBeforeRender=(_r,_s,camera)=>{
        if(camera===mainView||camera===waterView)dst.count=bundle.shown;
      };
      dst.onAfterRender=()=>{dst.count=bundle.total;};
      parent.add(dst);
    }
  }
  let mainView=null,waterView=null;
  const ray=new THREE.Vector3(),facing=new THREE.Vector3();
  // Project the four corner rays into the ground plane. The largest
  // half-angle covers the entire frustum, including tilted cameras.
  // If the footprint can wrap behind the eye, keep every tree.
  function select(camera,mirror=null) {
    mainView=waterView=null;
    if(!camera?.isPerspectiveCamera || exportsInProgress || !pools.size)return;
    camera.updateMatrixWorld();
    camera.getWorldDirection(facing);
    const norm=Math.hypot(facing.x,facing.z);
    if(norm<.001)return;
    const dx=facing.x/norm,dz=facing.z/norm;
    let slope=0;
    for(let i=0;i<4;i++) {
      ray.set(i&1?1:-1,i&2?1:-1,0).unproject(camera).sub(camera.position);
      const front=ray.x*dx+ray.z*dz;
      if(front<=.0001)return;
      slope=Math.max(slope,Math.abs(ray.x*dz-ray.z*dx)/front);
    }
    if(!Number.isFinite(slope))return;
    const inv=1/Math.hypot(1,slope);
    mainView=camera;waterView=mirror;
    for(const cell of cells)if(cell.low){
      const {discs,hidden}=cell;
      let dirty=false;
      for(let i=0;i<hidden.length;i++) {
        const x=discs[i*3]-camera.position.x,z=discs[i*3+1]-camera.position.z;
        const miss=(Math.abs(x*dz-z*dx)-slope*(x*dx+z*dz))*inv;
        const next=miss>discs[i*3+2]+(hidden[i]?0:3)?1:0;
        if(next!==hidden[i]){hidden[i]=next;dirty=true;}
      }
      if(dirty)for(const {bundle} of cell.parts)pending.add(bundle);
    }
    flush();
  }

  let exportsInProgress=0, eye=null, reach=1;
  function set(cell,low) {
    if (low===cell.low) return;
    cell.low=low;
    for (const {mesh,bundle} of cell.parts){
      mesh.visible=!low;
      bundle.boundsDirty=true;
      pending.add(bundle);
    }
  }
  function add(items,parts) {
    if (!items.length || !parts.length) return;
    let xmin=Infinity,xmax=-Infinity,zmin=Infinity,zmax=-Infinity,ymin=Infinity,ymax=-Infinity;
    for (const t of items) {
      const wide=Math.max(t.sx??t.scale??1,t.sz??t.scale??1)*.58;
      xmin=Math.min(xmin,t.x-wide);xmax=Math.max(xmax,t.x+wide);
      zmin=Math.min(zmin,t.z-wide);zmax=Math.max(zmax,t.z+wide);
      ymin=Math.min(ymin,t.y);ymax=Math.max(ymax,t.y+(t.sy??t.scale??1)*1.12);
    }
    // Use the actual transformed far meshes, including branches extending
    // past the trunk. The final margin covers wind and texture cutouts.
    const model=new THREE.Box3(),box=new THREE.Box3(),matrix=new THREE.Matrix4();
    const discs=new Float32Array(3*items.length);
    for(const [,far] of parts){
      if(!far.boundingBox)far.computeBoundingBox();
      model.union(far.boundingBox);
    }
    for(let i=0;i<items.length;i++){
      parts[0][0].getMatrixAt(i,matrix);
      const {min,max}=box.copy(model).applyMatrix4(matrix);
      discs[i*3]=(min.x+max.x)*.5;
      discs[i*3+1]=(min.z+max.z)*.5;
      discs[i*3+2]=Math.hypot(max.x-min.x,max.z-min.z)*.5+1.8;
    }
    const cell={parts:[],xmin,xmax,ymin,ymax,zmin,zmax,low:false,discs,hidden:new Uint8Array(items.length)};
    for(const [mesh,far] of parts){
      // Keep a coarse spatial split for the frusta of mirrors and the sun.
      const id=far.id+','+Math.floor(items[0].x/288)+','+Math.floor(items[0].z/288);
      if(!pools.has(id))pools.set(id,{far,list:[],count:0});
      const bundle=pools.get(id);
      bundle.list.push({mesh,cell});
      bundle.count+=mesh.count;
      cell.parts.push({mesh,bundle});
    }
    cells.push(cell);
  }
  function update(at,detail=1) {
    eye=at; reach=detail;
    if (exportsInProgress || !at) return;
    const {x,y,z}=at;
    for(const c of cells){
      const dx=Math.max(c.xmin-x,0,x-c.xmax),dz=Math.max(c.zmin-z,0,z-c.zmax);
      const dy=Number.isFinite(y)?Math.max(c.ymin-y,0,y-c.ymax):0;
      const range=(c.low?76:91)*detail;
      set(c,dx*dx+dy*dy+dz*dz>range*range);
    }
    flush();
  }
  async function fullResolution(write) {
    if (++exportsInProgress===1) { for(const c of cells)set(c,false);flush(); }
    try {return await write();}
    finally {if (--exportsInProgress===0)update(eye,reach);}
  }
  function dispose() {
    for(const c of cells)set(c,false);
    // Both near and far meshes are children of the city, disposed with it.
    cells.length=0;pools.clear();pending.clear();
  }
  return {add,prepare,update,select,fullResolution,dispose};
}
