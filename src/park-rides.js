// Mapped outdoor rides. Structural colours, profiles and motion are illustrative.
// Keep static pieces together and articulate only the moving assemblies.
import * as THREE from 'three';
import { mergeColored } from './mesh.js';
import { rideSite } from './ride-site.js';

const TAU=Math.PI*2;
const steel='#aebac0',cream='#f2e6cc',ink='#354451',red='#bd4232',brass='#d5a450',teal='#197978';
const colors=['#a1372f','#c88027','#238f87','#496f94','#c45175','#81a24d'];
const up=new THREE.Vector3(0,1,0);
const clamp=v=>Math.min(1,Math.max(0,v));
const ease=v=>v*v*(3-2*v);
const polar=(r,a,y)=>[r*Math.cos(a),y,r*Math.sin(a)];
const upright=(r,a,z)=>[r*Math.cos(a),r*Math.sin(a),z];

function parts() {
  const pieces=[],boxGeo=new THREE.BoxGeometry(1,1,1),rod=new THREE.CylinderGeometry(1,1,1,7,1,true);
  function put(geometry,color,x,y,z,quaternion=new THREE.Quaternion(),sx=1,sy=1,sz=1,smooth=true){
    const matrix=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),quaternion,new THREE.Vector3(sx,sy,sz));
    pieces.push({geometry,color,matrix,smooth});
  }
  function beam(a,b,r,color=steel) {
    const d=new THREE.Vector3(...b).sub(new THREE.Vector3(...a)),length=d.length();
    if(length<.001)return;
    const q=new THREE.Quaternion().setFromUnitVectors(up,d.normalize());
    put(rod,color,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,q,r,length,r);
  }
  function cylinder(x,y,z,bottom,top,h,color,n=24) {
    put(new THREE.CylinderGeometry(top,bottom,h,n),color,x,y,z);
  }
  function box(x,y,z,w,h,d,color,yaw=0,tilt=0){
    const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,yaw,tilt,'YXZ'));
    put(boxGeo,color,x,y,z,q,w,h,d);
  }
  function mesh(parent,name,material){
    if(!pieces.length)return null;
    const m=new THREE.Mesh(mergeColored(pieces),material);
    m.name=name;m.castShadow=m.receiveShadow=true;parent.add(m);
    return m;
  }
  return {beam,cylinder,box,put,mesh};
}

function carousel(base,move,r,h,suspended) {
  const top=h*.74, rim=r*(suspended?.74:.96),count=16;
  base.cylinder(0,top*.5,0,r*.12,r*.095,top,teal);
  base.cylinder(0,.56,0,r*.23,r*.18,.8,red);
  for(let i=0;i<count;i++){
    const a=i*TAU/count, c=Math.cos(a),s=Math.sin(a),width=2*rim*Math.sin(Math.PI/count);
    // Alternating, genuinely sloped canopy panels with a double fascia.
    const roof=new THREE.CylinderGeometry(r*.045,rim,h*.23,3,1,true,Math.PI/2-a-TAU/count,TAU/count);
    move.put(roof,i%2?cream:red,0,top+h*.115,0,undefined,1,1,1,false);
    move.box(c*rim,top-.14,s*rim,width+.035,.38,.12,i%2?teal:red,Math.PI/2-a);
    move.box(c*rim,top-.335,s*rim,width+.06,.065,.16,brass,Math.PI/2-a);
    move.beam([0,top,0],polar(rim,a,top-.06),.047,cream);
    const d=r*(suspended?.83:.71);
    const seat=polar(d,a,suspended?1.22:1.07+i%2*.19);
    const [x,y,z]=seat;
    move.box(x,y,z,.74,.16,.49,colors[i%6],-a);
    move.box(x-.18*s,y+.26,z+.18*c,.71,.48,.11,colors[i%6],-a);
    if(suspended){
      for(const side of [-1,1])move.beam(polar(rim*.93,a+side*.03,top),polar(d+side*.3,a,y+.12),.018,steel);
    }else{
      move.beam(polar(d,a,.24),polar(d,a,top-.04),.031,brass);
      move.beam(polar(rim*.97,a,.27),polar(rim*.97,a,top),.055,cream);
      // A shallow saddle, curved neck and head form a small wooden horse.
      move.box(x,y+.07,z,.34,.38,1.04,i%2?cream:brass,-a);
      move.beam([x-.39*s,y,z+.39*c],[x-.53*s,y+.61,z+.53*c],.138,cream);
      move.box(x-.59*s,y+.56,z+.59*c,.26,.24,.43,cream,-a);
      for(const side of [-1,1])move.beam([x-side*.33*s,y,z+side*.33*c],[x-side*.54*s,y-.34,z+side*.54*c],.066,cream);
    }
  }
  move.cylinder(0,.29,0,r*.94,r*.94,.12,'#a85d3f',48);
  move.cylinder(0,h*.97,0,.24,.04,h*.09,brass,12);
  return (t,m)=>{m.rotation.y=t*(suspended?.43:.2);};
}

