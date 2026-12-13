// Screen-sized shadows do not need a million triangles. Keep representatives
// from the actual skin, so the original bone palette and morphs still apply.
// Components with different dominant joints stay separate even at contact.
export function shadowIndices(pos, index, joints, weights, bins=128) {
  const n=pos.length/3;
  if(!n||!Number.isInteger(n)||joints.length!==4*n||weights.length!==4*n||index.length%3)return null;
  let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity;
  for(let i=0;i<pos.length;i+=3){
    x=Math.min(x,pos[i]);y=Math.min(y,pos[i+1]);z=Math.min(z,pos[i+2]);
    X=Math.max(X,pos[i]);Y=Math.max(Y,pos[i+1]);Z=Math.max(Z,pos[i+2]);
  }
  const extent=Math.max(X-x,Y-y,Z-z);
  if(!Number.isFinite(extent)||extent<=0)return null;
  const scale=(bins-.001)/extent, representatives=new Map(), id=new Uint32Array(n);
  for(let i=0;i<n;i++){
    let j=i*4;
    for(let k=j+1;k<i*4+4;k++)if(weights[k]>weights[j])j=k;
    const key=(((joints[j]*bins+Math.floor((pos[i*3]-x)*scale))*bins+
      Math.floor((pos[i*3+1]-y)*scale))*bins+Math.floor((pos[i*3+2]-z)*scale));
    let v=representatives.get(key);
    if(v===undefined){v=i;representatives.set(key,v);}
    id[i]=v;
  }
  const reduced=new index.constructor(index.length);
  let count=0;
  for(let i=0;i<index.length;i+=3){
    const a=id[index[i]],b=id[index[i+1]],c=id[index[i+2]];
    if(a===undefined||b===undefined||c===undefined)return null;
    if(a===b||b===c||c===a)continue;
    reduced[count++]=a;reduced[count++]=b;reduced[count++]=c;
  }
  return count && count<index.length*.64 ? reduced.slice(0,count) : null;
}

export function installAvatarDepth(root,T){
  const used=new Set(),shared=new Set();
  root.traverse(o=>{
    if(!o.isMesh)return;
    if(used.has(o.geometry))shared.add(o.geometry);
    used.add(o.geometry);
  });
  root.traverse(o=>{
    if(!o.isSkinnedMesh||shared.has(o.geometry)||!o.material?.isMeshStandardMaterial||
       o.material.transparent||o.material.alphaTest||o.material.displacementMap||
       o.onBeforeShadow!==T.Object3D.prototype.onBeforeShadow ||
       o.onAfterShadow!==T.Object3D.prototype.onAfterShadow)return;
    const g=o.geometry, index=g.index, {position:p,skinIndex:j,skinWeight:w}=g.attributes;
    if(!index||index.count<720000||g.drawRange.start||g.drawRange.count!==Infinity||
       g.groups.length||!p||!j||!w||p.itemSize!==3||j.itemSize!==4||w.itemSize!==4||
       p.normalized||p.isInterleavedBufferAttribute||j.isInterleavedBufferAttribute||
       w.isInterleavedBufferAttribute||p.count>2000000)return;
    const depth=shadowIndices(p.array,index.array,j.array,w.array);
    if(!depth)return;
    // One index buffer owned and disposed by the original geometry. Only
    // the range used by the depth pass changes. No second skinned mesh.
    const data=new index.array.constructor(index.count+depth.length);
    data.set(index.array);data.set(depth,index.count);
    g.setIndex(new T.BufferAttribute(data,1));
    g.setDrawRange(0,index.count);
    o.onBeforeShadow=()=>g.setDrawRange(index.count,depth.length);
    o.onAfterShadow=()=>g.setDrawRange(0,index.count);
  });
}
