import * as THREE from 'three';

// Tessellate on XZ and retain each vertex elevation. The skirt under the
// outer edges joins the roof to the generated facade, even on stepped roofs.
export function drawRoofPlanes(batch,faces,base,wallTop,key,wall) {
  const boundary=new Map();
  for(const face of faces) {
    const points=face.map(([x,y,z])=>[x,base+y,z]);
    const ids=THREE.ShapeUtils.triangulateShape(points.map(([x,,z])=>new THREE.Vector2(x,z)),[]);
    const uv=([x,,z])=>[x/3,z/3];
    for(const [i,j,k] of ids){
      const a=points[i],b=points[k],c=points[j];
      batch.tri(key,a,b,c,uv(a),uv(b),uv(c));
    }
    for(let j=0;j<points.length;j++){
      const a=points[j], b=points[(j+1)%points.length];
      const edge=[a.join(','),b.join(',')].sort().join('/');
      if(boundary.has(edge)) boundary.delete(edge);
      else boundary.set(edge,[a,b]);
    }
  }
  for(const [a,b] of boundary.values()){
    const len=Math.hypot(b[0]-a[0],b[2]-a[2]);
    if(len<.03) continue;
    const drop=(p,y)=>[p[0],y,p[2]];
    const e=drop(a,a[1]-.085), f=drop(b,b[1]-.085);
    batch.quad('c|#504c48',a,b,f,e);
    if(Math.max(e[1],f[1])>wallTop) batch.quad(wall,e,f,drop(b,wallTop-.015),drop(a,wallTop-.015),[0,0,len/3,1]);
  }
}