function dropTower(base,move,r,h) {
  const w=r*.32, levels=Math.ceil(h/2.1);
  for(let i=0;i<4;i++){
    const a=TAU*i/4+Math.PI*.25,b=a+Math.PI*.5;
    base.beam(polar(w,a,0),polar(w,a,h),.138,cream);
    for(let j=0;j<levels;j++){
      const y0=j*h/levels,y1=(j+1)*h/levels;
      base.beam(polar(w,a,y0),polar(w,b,y0),.059,steel);
      base.beam(polar(w,j%2?a:b,y0),polar(w,j%2?b:a,y1),.069,j%3?red:cream);
    }
    base.beam(polar(w*.85,a-Math.PI*.25,.5),polar(w*.85,a-Math.PI*.25,h-.3),.092,ink);
  }
  base.box(0,h-.48,0,2*w+.52,.85,2*w+.52,red);
  base.cylinder(0,h,0,.56,.15,.32,cream);
  move.cylinder(0,0,0,r*.72,r*.72,.61,red);
  for(let i=0;i<12;i++){
    const a=i*TAU/12,[x,,z]=polar(r*.66,a,0);
    move.box(x,.48,z,.33,1,.62,colors[1],-a);
    move.box(x*1.1,.02,z*1.1,.63,.18,.59,ink,-a);
  }
  // Smooth lift, brief hold, gravitational fall and braking near the ground.
  const bottom=1.2,travel=h-2.7-bottom;
  return (t,m)=>{
    const p=(t%26)/26;
    const fall=clamp((p-.63)/.16);
    const s=fall<.68 ? fall*fall/.68 : 1-(1-fall)**2/.32;
    m.position.y=bottom+Math.max(0,travel)*(ease(clamp((p-.06)/.51))-s);
  };
}

function pirateShip(base,move,r,h) {
  const top=h*.93,depth=r*.28;
  for(const z of [-depth,depth]){
    for(const s of [-1,1])base.beam([s*r*.68,0,z],[0,top,z],.19,teal);
    for(const s of [-1,1])move.beam([0,0,z*.59],[s*r*.38,-top+1.6,z*.58],.087,brass);
  }
  base.beam([0,top,-depth-.3],[0,top,depth+.3],.26,red);
  for(let i=-5;i<=5;i++){
    const f=i/5,x=f*r*.51,y=-top+1.13+f*f*1.48,tilt=Math.atan(f*.8);
    move.box(x,y,0,r*.145,.82,depth*1.48,'#803e23',0,tilt);
    move.box(x,y+.41,0,r*.14,.115,depth*1.54,cream,0,tilt);
    move.box(x,y+.66,0,.13,.55,depth*1.3,red,0,tilt);
  }
  return (t,m)=>{m.position.y=top;m.rotation.z=.62*Math.sin(t*1.04);};
}

function wheel(parent,base,move,r,h,material) {
  const radius=h*.421,hub=h*.54,count=24;
  for(const k of [-1,1]) {
    for(const side of [-1,1]) base.beam([k*r*.88,-1.1,side*r*.48],[0,hub,side*1.73],.36,cream);
    base.beam([-r*.61,hub*.3,k*r*.43],[r*.61,hub*.3,k*r*.43],.14,steel);
  }
  base.beam([0,hub,-2.4],[0,hub,2.4],.71,red);
  const seats=parts();
  seats.box(0,-1.24,0,1.61,1.35,1.15,'#355065');
  seats.box(0,-1.96,0,1.75,.54,1.23,'#ffffff');
  seats.box(0,-.53,0,1.74,.19,1.28,'#ffffff');
  seats.beam([0,0,0],[0,-.52,0],.07,ink);
  // Instanced cabins remain upright on their axles as the wheel turns.
  const cabin=seats.mesh(parent,'Cabin geometry',material);parent.remove(cabin);
  const cabins=new THREE.InstancedMesh(cabin.geometry,material,count);
  cabins.name='Wheel cabins';cabins.castShadow=true;cabins.receiveShadow=true;cabins.frustumCulled=false;
  cabins.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parent.add(cabins);
  for(let i=0;i<count;i++){
    const a=i*TAU/count,b=(i+1)*TAU/count;
    for(const z of [-.91,.91]){
      move.beam(upright(radius,a,z),upright(radius,b,z),.115,cream);
      move.beam(upright(radius*.939,a,z),upright(radius*.939,b,z),.093,cream);
      move.beam(upright(radius*.939,a,z),upright(radius,b,z),.061,red);
      move.beam([0,0,z],upright(radius*.94,a,z),.067,steel);
      move.beam([0,0,-z],upright(radius*.94,a,z),.023,cream);
    }
    move.beam(upright(radius,a,-1.1),upright(radius,a,1.1),.094,red);
    cabins.setColorAt(i,new THREE.Color(colors[i%colors.length]));
  }
  const matrix=new THREE.Matrix4();
  return (t,m)=>{
    const a=t*TAU/285;
    m.position.y=hub;m.rotation.z=a;
    for(let i=0;i<count;i++){
      const angle=a+i*TAU/count;
      cabins.setMatrixAt(i,matrix.makeTranslation(radius*Math.cos(angle),hub+radius*Math.sin(angle),0));
    }
    cabins.instanceMatrix.needsUpdate=true;
  };
}

