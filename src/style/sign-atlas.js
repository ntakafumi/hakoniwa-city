// Bake opaque sign faces and cut-out curtains without rescaling their artwork.
// Separate pages keep the original material, alpha test, shadow and night settings.
import * as THREE from 'three';

const pad=8, limit=2048;
export function pageLayout(list) {
  const pages=[];
  for(const item of [...list].sort((a,b)=>b.h-a.h || b.w-a.w)){
    const w=item.w+pad*2,h=item.h+pad*2;
    if(w>limit || h>limit || !(item.w>0 && item.h>0))throw RangeError('atlas entry');
    let page=pages.at(-1);
    if (!page) {page={w:0,h:0,rows:[],items:[]};pages.push(page);}
    let row=page.rows.find(r=>r.h>=h && r.x+w<=limit);
    if(!row){
      if(page.h+h>limit){page={w:0,h:0,rows:[],items:[]};pages.push(page);}
      row={x:0,y:page.h,h};page.rows.push(row);page.h+=h;
    }
    page.items.push({...item,x:row.x+pad,y:row.y+pad});
    row.x+=w;page.w=Math.max(page.w,row.x);
  }
  return pages;
}

function paint(ctx,{mesh,x,y,w,h}){
  const image=mesh.material.map.image;
  ctx.drawImage(image,x,y);
  // Extrude edge pixels into the mip-map gutters, including all four corners.
  for(const [u,a] of [[0,x-pad],[w-1,x+w]]){
    ctx.drawImage(image,u,0,1,h,a,y,pad,h);
    for(const [v,b] of [[0,y-pad],[h-1,y+h]])ctx.drawImage(image,u,v,1,1,a,b,pad,pad);
  }
  for(const [v,b] of [[0,y-pad],[h-1,y+h]])ctx.drawImage(image,0,v,w,1,x,b,w,pad);
}

function joinPage(page,kind) {
  const canvas=document.createElement('canvas');
  canvas.width=page.w;canvas.height=page.h;
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  const first=page.items[0].mesh;
  const count=page.items.reduce((n,q)=>n+q.mesh.geometry.attributes.position.count,0);
  const g=new THREE.BufferGeometry();
  for(const [name,n] of [['position',3],['normal',3],['uv',2]])
    g.setAttribute(name,new THREE.BufferAttribute(new Float32Array(count*n),n));
  let at=0;
  for(const entry of page.items){
    paint(ctx,entry);
    const {mesh,x,y,w,h}=entry,a=mesh.geometry.attributes;
    g.attributes.position.array.set(a.position.array,at*3);
    g.attributes.normal.array.set(a.normal.array,at*3);
    for(let i=0;i<a.uv.count;i++){
      g.attributes.uv.setXY(at+i,(x+a.uv.getX(i)*w)/page.w,(y+a.uv.getY(i)*h)/page.h);
    }
    at+=a.position.count;
  }
  const map=new THREE.CanvasTexture(canvas),source=first.material.map;
  map.flipY=false;map.anisotropy=source.anisotropy;map.colorSpace=source.colorSpace;
  const m=first.material.clone();m.map=map;m.name=kind+'|atlas';
  const merged=new THREE.Mesh(g,m);
  merged.name=m.name;merged.castShadow=first.castShadow;merged.receiveShadow=first.receiveShadow;
  for(const {mesh} of page.items){mesh.geometry.dispose();mesh.material.map.dispose();mesh.material.dispose();}
  return merged;
}

export function batchSigns(meshes) {
  if(typeof document==='undefined')return meshes;
  const result=[],types=new Map();
  for(const mesh of meshes){
    const mat=mesh.material,kind=mat.name.split('|')[0],map=mat.map,image=map?.image;
    if(!['s','no','sb'].includes(kind) || !map?.isCanvasTexture || map.flipY || mat.vertexColors ||
      map.wrapS!==THREE.ClampToEdgeWrapping || map.wrapT!==THREE.ClampToEdgeWrapping ||
      mesh.geometry.index || image.width>limit-2*pad || image.height>limit-2*pad ||
      !mesh.geometry.attributes.uv.array.every(u=>u>=0 && u<=1)){
      result.push(mesh);continue;
    }
    if(!types.has(kind))types.set(kind,[]);
    types.get(kind).push({mesh,w:image.width,h:image.height});
  }
  for(const [kind,items] of types)for(const page of pageLayout(items)){
    const merged=page.items.length>=3 && joinPage(page,kind);
    if(merged)result.push(merged);
    else for(const {mesh} of page.items)result.push(mesh);
  }
  return result;
}
