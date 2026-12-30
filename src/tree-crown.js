// Tree geometry in units of one mature height. A crown grows from a series
// of branch collars along the stem. The same fork positions drive both
// detail levels so a crown keeps its silhouette as the camera moves away.
import * as THREE from 'three';
import {rng} from './geo.js';

const path=(a,b,t)=>a.clone().lerp(b,t);
const vec=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const polar=(a,r,h)=>vec(Math.cos(a)*r,h,Math.sin(a)*r);
const tau=2*Math.PI;

// Number of scaffolds, crown radius, first branch, stem tip, basal radius.
// Each named species uses the palette (including autumn and snow) of the preset.
const habits={
  broadleaf:[13,.287,.30,.80,.020],zelkova:[13,.315,.41,.67,.019],
  maple:[11,.309,.24,.68,.021],sakura:[12,.343,.27,.73,.024],
  ginkgo:[14,.179,.32,.90,.017],camphor:[15,.373,.24,.72,.027],
  conifer:[24,.188,.19,.965,.016],pine:[10,.276,.33,.89,.023],
  willow:[11,.267,.35,.70,.022]
};

function stream() {
  const pos=[],uv=[],shade=[],normal=[],faces=[];
  function vertex(p,n,u,v,c,k) {
    pos.push(p.x,p.y,p.z);normal.push(n.x,n.y,n.z);
    uv.push(u,v);shade.push(c.r*k,c.g*k,c.b*k);
  }
  function finish() {
    if(!pos.length)return null;
    const g=new THREE.BufferGeometry();
    for(const [name,values,stride] of [['position',pos,3],['normal',normal,3],['color',shade,3],['uv',uv,2]])
      g.setAttribute(name,new THREE.Float32BufferAttribute(values,stride));
    g.setIndex(faces);return g;
  }
  function stem(a,b,r,s,c,n) {
    const d=b.clone().sub(a);
    if(d.lengthSq()<1e-9)return;
    const axis=d.clone().normalize(),u=vec(axis.y,-axis.x,0);
    if(u.lengthSq()<.0001)u.set(1,0,0);
    u.normalize();
    const v=vec().crossVectors(axis,u),start=pos.length/3;
    for(let i=0;i<=n;i++){
      const angle=tau*i/n;
      const radial=u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle));
      const tint=.86+.085*Math.cos(angle*3+.5)+.09*radial.y;
      vertex(a.clone().addScaledVector(d,-.037).addScaledVector(radial,r),radial,i/n,a.y*5,c,tint*.87);
      vertex(b.clone().addScaledVector(d,.043).addScaledVector(radial,s),radial,i/n,b.y*5,c,tint);
      const j=start+2*i;
      if(i<n)faces.push(j,j+2,j+1,j+2,j+3,j+1);
    }
  }
  // The petiole sits near the lower fifth of the atlas tile. Lighting
  // normals describe a volume of foliage, independent of the cutout plane.
  function spray(origin,along,across,c,tile,level) {
    const n=pos.length/3,x=tile%4,y=Math.floor(tile/4);
    const out=origin.clone();out.y=(out.y-.59)*.77+.12;out.normalize();
    const face=vec().crossVectors(across,along).normalize();
    if(face.dot(out)<0)face.negate();
    const norm=out.lerp(face,.29).normalize();
    for(let i=0;i<4;i++){
      const side=i%2,end=i>>1;
      const p=origin.clone().addScaledVector(across,side-.5).addScaledVector(along,end-.16);
      const curved=norm.clone().addScaledVector(across,2*(side-.5)).addScaledVector(along,.95*end).normalize();
      vertex(p,curved,(x+.012+side*.976)/4,(y+.988-end*.976)/4,c,level*(end?1.14:.62));
    }
    faces.push(n,n+1,n+2,n+2,n+1,n+3);
  }
  // Sweep shared rings along the root. Continuous normals prevent
  // dark seams at the knee where disconnected cones used to intersect.
  function root(points,radii,angle,bark,n=7){
    const start=pos.length/3;
    for(let i=0;i<points.length;i++){
      const axis=points[Math.min(i+1,points.length-1)].clone()
        .sub(points[Math.max(0,i-1)]).normalize();
      const u=polar(angle+Math.PI/2,1,0);
      u.addScaledVector(axis,-axis.dot(u)).normalize();
      const v=vec().crossVectors(axis,u);
      for(let j=0;j<=n;j++){
        const phi=tau*j/n,normal=u.clone().multiplyScalar(Math.cos(phi)).addScaledVector(v,Math.sin(phi));
        vertex(points[i].clone().addScaledVector(normal,radii[i]),normal,j/n,points[i].y*5,
          bark,(.85+.09*Math.cos(phi*3))*(1-.42*(i/(points.length-1))**2));
        const k=start+i*(n+1)+j;
        if(i+1<points.length&&j<n)faces.push(k,k+1,k+n+1,k+n+1,k+1,k+n+2);
      }
    }
  }
  return {stem,spray,root,finish};
}

