import * as THREE from 'three';
import {rng} from '../geo.js';
import {C} from '../surface.js';

// The pool and paths are observations. Beds, lawn colour and seats are
// estimates. Anchor the garden to the pool axis, not to the search centre.
// An absent, clipped or ambiguous mapped basin gets no inferred planting.
export function gardenCourt(surface,preset){
  const p=Array.from(surface.formalPools?.values()||[]).find(q=>q.id==='honkan-pool');
  const gardens=[];
  if(p&&Number.isFinite(p.level)){
    const {ux,uz,cx,cz}=p,sign=uz<0?1:-1;
    gardens.push(courtBeds(surface,preset,cx,cz,-sign*uz,sign*ux,false));
  }
  if(surface.rotunda){
    const {normal:[nx,,nz],origin:[x,,z]}=surface.rotunda;
    gardens.push(courtBeds(surface,preset,x+nx*19,z+nz*19,nz,-nx,true));
  }
  if(!gardens.length)return null;
  if(gardens.length===1)return gardens[0];
  const all=key=>gardens.flatMap(g=>g[key]);
  return {...gardens[0],beds:all('beds'),seats:all('seats'),trees:all('trees'),gardens,
    avoidSeat:(x,z)=>gardens.some(g=>g.avoidSeat(x,z)),turfAt:(x,z)=>gardens.some(g=>g.turfAt(x,z)),
    plant:(spec,add)=>gardens.forEach(g=>g.plant(spec,add)),
    paint:(...args)=>gardens.forEach(g=>g.paint(...args))};
}

