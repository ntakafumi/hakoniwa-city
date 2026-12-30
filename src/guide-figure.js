// The unbundled edition starts with a walking sign in three dimensions.
// Each shape has its own instance buffer. The rig is separate from imported
// models so no clip names, skeleton or material defaults are imposed on GLBs.
import * as THREE from 'three';
import {stepLength} from './style/avatar-motion.js';

const {sin,cos,PI,hypot}=Math;
const body=0xed682d,cream=0xffebd2,ink=0x2a303a,sole=0xffbd17,pin=0x555d66;
const unit=2*PI;
const ease=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt));
const joint=(parent,x,y,z)=>{
  const node=new THREE.Object3D();
  parent.add(node);node.position.set(x,y,z);
  return node;
};

// A lightly rounded, matte frame. The smaller radius at each end gives the
// cylindrical limbs a short bevel without a separate mesh per end cap.
function turned(profile,sides=12) {
  return new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x,y)),sides);
}
function daypack(){
  const g=new THREE.BoxGeometry(.216,.264,.09,6,8,4),p=g.getAttribute('position');
  const point=new THREE.Vector3(),mid=new THREE.Vector3();
  const limit=new THREE.Vector3(.071,.095,.008),lo=limit.clone().negate();
  for(let i=0;i<p.count;i++){
    point.fromBufferAttribute(p,i);
    mid.copy(point).clamp(lo,limit);
    point.sub(mid).setLength(.037).add(mid);
    p.setXYZ(i,point.x,point.y,point.z);
  }
  g.computeVertexNormals();
  return g;
}

