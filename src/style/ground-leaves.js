import * as THREE from 'three';

// Folded along the vein, with a bent tip. A small patch of litter is one
// instance. The positions are chosen on the same grid as the grass.
export function groundLeaves(capacity=760){
  const a=new THREE.BufferGeometry(), pos=[],col=[];
  const face=(p,q,r,g)=>{pos.push(...p,...q,...r);for(const x of g)col.push(x,x,x);};
  for(const [dx,dz,angle,s] of [[0,0,.33,1],[.064,.083,2,.84],[-.052,.036,-.73,.68]]){
    const p=(x,y,z)=>[dx+(x*Math.cos(angle)+z*Math.sin(angle))*s,y*s,dz+(z*Math.cos(angle)-x*Math.sin(angle))*s];
    const tip=p(.004,.018,-.065),stem=p(0,.003,.05),vein=p(0,.008,-.012);
    for(const k of [-1,1]){
      const lip=p(.028*k,.003,-.002);
      face(stem,vein,lip,[.42,.91,.67]);
      face(vein,tip,lip,[.91,1,.67]);
    }
  }
  a.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  a.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  a.computeVertexNormals();
  const m=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true});
  const leaves=new THREE.InstancedMesh(a,m,capacity);
  leaves.receiveShadow=true;leaves.count=0;leaves.frustumCulled=false;
  leaves.name='Fallen leaves';
  return leaves;
}
