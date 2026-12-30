// glTF position morphs can touch only a small part of a skinned mesh.
// Read those values into the same RGBA atlas used by sparse-morph.js.
// Expanding each expression to a full VEC3 would cost 12 * vertices *
// expressions bytes before the game can draw even a single frame.
export function sparsePositions(rows,count,compact=false) {
  if(!rows || rows.length<4 || rows.length>48 ||
     !Number.isSafeInteger(count) || count<32000 || count>2000000)return null;
  const n=rows.length,ids=new Float32Array(count);
  // Store only the nonzero (vertex, target) pairs for sparse rigs.
  // A vertex's entries stay in original target order, for identical rounding.
  const sizes=compact?new Uint8Array(count):null;
  let active=0,total=0;
  for(const {indices,values} of rows) {
    if(values.length!==indices.length*3)return null;
    let prev=-1;
    for(let j=0;j<indices.length;j++){
      const i=indices[j];
      if(i<=prev || i>=count)return null;
      prev=i;
      if(!values[3*j] && !values[3*j+1] && !values[3*j+2])continue;
      if(compact){sizes[i]++;if(++total>4194304)return null;}
      if(!ids[i]){
        if(++active>count*(compact?.5:.33) || (!compact && active*n>4194304))return null;
        ids[i]=active;
      }
    }
  }
  if(!active)return null;
  if(compact){
    let offset=1;
    for(let i=0;i<count;i++)if(sizes[i]){ids[i]=offset;offset+=sizes[i];}
  }
  const width=1024,height=Math.ceil((compact?total:active*n)/width);
  const cursor=compact?new Uint8Array(count):null;
  const pixels=new Float32Array(width*height*4);
  for(let k=0;k<n;k++){
    const {indices,values}=rows[k];
    for(let j=0;j<indices.length;j++){
      const row=ids[indices[j]];
      if(!row)continue;
      if(compact && !values[3*j] && !values[3*j+1] && !values[3*j+2])continue;
      const target=(compact?row-1+cursor[indices[j]]++:(row-1)*n+k)*4;
      if(compact)pixels[target+3]=sizes[indices[j]]*64+k;
      pixels[target]=values[3*j];pixels[target+1]=values[3*j+1];pixels[target+2]=values[3*j+2];
    }
  }
  return {ids,pixels,width,height,active,compact};
}

async function readPositions(parser) {
  const j=parser.json;
  // A shared mesh, nonzero initial pose, extension, strided view or dense
  // target always goes through the stock loader, including normal morphs.
  if(j.meshes?.length!==1 || j.meshes[0].primitives?.length!==1 ||
     j.buffers?.length!==1 || j.buffers[0].uri!=null || j.extensionsUsed?.length)return;
  const nodes=j.nodes?.filter(o=>o.mesh!=null);
  const mesh=j.meshes[0],p=mesh.primitives[0],targets=p.targets;
  if(nodes?.length!==1 || nodes[0].skin==null || p.mode!=null && p.mode!==4 ||
     p.attributes?.JOINTS_0==null || p.attributes?.WEIGHTS_0==null ||
     nodes[0].weights?.some(Boolean) || mesh.weights?.some(Boolean) ||
     !targets || targets.length<4 || targets.length>48)return;
  const count=j.accessors?.[p.attributes.POSITION]?.count;
  if(!Number.isSafeInteger(count) || count<32000 || count>2000000)return;
  const fields=[];
  for(const target of targets){
    const a=j.accessors[target.POSITION],s=a?.sparse;
    if(Object.keys(target).length!==1 || !s || a.type!=='VEC3' || a.count!==count ||
       a.bufferView!=null || a.normalized || a.componentType!==5126 ||
       !Number.isSafeInteger(s.count) || s.count<1 || s.count>count)return;
    const type=({5121:Uint8Array,5123:Uint16Array,5125:Uint32Array})[s.indices?.componentType];
    if(!type)return;
    for(const [ref,ctor,len] of [[s.indices,type,s.count],[s.values,Float32Array,s.count*3]]){
      const view=j.bufferViews?.[ref?.bufferView],offset=ref?.byteOffset??0;
      if(!view || view.byteStride || view.buffer!==0 || !Number.isSafeInteger(offset) ||
         offset<0 || offset%ctor.BYTES_PER_ELEMENT || offset+len*ctor.BYTES_PER_ELEMENT>view.byteLength)return;
      fields.push({ref,ctor,offset,len});
    }
  }
  const arrays=await Promise.all(fields.map(async({ref,ctor,offset,len})=>
    new ctor(await parser.getDependency('bufferView',ref.bufferView),offset,len)));
  const atlas=sparsePositions(targets.map((_,i)=>({indices:arrays[i*2],values:arrays[i*2+1]})),count,true);
  if(!atlas)return;
  // Preserve all target slots, names and tracks while the loader builds
  // the skeleton. One shared all-zero accessor suffices for its bind pose.
  // Only the parser's private JSON changes, never the source GLB.
  const placeholder=j.accessors.push({type:'VEC3',componentType:5126,count,min:[0,0,0],max:[0,0,0]})-1;
  p.targets=targets.map(()=>({POSITION:placeholder}));
  return atlas;
}

// The caller installs the atlas before the incoming mesh enters the scene.
// Reparse the untouched file if a loader returns an incompatible material,
// multiple instances, or a layout which cannot use our position shader.
export async function parseAvatar(Loader,buffer) {
  const loader=new Loader();
  let atlas;
  loader.register(parser=>({
    name:'HakoniwaRuntimePositions',
    async beforeRoot(){atlas=await readPositions(parser);}
  }));
  const data=await loader.parseAsync(buffer,'');
  if(!atlas)return {data};
  const meshes=[];
  data.scene.traverse(o=>{if(o.isMesh)meshes.push(o);});
  const [m]=meshes,g=m?.geometry;
  if(meshes.length!==1 || !m.isSkinnedMesh || m.customDepthMaterial ||
     !m.material?.isMeshStandardMaterial || !g?.morphTargetsRelative ||
     Object.keys(g.morphAttributes).length!==1 || g.attributes.position.count!==atlas.ids.length ||
     !g.morphAttributes.position?.length || g.morphAttributes.position.length!==m.morphTargetInfluences?.length ||
     m.morphTargetInfluences.some(Boolean))return {data:await new Loader().parseAsync(buffer,'')};
  return {data,atlas};
}
