import assert from 'node:assert/strict';
import {disposeAvatar} from '../src/style/avatar-resources.js';
import {installSparseMorph} from '../src/style/sparse-morph.js';

// Track GPU releases without a WebGL context. The two primitives share
// their geometry, a skeleton and the same image in two material slots.
const counts = {};
const resource = name => ({dispose(){ counts[name] = (counts[name] || 0) + 1; }});
const texture = name => ({isTexture:true, ...resource(name)});
const map = texture('albedo'), sky = texture('world'), lamps = texture('shared');
const coat = {...resource('coat'), map, emissiveMap:map, envMap:sky, uniforms:{lamps:{value:lamps}}};
const metal = {...resource('metal'), roughnessMap:texture('roughness'), map};
const geometry = resource('geometry'), skeleton = resource('bones');
const parts = [
  {geometry, skeleton, material:[coat,metal]},
  {geometry, skeleton, material:metal, customDepthMaterial:resource('depth')},
  {geometry, material:coat, isInstancedMesh:true, ...resource('instances')},
  {}, {isBone:true}
];
disposeAvatar({traverse(visit){parts.forEach(visit);}});
assert.deepEqual(counts,{geometry:1,bones:1,coat:1,metal:1,depth:1,albedo:1,roughness:1,instances:1});

// The packed expression texture lives in the shader, outside map slots.
// Releasing the atlas and then the actor must not release anything twice.
const lib = {
  DataTexture:class {dispose(){resource('atlas').dispose();}},
  MeshDepthMaterial:class {customProgramCacheKey(){return 'test';} dispose(){resource('shadow').dispose();}},
  BufferAttribute:class {}
};
const part = {
  isMesh:true, isSkinnedMesh:true, morphTargetInfluences:[0,0,0,0],
  geometry:{...resource('face'),morphTargetsRelative:true,attributes:{position:{count:32000}},
    morphAttributes:{position:Array(4)},setAttribute(){}},
  material:{...resource('skin'),isMeshStandardMaterial:true,customProgramCacheKey(){return 'base';}}
};
const root={traverse(visit){visit(part);}};
const done=installSparseMorph(root,lib,{pixels:new Float32Array(4),ids:new Float32Array(32000),width:1,height:1});
done();
assert.equal(counts.atlas,1);
assert.equal(counts.skin,undefined);
disposeAvatar(root);
assert.deepEqual([counts.atlas,counts.skin,counts.face,counts.shadow],[1,1,1,1]);
console.log('Avatar replacement releases shared resources once and keeps town lighting');