export function parkRides(scene,surface,night=false){
  const report=[],moving=[],group=new THREE.Group();
  group.name='Park attractions';
  if(!scene.osm?.rides?.length)return {report};
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.12});
  const bulbs=new THREE.MeshStandardMaterial({color:0xffdf9c,emissive:0xff9c36,emissiveIntensity:night?2.6:.075,roughness:.44});
  const occupied=[];
  for(const r of scene.osm.rides){
    const site=rideSite(r,scene,surface);
    if(!site)continue;
    const {kind,x,z,radius:R,y,h,low,shell,heading,heightKnown}=site;
    const frame=new THREE.Group();
    frame.position.set(x,y+.04,z);frame.rotation.y=heading;frame.name='Mapped ride • '+kind;
    const base=parts(),move=parts(),lights=parts();
    const meta={kind,x,z,height:h,heightSource:heightKnown?'osm':'estimated',geometry:'procedural',osmType:r.source,osmId:r.id};
    frame.userData=meta;
    (surface.ridePads||=[]).push({x,z,radius:R,height:h});
    if(shell)(surface.rideShells||=new Set()).add(shell);
    if(kind!=='ferris_wheel'){
      const depth=y-low+.39;
      base.cylinder(0,.21-depth*.5,0,R,R,depth,'#afa59a',40);
      base.cylinder(0,.16,0,R*1.01,R*1.01,.09,cream,40);
      surface.solids.as('ride').circle(x,z,R,h);
      occupied.push([x,z,R+.35]);
    }else{
      for(const k of [-1,1])for(const s of [-1,1]){
        const u=k*R*.88,v=s*R*.48,px=x+u*Math.cos(heading)+v*Math.sin(heading),pz=z-u*Math.sin(heading)+v*Math.cos(heading);
        base.box(u,(low-y)*.5,v,1.65,y-low+1.1,1.65,'#8c8b84');
        surface.solids.as('ride').circle(px,pz,1.1,3);
        occupied.push([px,pz,1.2]);
      }
    }
    const tick=kind==='ferris_wheel'?wheel(frame,base,move,R,h,material):
      kind==='drop_tower'?dropTower(base,move,R,h):kind==='pirate_ship'?pirateShip(base,move,R,h):
      carousel(base,move,R,h,kind==='swing_carousel');
    const fixed=base.mesh(frame,'Supports • '+kind,material);
    const rotor=move.mesh(frame,'Moving assembly • '+kind,material);
    if(kind==='carousel'||kind==='swing_carousel'){
      for(let i=0;i<64;i++){
        const [tx,ty,tz]=polar(R*(kind==='carousel'?.967:.744),i*TAU/64,h*.74-.29);
        lights.box(tx,ty,tz,.09,.1,.09,cream);
      }
    }
    if(kind==='ferris_wheel'){
      for(let i=0;i<48;i++)for(const z0 of [-.98,.98]){
        const [tx,ty,tz]=upright(h*.421,i*TAU/48,z0);
        lights.box(tx,ty,tz,.21,.21,.16,cream);
      }
    }
    if(kind==='drop_tower')for(const side of [-1,1])lights.box(0,h-.45,side*(R*.32+.28),R*.6,.12,.035,cream);
    const trim=lights.mesh(kind==='drop_tower'?fixed:rotor,'Ride lighting',bulbs);
    if(trim)trim.castShadow=false;
    const phase=(Number(r.id)||0)%19;
    const set=t=>tick(t+phase,rotor);
    set(0);moving.push(set);
    group.add(frame);report.push(meta);
  }
  if(!report.length){material.dispose();bulbs.dispose();return {report};}
  if(report.every(p=>p.kind==='pirate_ship'))bulbs.dispose();
  surface.rideAt=(x,z)=>occupied.some(([cx,cz,r])=>(cx-x)**2+(cz-z)**2<r*r);
  let elapsed=0;
  const update=dt=>{elapsed+=dt;for(const set of moving)set(elapsed);};
  const clock=t=>{if(Number.isFinite(t))elapsed=t;update(0);};
  return {group,report,update,clock};
}