export function crownGeometry(kind,spec) {
  const habit=habits[kind];
  if(!habit || !spec.leaves?.length)return null;
  const [arms,span,collar,top,width]=habit;
  const pine=kind==='pine',spire=kind==='conifer',curtain=kind==='willow',upright=kind==='ginkgo';
  const dormant=!!spec.bare && !pine && !spire && kind!=='camphor';
  const seed=kind.split('').reduce((s,c)=>Math.imul(s,29)+c.charCodeAt(0)|0,277);
  const shape=rng(seed), leaf=rng(seed+113), wood=stream(),farWood=stream(), crown=stream(),light=stream();
  const bark=new THREE.Color(spec.trunk),palette=spec.leaves.map(c=>new THREE.Color(c));
  const blossom=kind==='sakura' && palette[0].r>palette[0].g && palette[0].b>.37 && !dormant;
  const bend=pine?.066:spire?.009:.023, lean=polar(shape()*tau,bend*.92,0);
  const spine=t=>vec(bend*Math.sin(t*7)*Math.sqrt(t),t*top,bend*.67*Math.sin(t*4.45)).addScaledVector(lean,t);
  const radius=t=>width*(1-.78*Math.pow(t,1.13));
  const sections=pine?8:6;
  for(let i=0;i<sections;i++){
    const t=i/sections,u=(i+1)/sections;
    const a=spine(t),b=spine(u);
    wood.stem(a,b,radius(t),radius(u),bark,t<.5?9:5);
    if(i%2)farWood.stem(spine((i-1)/sections),b,radius((i-1)/sections),radius(u),bark,4);
  }
  wood.stem(vec(0,-.055),spine(.091),width*1.73,width,bark,10);
  // Bend and taper the exposed roots into the soil. Keep one shape draw
  // per ridge so the scaffold and crown remain exactly the same.

  for(let i=0;i<5;i++){
    const a=i*tau/5+shape()*.3, bend=.24*Math.sin(3*a);
    const knee=polar(a,width*(1.43+.17*Math.cos(a*2)),width*.79);
    const ankle=polar(a+bend*.46,width*(1.92+.18*Math.sin(4*a)),width*.25);
    const tip=polar(a+bend,width*(2.53+.41*Math.sin(a*4)),-width*.36);
    const shoulder=polar(a,width*1.04,width*1.48);
    // The willow's long pendulous twigs use most of its triangle budget.
    // Keep its original 16 triangles per root, sharing the middle ring.
    if(curtain)wood.root([spine(.094),knee,tip],[.48*width,.57*width,.16*width],a,bark,4);
    else wood.root([spine(.094),shoulder,knee,ankle,tip],
      [.32,.47,.49,.31,.095].map(r=>r*width),a,bark);
  }

  function spraySet(p,heading,extent,brightness,droop,deep=false) {
    if(dormant)return;
    const c=palette[Math.floor(leaf()*palette.length)];
    const atlas=spire?8:pine?10:curtain&&droop?12:blossom?14:kind==='maple'?4:upright?6:0;
    const total=deep?4:spire||pine?6:8;
    for(let j=0;j<total;j++){
      const dist=(j+.2)/total,angle=heading+(j%2?1:-1)*(dist*2.15+leaf()*.55);
      const rise=droop?-.82-leaf()*.18:spire?-.20+leaf()*.55:pine?.08+leaf()*.32:-.29+leaf()*1.22;
      const d=polar(angle,Math.sqrt(Math.max(.01,1-rise*rise)),rise);
      const tangent=polar(angle+Math.PI/2,1,0).applyAxisAngle(d,(leaf()-.5)*1.96);
      const size=extent*(.76+.43*leaf()), w=size*(droop?.61:spire?.9:1.08);
      const u=tangent.multiplyScalar(w),v=d.multiplyScalar(size),origin=p.clone().addScaledVector(v,leaf()*.18);
      // Shared near/far exposure keeps inner sprays shaded under the crown.
      const exposure=Math.min(1,Math.max(0,(origin.y-.44)*1.6+Math.hypot(origin.x,origin.z)*.94));
      // Inner sprays overlap the branch above them. Use the same
      // exposure for both detail levels and leave the canopy outline alone.
      const overlap=(1-exposure)*(deep?.18:.09)*(1-dist);
      const tone=brightness*(.78+leaf()*.42)*(deep?.76:1)*(.84+.21*exposure)*(1-overlap);
      const tile=atlas+Math.floor(leaf()*(atlas?2:4));
      crown.spray(origin,v,u,c,tile,tone);
      if(j===0 || j===3 || (j===5&&!deep&&!droop))
        light.spray(origin,v.multiplyScalar(1.17),u.multiplyScalar(1.46),c,tile,tone);
    }
  }
  for(let i=0;i<arms;i++){
    const tier=spire?Math.floor(i/4):Math.floor(i/3);
    const t=(i+shape()*.65)/arms;
    const a=(i% (spire?4:3))*tau/(spire?4:3)+tier*.94+(shape()-.5)*.88;
    const origin=spine((collar+(top-collar)*t)/top);
    const crownRadius=spire?Math.pow(1-t,.62):upright?1-.63*t:
      pine?(.88-.34*t):Math.sqrt(Math.max(.04,1-Math.pow(t*1.11-.27,2)));
    const length=span*crownRadius*(.68+.32*shape());
    const h=spire?origin.y-.026+shape()*.04:pine?origin.y+.04+shape()*.056:
      (kind==='zelkova'?.685:curtain?.64:upright?.47:.508)+
      (kind==='zelkova'?.18:curtain?.16:upright?.41:.38)*t+(shape()-.5)*.103;
    const end=polar(a,length,Math.min(.917,h)).addScaledVector(lean,t);
    const elbow=path(origin,end,.50).add(polar(a+Math.PI/2,(shape()-.5)*.066,(curtain?.065:pine?-.031:-.015)));
    const r=radius(origin.y/top)*(spire?.37:.63);
    wood.stem(origin,elbow,r,r*.69,bark,5);
    wood.stem(elbow,end,r*.72,r*.26,bark,4);
    if(!spire || i%2)farWood.stem(origin,end,r,r*.32,bark,3);
    const count=spire?2:3;
    const size=(spire?.099:pine?.139:upright?.115:.156)*(1-.24*t);
    const tone=.72+.34*t;
    for(let j=0;j<count;j++){
      const side=j===0?0:j===1?1:-1;
      const heading=a+side*(.77+.6*shape());
      const from=j?path(elbow,end,.16+shape()*.23):end;
      const v=polar(heading,(.39+.25*shape())*size,spire?-.01:(pine?.012:.02+shape()*.052));
      const p=from.clone().add(v);
      wood.stem(from,p,Math.min(.0046,r*.43),.0015,bark,3);
      spraySet(p,heading,size,tone,false);
      if(curtain) {
        const q=p.clone();q.y-=.091+shape()*.135;
        wood.stem(p,q,.0025,.0013,bark,3);spraySet(q,heading,.24+shape()*.107,tone*.9,true);
      }
      if(dormant){
        for(const s of [-1,1]){
          const turn=heading+s*(.38+shape()*.8);
          const branch=p.clone().add(polar(turn,.045+shape()*.052,.031+shape()*.069));
          wood.stem(p,branch,.0021,.00074,bark,3);
          wood.stem(path(p,branch,.62),branch.clone().add(polar(turn+s*1.12,.039,.038)),.0014,.00038,bark,3);
          if(s===1)farWood.stem(from,branch,.0031,.00094,bark,3);
        }
      }
    }
    if(!spire && !pine && !dormant)spraySet(elbow,a,.139,tone*.78,false,true);
  }
  for(let i=0;i<4;i++)spraySet(spine(.995),tau*i/4,spire?.071:.156,1.15,false);
  return {trunk:wood.finish(),fringe:crown.finish(),atlas:true,
    far:{trunk:farWood.finish(),fringe:light.finish()}};
}
