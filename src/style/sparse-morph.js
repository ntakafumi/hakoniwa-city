// Pack only vertices with a nonzero position delta. Keep every weight,
// including small corrective shapes. This is for runtime avatars only.
export function packDeltas(attributes,count){
  if(!attributes?.length || count<1)return null;
  const ids=new Float32Array(count);
  let active=0;
  for(const attr of attributes){
    if(attr.itemSize!==3 || attr.count!==count || attr.normalized ||
       attr.isInterleavedBufferAttribute || !(attr.array instanceof Float32Array))return null;
    const a=attr.array;
    for(let i=0;i<count;i++){
      const j=3*i;
      if(!ids[i] && (a[j]!==0 || a[j+1]!==0 || a[j+2]!==0)){
        if(++active>count*.33)return null;
        ids[i]=active;
      }
    }
  }
  if(!active || active*attributes.length>4194304)return null;
  const width=1024,height=Math.ceil(active*attributes.length/width);
  const pixels=new Float32Array(width*height*4);
  for(let i=0;i<count;i++)if(ids[i]){
    let at=(ids[i]-1)*attributes.length*4;
    for(const attr of attributes){
      const a=attr.array;
      pixels[at]=a[i*3];pixels[at+1]=a[i*3+1];pixels[at+2]=a[i*3+2];at+=4;
    }
  }
  return {ids,pixels,width,height,active};
}

export function installSparseMorph(root,T,atlas=null){
  const shared=new Set(),seen=new Set();
  root.traverse(o=>{
    if(!o.isMesh)return;
    for(const obj of [o.geometry,...[o.material].flat()]){
      if(seen.has(obj))shared.add(obj);
      seen.add(obj);
    }
  });
  const dispose=[];
  root.traverse(o=>{
    if(!o.isSkinnedMesh || !o.material?.isMeshStandardMaterial ||
       o.customDepthMaterial || shared.has(o.material) || shared.has(o.geometry))return;
    const g=o.geometry,attrs=g.morphAttributes,weights=o.morphTargetInfluences;
    const count=g.attributes.position.count, n=attrs.position?.length;
    if(!n || n<4 || n>48 || count<32000 || weights?.length!==n ||
       !g.morphTargetsRelative || Object.keys(attrs).length!==1)return;
    const packed=atlas || packDeltas(attrs.position,count);
    if(!packed)return;
    const {pixels,width,height,ids}=packed;
    const tex=new T.DataTexture(pixels,width,height,T.RGBAFormat,T.FloatType);
    tex.needsUpdate=true;
    const patch=mat=>{
      const prior=mat.onBeforeCompile, key=mat.customProgramCacheKey();
      mat.customProgramCacheKey=()=>key+'-packed-delta-'+n+'-'+!!packed.compact;
      mat.onBeforeCompile=(s,r)=>{
        prior.call(mat,s,r);
        s.uniforms.deltaAtlas={value:tex};
        s.uniforms.deltaWeights={value:weights};
        s.vertexShader=`attribute float deltaRow;
          uniform highp sampler2D deltaAtlas;
          uniform float deltaWeights[${n}];
        `+s.vertexShader.replace('#include <morphtarget_vertex>',`
          if(deltaRow>0.){
            ${packed.compact?`
            int row=int(deltaRow)-1;
            vec4 entry=texelFetch(deltaAtlas,ivec2(row%1024,row/1024),0);
            int size=int(entry.w)/64;
            transformed+=entry.xyz*deltaWeights[int(entry.w)%64];
            for(int j=1;j<size;j++){
              int p=row+j;
              entry=texelFetch(deltaAtlas,ivec2(p%1024,p/1024),0);
              transformed+=entry.xyz*deltaWeights[int(entry.w)%64];
            }`:`
            int row=(int(deltaRow)-1)*${n};
            for(int j=0;j<${n};j++){
              int p=row+j;
              transformed+=texelFetch(deltaAtlas,ivec2(p%1024,p/1024),0).xyz*deltaWeights[j];
            }`}
          }`);
      };
      mat.needsUpdate=true;
    };
    g.setAttribute('deltaRow',new T.BufferAttribute(ids,1));
    // AnimationMixer retains the existing influence array and names.
    g.morphAttributes={};
    const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
    o.customDepthMaterial=depth;
    patch(o.material);patch(depth);
    // This extra texture is bound only through shader uniforms. The
    // geometry and both materials are released with the avatar scene.
    dispose.push(()=>tex.dispose());
  });
  return ()=>{for(const release of dispose)release();};
}
