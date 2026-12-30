import * as THREE from 'three';
import { instancedByArea } from './mesh.js';

// Dimensions are metres. The tray rests on the 40 cm stand. Keep its
// footprint unchanged and use the existing small-part pool.
export function marketTray(produce,fine,putAt,c,e,y0,tone,k){

  putAt('c|#a9855c',c,y0+.43,.32,.03,.24);
  const at=(x,z,h)=>[c[0]+e.dx*x+e.nx*z,y0+h,c[2]+e.dz*x+e.nz*z];
  const rail=(x,z,y,w,d,h,color)=>fine.box(color,...at(x,z,y),e.dx,e.dz,w/2,h/2,d/2,{bottom:true});
  // A shallow timber frame rests on two runners. Leave a handhold
  // in the top slat. The dark backing sits behind the boards.
  for(const side of [-1,1]){
    rail(side*.252,0,.025,.076,.44,.05,'c|#69452e');
    rail(side*.274,0,.225,.052,.438,.35,'c|#896044');
  }
  putAt('c|#543725',c,y0+.222,.25,.174,.193);
  const slats=['c|#996d46','c|#b88959','c|#a57449'];
  for(let row=0;row<3;row++)
    rail(0,.207,.094+row*.09,.596,.024,.082,slats[(k+row)%3]);
  for(const side of [-1,1])rail(side*.19,.207,.36,.216,.024,.08,'c|#aa7a50');
  rail(0,.207,.389,.168,.024,.022,'c|#bd9163');
  rail(0,-.20,.72,.18,.008,.12,'c|#fff2d0');
  // Produce pictogram instead of a made-up price.
  const ink=colour=>fine.target(colour,c[0],c[2]);
  const dot=(x,y)=>at(x,-.194,.72+y);
  const mark=ink(tone);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,b=(i+1)*Math.PI/6;
    mark.tri('fine',dot(0,-.008),dot(.036*Math.cos(a),.031*Math.sin(a)-.008),
      dot(.036*Math.cos(b),.031*Math.sin(b)-.008));
  }
  ink('c|#476133').tri('fine',dot(0,.021),dot(.035,.045),dot(.012,.042));
  rail(0,-.194,.664,.179,.004,.008,tone);
  for(const side of [-1,1]){
    rail(side*.31,0,.50,.02,.44,.08,'c|#805737');
    rail(0,side*.23,.50,.64,.02,.08,'c|#b88955');
  }
  // Peg is tucked against the back of the price card, sunk into the tray.
  rail(0,-.212,.586,.016,.016,.26,'c|#654329');
  for(let a=0;a<4;a++)for(let d=0;d<3;d++){
    const id=13*a+7*d+19*k+c[0]*1.73+c[2]*.61;
    const x=(a-1.5)*.142+.008*Math.sin(id),z=(d-1)*.135+.006*Math.cos(id);
    const r=.053+.004*Math.cos(id*4),h=r*(k===1?2.14:1.86);
    const [px,py,pz]=at(x,z,.46);
    const color=new THREE.Color(tone.slice(2)).multiplyScalar(.91+.13*Math.sin(id*2.1));
    produce.push({x:px,y:py,z:pz,sx:r,sy:h,sz:r*.96,rot:id,color});
    fine.prism('c|#59482d',px,py+h*.88,py+h*1.04,pz,.003,4,.002);

  }
}

export function addProduce(fine,produce,group){
  if(produce.length){
    // Revolve one fruit from a flat foot to the depression around the stem.
    const profile=[[0,0],[.31,0],[.79,.14],[1,.49],[.92,.76],[.56,1],[.28,.987],[0,.87]];
    const fruit=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),10);
    const skin=new THREE.MeshStandardMaterial({roughness:.58,metalness:0});
    for(const mesh of instancedByArea(fruit,skin,produce,'Market fruit',fine.range,fine.cell)){
      mesh.castShadow=false;
      group.add(mesh);
    }
  }
}