export function guideFigure(){
  const group=new THREE.Group(),rig=new THREE.Group(),chest=joint(rig,0,0,0);
  group.name='Walking figure';
  const shapes={
    face:new THREE.SphereGeometry(1,26,19),round:new THREE.SphereGeometry(1,12,9),
    link:turned([[0,-.5],[.9,-.5],[1,-.477],[1,.477],[.9,.5],[0,.5]]),
    shell:turned([[0,-.044],[.049,-.036],[.098,-.012],[.119,.02],[.124,.063],
      [.124,.351],[.119,.416],[.104,.466],[.078,.503],[.054,.516],[0,.516]],22),
    shoe:turned([[0,-.041],[.85,-.041],[1,-.034],[1,.001],[.94,.029],[.81,.048],[.54,.062],[0,.066]],16),
    pack:daypack()
  };
  const lists={};
  function part(kind,parent,color,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
    const transform=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz));
    transform.scale(new THREE.Vector3(sx,sy,sz)).setPosition(x,y,z);
    (lists[kind]??=[]).push({parent,color,transform});
  }
  part('shell',chest,body,0,0,0,1,1,.91);
  part('link',chest,cream,0,.552,0,.049,.09,.049);
  part('link',chest,sole,0,.532,0,.067,.032,.067);
  const head=joint(chest,0,.744,.005);
  part('face',head,cream,0,0,0,.179,.181,.179);
  part('pack',chest,sole,0,.343,-.131);
  part('pack',chest,ink,0,.343,-.147,1.009,1.013,.27);
  part('pack',chest,sole,0,.343,-.156,.987,.996,.79);
  part('link',chest,ink,.108,.262,-.148,.005,.052,.006,-.11);
  const limbs=[];
  for(const s of [-1,1]){
    part('round',head,0x241e20,s*.06,.002,.169,.013,.026,.009,0,s*.34);
    part('link',chest,ink,s*.073,.465,-.076,.017,.106,.014,.81,0,s*.075);
    const shoulder=joint(chest,s*.111,.45,0);
    const elbow=joint(shoulder,0,-.232,0);
    const thigh=joint(rig,s*.078,0,0);
    const knee=joint(thigh,0,-.35,0);
    const foot=joint(knee,0,-.35,0);
    const contact=new THREE.Bone();
    contact.name=s<0?'RightFoot':'LeftFoot';group.add(contact);
    for(const [node,l,r] of [[shoulder,.232,.035],[elbow,.207,.032],[thigh,.35,.038],[knee,.35,.036]]){
      part('link',node,ink,0,-l*.5,0,r,l-.01,r);
      part('round',node,ink,0,0,0,r+.003,r+.003,r+.003);
      if(node===elbow||node===knee){
        part('link',node,pin,s*r*.89,0,0,.019,.009,.019,0,0,PI/2);
        part('link',node,ink,s*r*1.03,0,0,.007,.008,.007,0,0,PI/2);
      }
    }
    part('round',elbow,cream,0,-.282,0,.05,.09,.055);
    part('round',elbow,cream,-s*.039,-.269,.022,.019,.052,.025,.26,0,-s*.26);
    part('shoe',foot,ink,0,-.022,.047,.074,1,.126,-.016);
    part('link',foot,sole,0,-.074,.047,.075,.025,.127);
    limbs.push({s,shoulder,elbow,thigh,knee,foot,contact});
  }

  const material=new THREE.MeshStandardMaterial({roughness:.59,metalness:.035});
  const batches=[];
  for(const [kind,parts] of Object.entries(lists)){
    const mesh=new THREE.InstancedMesh(shapes[kind],material,parts.length);
    mesh.name='Walker '+kind;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.82,0),1.22);
    for(const [i,p] of parts.entries())mesh.setColorAt(i,new THREE.Color(p.color));
    group.add(mesh);batches.push({mesh,parts});
  }
  const local=new THREE.Matrix4();
  function pose(){
    rig.updateMatrixWorld(true);
    for(const {mesh,parts} of batches){
      for(let i=0;i<parts.length;i++){
        const part=parts[i];
        mesh.setMatrixAt(i,local.multiplyMatrices(part.parent.matrixWorld,part.transform));
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
    for(const leg of limbs)leg.contact.position.setFromMatrixPosition(leg.foot.matrixWorld);
  }

  let phase=0,amount=0,sprint=0,air=0,clock=0;
  function reset(){phase=amount=sprint=air=clock=0;update(0,0,false,true);}
  function update(dt,travel,fast,grounded){
    dt=Math.min(.06,Math.max(0,dt));
    const active=grounded && travel>.0001 && travel<=Math.max(.86,dt*12);
    const stride=stepLength(fast);
    if(active){
      if(amount<.001)phase=(fast?.66:.49)*PI/stride;
      phase=(phase+travel*PI/stride)%unit;
    }
    clock=(clock+dt)%60;
    amount=ease(amount,active?1:0,16,dt);
    sprint=ease(sprint,fast&&active?1:0,12,dt);
    air=ease(air,grounded?0:1,grounded?24:12,dt);
    const weight=amount*(1-air);
    const reach=.295+.059*sprint;
    const contactTime=reach/stride;
    let hip=.775+.093*sprint*weight-.044*air;
    for(const leg of limbs){
      const f=(phase/unit+(leg.s===1?.5:0))%1;
      const lift=Math.max(0,(f-contactTime)/(1-contactTime));
      const arc=sin(PI*lift);
      // Move back at ground speed during support. The recovery arc is
      // longer at a run and folds the trailing leg back under the hip.
      const z=lift>0?-reach*cos(PI*lift)-(.045+.099*sprint)*sin(unit*lift):reach-2*f*stride;
      const toe=arc*(.44+.43*sprint)*cos(PI*lift);
      leg.z=z*weight+leg.s*.211*air;
      leg.y=.0865+weight*arc*(.165+.225*sprint-.075*sin(unit*lift))+air*(leg.s>0?.222:.126);
      leg.toe=toe*weight+air*(leg.s>0?.025:.51);
      leg.swing=z/reach;
      hip=Math.min(hip,leg.y+Math.sqrt(Math.max(0,.694**2-leg.z**2)));
    }
    rig.position.y=hip;
    chest.position.y=.003*sin(clock*2.2)*(1-weight);
    chest.rotation.set(weight*(.055+sprint*.132)+air*.071,.119*weight*cos(phase),.041*weight*sin(phase));
    head.rotation.set(-chest.rotation.x*.8,-chest.rotation.y*.8,-chest.rotation.z*.72);
    for(const leg of limbs){
      const dy=hip-leg.y;
      const bend=Math.acos(Math.min(1,hypot(dy,leg.z)/.70));
      const flex=-Math.atan2(leg.z,dy)-bend;
      leg.thigh.rotation.set(flex,0,leg.s*(.038+.004*weight),'ZXY');
      leg.knee.rotation.x=2*bend;
      leg.foot.rotation.x=leg.toe-flex-2*bend;
      leg.foot.rotation.z=-leg.thigh.rotation.z;
      leg.shoulder.rotation.set(.067+weight*(.16+.31*sprint+(.54+.21*sprint)*leg.swing)+leg.s*.76*air,
        0,leg.s*(.258+.57*air),'ZXY');
      leg.elbow.rotation.set(-.135-(.43+.70*sprint)*weight-.51*air,0,-leg.s*.16);
    }
    pose();
  }
  reset();
  return {group,update,reset};
}