function courtBeds(surface,preset,cx,cz,ex,ez,annex){
  const world=(x,z)=>[cx+ex*x-ez*z,cz+ez*x+ex*z];
  const local=(x,z)=>[ex*(x-cx)+ez*(z-cz),ex*(z-cz)-ez*(x-cx)];
  const clear=(x,z,r)=>[[0,0],[r,0],[0,r],[-r,0],[0,-r]].every(([a,b])=>
    surface.classAt(x+a,z+b)===C.GRASS && !surface.wet.at(x+a,z+b) &&
    !surface.railAt(x+a,z+b) && !surface.deck.at(x+a,z+b) && !surface.parkAt?.(x+a,z+b) &&
    !surface.cycleAt?.(x+a,z+b) && !surface.hardAt?.(x+a,z+b));
  const seats=[],trees=[],beds=[],cr=rng(103157);
  const near=(x,z,d)=>!!surface.solids.hit(x,z,null,d);
  const reserved=(x,z,d)=>surface.landmarkSites?.some(s=>{
    if(!s.view)return false;
    const a=s.facing*Math.PI/180,[u,v]=s.view;
    return Math.hypot(x-s.x+u*Math.cos(a)-v*Math.sin(a),z-s.z+u*Math.sin(a)+v*Math.cos(a))<d;
  });
  // Keep the arrival point and the two mapped paths clear, even in a
  // different map extraction. No trees are inferred on the main axis.
  if(!annex)for(const [u,v,kind,height] of [
    [-11.68,23.3,'zelkova',13.35],[11.44,26.44,'zelkova',11.3],
    [-19.4,10.3,'maple',8.86],[19.66,5.97,'zelkova',11.88],
    [-19.7,-9.7,'camphor',13.7],[21,-15.5,'maple',8.36],
    [-30.3,-19.8,'zelkova',14.9],[26.4,-20.1,'camphor',16.3],
    [-21.4,22.7,'pine',10],[23,20.8,'pine',9.7],
    [-6.32,32.4,'maple',9.53],[11.82,33.66,'maple',9.14]
  ]){
    const [x,z]=world(u,v);
    if(clear(x,z,1.21)&&!near(x,z,1.68)&&!reserved(x,z,3))trees.push({x,z,kind,height});
  }
  if(!annex)for(const s of [-1,1])for(const v of [-12.6,14.1,24.68]){
    const [x,z]=world(17.61*s,v+(s===1?.4:-1.04));
    if(!clear(x,z,1.06)||near(x,z,1.6)||reserved(x,z,2))continue;
    seats.push({x,z,rot:Math.atan2(-ex*s,-ez*s),dx:ez,dz:-ex});
  }
  const bed=(u,v,r,h,tone)=>{
    const [x,z]=world(u,v);
    if(!clear(x,z,r*.81)||near(x,z,r*.66)||reserved(x,z,r+.91))return;
    if(trees.some(t=>Math.hypot(x-t.x,z-t.z)<r+.57)||
       surface.surveyRoots?.some(t=>Math.hypot(x-t.x,z-t.z)<r+.38))return;
    beds.push({x,z,y:surface.heightAt(x,z),r,h,tone});
  };
  if(annex){
    // Low garden groups beside the wings. Preserve the mapped paths,
    // the surveyed trunks and the route between the two bronze guardians.
    for(const sign of [-1,1]){
      for(const [u,v,n] of [[7.3,-5.3,4],[14.1,-9.8,5],[24.2,-6.9,4],
            [8.4,5.7,4],[11.7,14.8,3],[23.3,9.2,3]]){
        const tone=Math.floor(cr()*6);
        for(let i=0;i<n;i++){
          const r=.76+cr()*.49;
          bed(sign*(u+i*1.27),v+.38*Math.sin(i)+cr()*.67,r,r*(.55+.38*cr()),i%3?tone:Math.floor(cr()*6));
        }
      }
    }
  }else for(const [u,v,n] of [[-11.81,-11.37,5],[11.73,-8.33,4],[11.68,13.99,5],
       [-11.61,6.14,3],[-8.77,21.66,3],[10.76,21.76,3],
       [-21.04,-20.56,4],[24.87,-12.57,4],[21.14,14.3,3],[-23.42,12.91,4]]){
    for(let j=0;j<n;j++){
      const s=j-(n-1)/2,r=1.03+cr()*.35-Math.abs(s)*.113;
      bed(u+(cr()-.5)*.967,v+1.15*s,r,r*(.65+cr()*.27),Math.floor(cr()*6));
    }
  }
  const snow=preset.conditions?.weather==='snow';
  const season=preset.conditions?.season;
  const flowering=!snow&&(!season||season==='spring'||season==='summer');
  // Draw once in world units. Both the broad park polygon and its smaller
  // lawns receive the same paint, even if every corner of the enclosing
  // park is outside the garden. Fade gradually to the neighbouring grass.
  let turfMap;
  function turf(pattern){
    if(turfMap)return turfMap;
    const map=document.createElement('canvas');
    map.width=map.height=1152;
    const ctx=map.getContext('2d');
    ctx.setTransform(9,0,0,9,576-9*cx,576-9*cz);
    ctx.save();
    const seed=rng(70473);
    ctx.fillStyle=pattern(ctx,'grass',season==='winter'?'#958663':'#596f32',3.47);
    ctx.fillRect(cx-60,cz-60,120,120);
    ctx.globalAlpha=.276;
    ctx.fillStyle=pattern(ctx,'grass','#68803a',5.79);
    ctx.fillRect(cx-60,cz-60,120,120);
    ctx.translate(cx,cz);ctx.rotate(Math.atan2(ez,ex));
    for(let i=-19;i<=19;i++){
      ctx.globalAlpha=.012+seed()*.013;
      ctx.fillStyle=i%2?'#e2c675':'#153f12';
      ctx.fillRect(i*2.063,-35.1,2.083,93.1);
    }
    for(let j=0;j<171;j++){
      const x=seed()*64-32,z=seed()*68-25,r=seed()*3.63+.41;
      const gradient=ctx.createRadialGradient(x,z,0,x,z,r);
      gradient.addColorStop(0,j%3?'#3e511b':'#afa05b');
      gradient.addColorStop(1,'rgba(70,83,34,0)');
      ctx.fillStyle=gradient;ctx.globalAlpha=.21+seed()*.37;
      ctx.fillRect(x-r,z-r,r*2,r*2);
    }
    ctx.globalAlpha=.87;
    for(const b of beds){
      const [x,z]=local(b.x,b.z),r=b.r*1.34;
      const g=ctx.createRadialGradient(x,z,0,x,z,r);
      g.addColorStop(0,'#21190e');g.addColorStop(.65,'#473821');g.addColorStop(1,'rgba(76,70,33,0)');
      ctx.fillStyle=g;ctx.fillRect(x-r,z-r,2*r,2*r);
    }
    ctx.restore();
    ctx.globalCompositeOperation='destination-in';
    const fade=ctx.createRadialGradient(cx,cz,37,cx,cz,59);
    fade.addColorStop(0,'rgba(0,0,0,1)');
    fade.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=fade;ctx.fillRect(cx-65,cz-65,130,130);
    turfMap=map;
    return map;
  }
  const overlap=new WeakMap();
  const paint=(ctx,pattern,area,x0,z0,span)=>{
    if(snow||area.kind!=='grass'||x0>cx+60||z0>cz+60||x0+span<cx-60||z0+span<cz-60)return;
    if(!overlap.has(area)){
      let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;
      for(const ring of area.rings)for(const [x,z] of ring){
        a=Math.min(a,x);b=Math.min(b,z);c=Math.max(c,x);d=Math.max(d,z);
      }
      overlap.set(area,c>cx-60&&a<cx+60&&d>cz-60&&b<cz+60);
    }
    if(!overlap.get(area))return;
    ctx.save();ctx.beginPath();
    for(const ring of area.rings){
      ring.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.closePath();
    }
    ctx.clip('evenodd');
    ctx.drawImage(turf(pattern),cx-64,cz-64,128,128);
    ctx.restore();
  };
  const plant=(spec,add)=>{
    const random=rng(8091);
    for(const {x,z,kind,height} of trees){
      if(near(x,z,2.2))continue;
      const name=spec.species[kind]?kind:'broadleaf',m=spec.species[name];
      if(!m)continue;
      const scale=height/(m.height[0]+.5*(m.height[1]-m.height[0]));
      let i=0;
      add(name,x,z,scale,.54,()=>i++===0?.5:i===2?.88:random(),true);
    }
    const old=surface.solids.tag;
    for(const b of beds)surface.solids.as('shrub').circle(b.x,b.z,b.r*.619,b.h*.78,b.y);
    surface.solids.as(old);
  };
  const avoidSeat=(x,z)=>{
    const [u,v]=local(x,z);
    return annex?Math.abs(u)<28&&v>-17&&v<22:Math.abs(u)<22&&v>-26&&v<47;
  };
  const turfAt=(x,z)=>(x-cx)**2+(z-cz)**2<41*41;
  return {beds,seats,trees,avoidSeat,plant,paint,turfAt,flowering,season,snow};
}

