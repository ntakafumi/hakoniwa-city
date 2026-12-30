import assert from 'node:assert/strict';
import {windowSchedule,windowUse,bayOffsets,occupiedRooms} from '../src/style/occupied-rooms.js';
import * as THREE from 'three';
const data=new Float32Array(3);
for(let i=-1200;i<=2900;i++){
  const t=i/60;
  const a=windowSchedule(t),b=windowSchedule(t+1/60);
  assert.equal(windowSchedule(t,data),data);
  for(let j=0;j<3;j++){
    assert.ok(data[j]>0 && data[j]<1 && Math.abs(a[j]-b[j])<.006);
    assert.ok(Math.abs(windowSchedule(t+24)[j]-a[j])<1e-9);
  }
}
assert.ok(windowSchedule(20)[0]>windowSchedule(20)[1]);
assert.ok(windowSchedule(12)[0]<windowSchedule(12)[1]);
assert.ok(windowSchedule(2)[2]<windowSchedule(19)[2]);
assert.deepEqual(windowSchedule(undefined),windowSchedule(20));
const offsets=new Set();
for(let i=0;i<400;i++){
  const v=bayOffsets(i,73491);
  assert.ok(v.every(x=>x%4===0 && x<256 && x>=0));
  offsets.add(v.join(','));
}
assert.ok(offsets.size>350);
const clock={value:windowSchedule(20)};
for(const [key,kind] of [
 ['mg|#123',2],['f|office|#abc|upper',1],['f|shop|#123|door',4],['f|house|#123|upper',0],
 ['f|temple|#123|upper',3],['f|apartment|#abc|blank',-1],['w|#fff',-1]
]){
  assert.equal(windowUse(key),kind);
  const m=new THREE.MeshStandardMaterial();
  m.name=key;
  assert.equal(occupiedRooms(m,clock),kind!==-1);
  if(kind<0)continue;
  assert.equal(occupiedRooms(m,clock),true);
  const s={uniforms:{},fragmentShader:THREE.ShaderLib.standard.fragmentShader};
  m.onBeforeCompile(s,{});
  assert.equal(s.uniforms.uRoomSchedule,clock);
  assert.equal(s.uniforms.uRoomUse.value,kind);
  assert.equal(s.fragmentShader.match(/uniform vec3 uRoomSchedule/g).length,1);
  assert.ok(!s.fragmentShader.includes('#include <emissivemap_fragment>'));
}
console.log('Local-time window occupancy, atlas alignment and material reuse passed');
