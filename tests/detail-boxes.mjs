import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Batch, FineBatch, cityBlocks} from '../src/mesh.js';
import {wallVisibility} from '../src/style/wall-visibility.js';

// Expand the actual indices and transforms and compare all vertices, not
// only the bounds. Open and closed caps must also match the GLB export.
for (const top of [false,true]) for (const bottom of [false,true]) {
  const plain = new Batch(), fine = new FineBatch(new Batch());
  const expected = [], shades = [];
  plain.tri = (key,a,b,c) => expected.push(a,b,c);
  for (let i=0;i<67;i++) {
    const colour = ['#b43210','#263a95','#fafafa'][i%3];
    const args = ['c|'+colour, 103+i*.13, 6+i*.3, 10+i*.04, Math.cos(.31*i), Math.sin(.31*i),
      .13+i*.005, .051, .086, {top,bottom}];
    fine.box(...args); plain.box(...args);
    shades.push(new THREE.Color(colour).toArray().map(x=>Math.round(255*x)/255));
  }
  const meshes = fine.meshes();
  assert.equal(meshes.length,1);
  const [m] = meshes;
  assert(m.isInstancedMesh && !m.castShadow && m.receiveShadow);
  assert(!m.material.vertexColors && m.instanceColor);
  const g=m.geometry, mat=new THREE.Matrix4(), point=new THREE.Vector3(), shade=new THREE.Color();
  assert.equal(m.count*g.index.count,expected.length);
  for (let i=0,t=0;i<m.count;i++) {
    m.getMatrixAt(i,mat);
    assert(mat.determinant()>0);
    m.getColorAt(i,shade);
    shade.toArray().forEach((c,j)=>assert(Math.abs(c-shades[i][j])<1e-6));
    for (const v of g.index.array) {
      point.fromBufferAttribute(g.attributes.position,v).applyMatrix4(mat);
      assert(m.boundingBox.containsPoint(point));
      assert(m.boundingSphere.containsPoint(point));
      const target=expected[t++];
      assert(Math.hypot(point.x-target[0],point.y-target[1],point.z-target[2])<.00002);
    }
  }
  const group = new THREE.Group();
  group.add(m);
  const visibility=wallVisibility(group,THREE);
  const eye=new THREE.PerspectiveCamera(50,1,.1,600);
  eye.position.set(109,15,70);
  eye.lookAt(109,15,11); eye.updateMatrixWorld();
  visibility.hide(eye);
  assert(m.visible);
  visibility.restore();
  eye.lookAt(109,15,80); eye.updateMatrixWorld();
  visibility.hide(eye);
  assert(!m.visible);
  assert.equal(visibility.triangles,expected.length/3);
  visibility.restore();
  assert(m.visible);
}

// A rare cap still shares the ordinary cell with a prism and a hand-placed
// triangle. Large pieces and textured faces remain in the main batch.
const main=new Batch(), fine=new FineBatch(main);
fine.prism('c|#544826',7,1,1.5,2,.05,6);
fine.box('c|#cc7733',8,1,3,1,0,.22,.08,.09,{bottom:true});
fine.target('c|#000000',9,3).tri('fine',[8,1,2],[8.5,2,2],[9,1,3]);
fine.box('w|beam',8,1,3,1,0,.2,.11,.11);
fine.box('c|#ffffff',8,1,3,1,0,5,4,3);
const parts=fine.meshes();
assert.equal(parts.length,1);
assert.equal(parts[0].geometry.index.count,(6*3+12+1)*3);
assert.equal(main.parts.size,2);

// Quantized UVs are permitted only where every component is 0 or 1.
// Re-expansion through the three.js accessors must be lossless.
for (const uvScale of [null,.123]) {
  const batch=new Batch();
  for (let k=0;k<240;k++)
    batch.box(k%2?'c|#724244':'c|#bed3bd',k/2,3,k/3,.6,.8,.5,.83,.025,{uvScale});
  const [mesh]=batch.meshes(()=>new THREE.MeshStandardMaterial());
  const previous=mesh.geometry.clone();
  const [part]=cityBlocks(mesh);
  assert(part.geometry.index);
  assert.equal(part.geometry.attributes.uv.normalized,!uvScale);
  for (const key in previous.attributes) {
    const before=previous.attributes[key], now=part.geometry.attributes[key];
    assert.equal(part.geometry.index.count,before.count);
    for(let j=0;j<before.count;j++) {
      const i=part.geometry.index.getX(j);
      // A normal component may be either sign of zero. No tolerance for
      // any numerical difference or NaN in position, normal, UV or colour.
      assert(before.getX(j)===now.getX(i));
      assert(before.getY(j)===now.getY(i));
      if (before.itemSize===3) assert(before.getZ(j)===now.getZ(i));
    }
  }
}
console.log('Detail transforms, colours, culling, mixed caps and building UVs passed');