// Uneven clipped mounds, folded leaves and little clusters of five petals.
// Geometry is shared by colour, including the warm and cool inflorescences.
export function courtPlanting(garden){
  if(!garden?.beds.length)return null;
  const random=rng(2319),tau=Math.PI*2;
  const pos=[],rgb=[],normal=[],indices=[];
  function vertex(x,y,z,c,lum,nx,ny,nz){
    const i=pos.length/3;
    pos.push(x,y,z);rgb.push(c.r*lum,c.g*lum,c.b*lum);
    const inv=1/Math.max(1e-6,Math.hypot(nx,ny,nz));normal.push(nx*inv,ny*inv,nz*inv);return i;
  }
  const palette=list=>list.map(t=>new THREE.Color(t));
  const petals=palette(['#ea5486','#ce0a52','#fffaf0','#fa86bd','#bd276d','#f64f82']),
    tips=palette(garden.season==='winter'?['#4e5a29','#575e29','#686b42','#535c30']:
      ['#405b22','#668222','#5e7a22','#2f5016','#53752e','#7e9934','#98a437']),
    deep=new THREE.Color('#38541b'),snow=new THREE.Color('#efefec');
  for(const {x,z,y,r,h,tone} of garden.beds){
    const count=16,offset=random()*tau;
    const at=(a,e)=>{
      const u=Math.cos(a),v=Math.sin(a),s=Math.sin(e),c=Math.cos(e);
      const t=(1+.034*Math.cos(a*5+offset)-.063*Math.sin(a*3+offset))*(.981+.074*random());
      return [u*c*t,v*c*t,s*t,u,v,c,s];
    };
    for(let j=0;j<=6;j++)for(let i=0;i<=count;i++){
      const [a,b,l,u,v,c,s]=at(tau*i/count,j*1.66/6-.109);
      const m=vertex(x+r*a*.918,y+h*l*.896,z+r*b*.918,garden.snow&&s>.74?snow:deep,
        (.24+.67*s)*(.75+.37*random()),u*c,s,v*c);
      if(j&&i)indices.push(m-1,m,m-1-count,m-1-count,m-2-count,m-1);
    }
    // Start each spray under the shell. Its two folded sides catch
    // slightly different amounts of light as the observer moves.
    for(let i=0;i<117;i++){
      const a=offset+i*2.39996,e=Math.asin(.036+.94*random()),[A,B,L,u,v,c,s]=at(a,e);
      const nx=u*c,ny=s,nz=v*c;
      for(let k=0;k<4;k++){
        const t=1.571*k+random(),ct=Math.cos(t),st=Math.sin(t);
        const dx=ct*v-st*s*u,dy=st*c,dz=-ct*u-st*s*v;
        const bx=ny*dz-nz*dy,by=nz*dx-nx*dz,bz=nx*dy-ny*dx;
        const length=.154+random()*.116,w=.033+random()*.022;
        const px=x+A*r*.852,py=y+L*h*.846,pz=z+B*r*.852;
        const col=garden.snow&&s>.76?snow:tips[Math.floor(random()*tips.length)],g=.4+.59*s;
        const V=(fl,fw,fn,l)=>vertex(px+fl*dx+fw*bx+fn*nx,py+fl*dy+fw*by+fn*ny,pz+fl*dz+fw*bz+fn*nz,col,l,
          nx+6*fw*bx,ny+.165+6*fw*by,nz+6*fw*bz);
        const id=V(0,0,0,g*.37);
        V(length*.47,w,.124,g*.79);V(length,0,.172,g*1.21);V(length*.46,-w,.136,g*.96);
        indices.push(id,id+3,id+2,id,id+2,id+1);
      }
      if(!garden.flowering||random()>(garden.season==='summer'?.069:.319))continue;
      const dx=v,dz=-u,hue=petals[tone];
      for(let n=0;n<3;n++){
        const px=x+A*r+dx*(n-1)*.067,py=y+L*h+.062+random()*.055,pz=z+B*r+dz*(n-1)*.067;
        const size=.045+random()*.025;
        const id=vertex(px,py,pz,hue,.46,nx,ny,nz);
        for(let j=0;j<10;j++){
          const angle=.62832*j+a,U=Math.cos(angle)*size*(j%2?.61:1),V=Math.sin(angle)*size*(j%2?.61:1);
          vertex(px+dx*U+u*s*V+nx*.029,py-V*c+ny*.029,pz+dz*U+v*s*V+nz*.029,
            hue,j%2?.93:1.48,nx-U*dx,ny+.24,nz-U*dz);
          indices.push(id,id+1+((j+1)%10),id+1+j);
        }
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  for(const [key,a] of [['position',pos],['normal',normal],['color',rgb]])
    geometry.setAttribute(key,new THREE.Float32BufferAttribute(a,3));
  geometry.setIndex(indices);geometry.computeBoundingSphere();
  const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:.846,side:THREE.DoubleSide
  }));
  mesh.name='Formal garden • azaleas';mesh.castShadow=mesh.receiveShadow=true;
  mesh.userData={inferred:true,kind:'garden',bedCount:garden.beds.length};
  return mesh;
}

