import * as THREE from 'three';

export function hands(hour){
  if(!Number.isFinite(hour))hour=12;
  return [-Math.PI*hour/6,-Math.PI*2*(hour-Math.floor(hour))];
}
export function makeClockFaces(surface,city,initial){
  if(!surface.clockFaces?.length)return null;
  const material=new THREE.MeshStandardMaterial({color:'#272828'});
  const clocks=[];
  for(const {origin,facing} of surface.clockFaces){
    const holder=new THREE.Group();
    holder.position.fromArray(origin);
    holder.rotation.y=Math.PI-facing*Math.PI/180;
    holder.name='Station clock';
    for(const length of [.58,.8]){
      const geometry=new THREE.BoxGeometry(length>.6?.061:.087,length,.038);
      geometry.translate(0,length*.38,length>.6?.071:.019);
      holder.add(new THREE.Mesh(geometry,material));
    }
    clocks.push(holder);city.add(holder);
  }
  const update=hour=>{
    const angles=hands(hour);
    for(const c of clocks)for(let i=0;i<2;i++)c.children[i].rotation.z=angles[i];
  };
  update(initial);
  return update;
}
