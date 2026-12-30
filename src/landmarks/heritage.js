import {frame,slopingBand} from './construction.js';
import {registerBuilder} from '../landmarks.js';

const trim='c|#e1d6bb',bronze='c|#665442',iron='c|#34393b',granite='g|#999388',cornice='c|#eadfc4';

// The change of pitch and the projecting lip are visible in silhouette
// even when the dormers are too small to resolve.
function mansard(f,u,v,width,depth,bands,material,metal){
  const {face,rod,block}=f;
  const corner=(i,row)=>[u+(i===0||i===3?-1:1)*(width*.5-row[1]),
    v+(i<2?1:-1)*(depth*.5-row[2]),row[0]];
  for(let i=1;i<bands.length;i++){
    const lo=bands[i-1],hi=bands[i];
    for(let j=0;j<4;j++){
      const k=(j+1)%4,a=corner(j,lo),b=corner(k,lo),c=corner(k,hi),d=corner(j,hi);
      const L=Math.hypot(b[0]-a[0],b[1]-a[1]);
      face(i===1?material:metal,a,b,c,d,[0,0,L*.38,(hi[0]-lo[0])*.53]);
      rod(iron,a,d,.132);rod(iron,a,b,.15);
      if(f.detailed&&L>2){
        const lerp=(p,q,t)=>p.map((k,l)=>k+(q[l]-k)*t);
        const nx=j===1?1:j===3?-1:0,nz=j===0?1:j===2?-1:0;
        const lift=q=>[q[0]+.032*nx,q[1]+.032*nz,q[2]+.035];
        const n=Math.ceil(L/(i===1?1.36:1.02));
        for(let k=1;k<n;k++)rod(iron,lift(lerp(a,b,k/n)),lift(lerp(d,c,k/n)),.041);
      }
    }
  }
  const top=bands.at(-1);
  block(metal,u,v,top[0]-.12,width-2*top[1]+.23,depth-2*top[2]+.23,.18);
}

function arch(f,key,u,v,h,r,t,d){
  const at=(i,r,v)=>[u+r*Math.cos(i/12*Math.PI),v,h+r*Math.sin(i/12*Math.PI)];
  for(let i=0;i<12;i++){
    const mat=i===5||i===6?cornice:key;
    f.face(mat,at(i,r,v),at(i,r+t,v),at(i+1,r+t,v),at(i+1,r,v));
    f.face(key,at(i,r,v),at(i+1,r,v),at(i+1,r,v-d),at(i,r,v-d));
    f.face(key,at(i,r+t,v),at(i+1,r+t,v),at(i+1,r+t,v-d),at(i,r+t,v-d));
  }
}

function sash(f,u,v,y,w,h,br,rounded=false,side=1){
  const {block,rod,tri,bay,detailed}=f;
  const z=v+side*.087;
  bay(u,z,y,w,h,side,Math.round(u*37+y),29);
  for(const s of [-1,1]){
    block(br,u+s*(w*.5+.083),z,y-.056,.166,.24,h+.18);
    block(trim,u+s*w*.47,z+side*.082,y,.084,.1,h);
  }
  block(cornice,u,z+side*.124,y-.163,w+.59,.437,.17);
  block(br,u,z,y+h,w+.414,.3,.172);
  block(trim,u,z+side*.083,y,.066,.123,h);
  for(const t of [.44,.79])block(trim,u,z+side*.103,y+t*h,w,.096,.066);
  if(rounded){
    const r=w*.5,zz=z+.055;
    const at=i=>[u+r*Math.cos(i*Math.PI/12),zz,y+h+r*Math.sin(i*Math.PI/12)];
    for(let i=0;i<12;i++){
      tri('c|#343c40',[u,zz,y+h],at(i),at(i+1));
      if(i%3===0)rod(trim,[u,zz+.044,y+h],at(i),.047);
    }
    arch(f,br,u,z+.22,y+h,r,.21,.22);
  }else if(detailed)block(cornice,u,z,y+h+.16,w+.64,.44,.088);
}

function dormer(f,u,v,h,roof){
  f.block('p|#b09772',u,v-1.01,h,1.69,2.06,1.51);
  sash(f,u,v+.036,h+.16,.99,1.03,bronze,true);
  arch(f,roof,u,v+.32,h+1.19,.85,.15,1.99);
}

registerBuilder('harbour-terminal',(m,tools)=>{
  const f=frame(m,tools), {block,solid,grade,base,pole,tri,rod,pt,face,detailed}=f;
  const stucco='p|#d2b995',stone='g|#d8c5a9',roof='r|slate|#46444a',cap='u|#58615d',plaster='c|#d5bb94';
  const centre=-2.75;
  for(const [u,v,w,d,h] of [[0,-4.81,64.45,29.77,5.47],[centre,3.12,29.6,21.62,11.49]]){
    block(granite,u,v,-1.5,w+.23,d+.23,2.21);
    block(stucco,u,v,.66,w,d,h-.66);
    for(const [a,b,t,k] of [[.71,.26,.28,stone],[h-.98,.195,.174,trim],[h-.51,.38,.21,bronze],[h-.34,.78,.44,cornice]])
      block(k,u,v,a,w+b,d+b,t);
    for(let j=.93;j<h-.48;j+=.398)block('c|#a49279',u,v+d*.5+.017,j,w,.048,.021);
  }
  mansard(f,0,-4.81,65.65,30.64,[[5.56,0,0],[7.5,1.28,2.27],[8.38,3.36,6.39]],cap,cap);
  mansard(f,centre,3.12,30.48,22.61,[[11.54,0,0],[15.82,2.17,2.86],[16.89,3.45,5.29]],roof,cap);
  for(const i of [-2,-1,1,2])dormer(f,centre+i*5.28,14.04,11.89,cap);
  // Cast metal cresting on the upper break of the roof.
  for(const v of [11.56,-5.29]){
    for(let i=-17;i<=17;i++){
      const u=centre+i*.755;
      rod(iron,[u,v,15.62],[u,v,16.69],.056);
      if(detailed&&i<17)rod(iron,[u,v,15.9],[u+.755,v,16.45],.034);
    }
    rod(iron,[centre-13,v,16.48],[centre+13,v,16.48],.083);
    for(const s of [-1,1])pole(iron,centre+s*12.9,v,15.65,18.23,.117,.034);
  }
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const u=centre+s*(16.42+i*3.36);
      if(Math.abs(u)<31.3)sash(f,u,10.114,1.06,1.88,2.81,plaster);
    }
    for(const t of [3.82,11.73,14.46]){
      const u=centre+s*t;
      block(stone,u,14.16,4.93,.76,.64,6.37);
      for(const h of [5.85,10.64,11.09])block(trim,u,14.24,h,.99,.72,.246);
    }
  }
  for(let i=-3;i<=3;i++)for(const s of [-1,1]){
    const u=centre+i*3.74+.69*s;
    sash(f,u,13.942,6.79,1.18,3.11,plaster);
  }
  for(let i=-8;i<=8;i++)sash(f,i*3.52,-19.71,1.11,1.71,2.66,plaster,false,-1);
  // Portico and recessed doors.
  block(stone,centre,16.76,-.83,34.55,5.51,1.09);
  for(let i=-5;i<=5;i++){
    const u=centre+2.48*i;
    block('w|#68442a',u,14.09,.26,2.45,.46,4.5);
    sash(f,u,14.38,.86,1.99,2.8,bronze);
    block('c|#c79e52',u,14.69,1.24,.058,.11,.46);
  }
  for(let i=-4;i<=4;i++){
    const u=centre+i*3.99,heel=grade(u,18.66)-base;
    block(granite,u,18.66,heel-.46,.75,.75,1.54);
    pole(plaster,u,18.66,heel+.79,4.88,.212,.167);
    for(const h of [1.02,1.26,4.21,4.39])pole(trim,u,18.66,h,h+.118,.292);
    for(const side of [-1,1])rod(plaster,[u,18.66,3.85],[u+side*.876,18.66,4.88],.165);
    solid(u,18.66,.324,4.9);
    if(i===4)break;
    pole(iron,u+2,17.03,4.01,4.84,.03);
    pole('nl|#ffbf71|1.7|#d8be97',u+2,17.03,3.69,4.06,.19,.17);
  }
  block(bronze,centre,16.62,4.78,35.55,7.26,.22);
  block(trim,centre,16.62,4.94,35.7,7.34,.27);
  for(let j=0;j<3;j++)block(j===0?cap:iron,centre,16.61,5.21+j*.135,35.82-j*.58,7.4-j*1.39,.159);
  for(const s of [-1,1]){
    const u=centre+s*4.21;
    tri(stucco,[centre,14.65,14.5],[u,14.65,11.21],[centre,14.65,11.21]);
    slopingBand(f,trim,[u,14.69,11.24],[centre,14.69,14.51],1.16,.26);
    slopingBand(f,cap,[u,14.69,11.46],[centre,14.69,14.73],1.36,.09);
  }
  const cx=centre,h=12.444;
  const disk=(r,z,i)=>[cx+Math.cos(i*Math.PI/24)*r,z,h+Math.sin(i*Math.PI/24)*r];
  for(let i=0;i<48;i++){
    tri('nl|#f3e5bb|.64|#faf4e5',[cx,14.83,h],disk(.925,14.83,i),disk(.925,14.83,i+1));
    face(bronze,disk(.916,14.86,i),disk(1.055,14.86,i),disk(1.055,14.86,i+1),disk(.916,14.86,i+1));
    if(i%4===0)rod(iron,disk(.715,14.89,i),disk(.851,14.89,i),.061);
  }
  (tools.surface.clockFaces||=[]).push({origin:pt(cx,14.917,h),facing:m.facing});
});

registerBuilder('red-brick-office',(m,tools)=>{
  const f=frame(m,tools);
  const {block,bay,pole,rod,grade,base,xy,face}=f;
  const brick='b|#994d39',stone='g|#c7b597',archBrick='c|#813024',copper='u|#5e8276';
  function wing(u,v,w,d,h){
    block(granite,u,v,-1.4,w+.43,d+.45,4.1);
    block(brick,u,v,2.62,w,d,h-2.6,3.22);
    for(const [y,t,o,k] of [[2.58,.3,.37,stone],[4.13,.119,.11,trim],[7.33,.132,.18,stone],
      [8.06,.296,.39,stone],[12.86,.11,.1,trim],[h-.85,.29,.58,stone],[h-.22,.48,.57,cornice]])
      block(k,u,v,y,w+o,d+o,t);
    mansard(f,u,v,w+.78,d+.81,[[h+.12,0,0],[h+4.04,2.49,2.98],[h+5.16,5.32,6.54]],copper,copper);
  }
  wing(0,0,55.9,21.68,14.6);
  for(const s of [-1,1]){
    const u=s*21.16;
    wing(u,0,14.42,36.62,15.25);
    for(const z of [6.76,11.65,15.23,18.34,21.21,24.09,27.1]){
      const x=s*z,v=z>12.2?18.32:10.867;
      for(const h of [3.35,9.1])sash(f,x,v,h,1.63,3.09,archBrick,true);
      if(z===18.34||z===24.09||z===6.76||z===11.65)sash(f,x,-v,4.03,1.61,3.21,archBrick,false,-1);
    }
    dormer(f,s*8.61,10.56,15.1,copper);
    dormer(f,u,18.23,15.75,copper);
    for(let i=0;i<6;i++){
      const v=-14.23+5.7*i;
      for(const h of [3.76,9.28]){
        block(iron,s*28.45,v,h,.158,1.98,3.12);
        block(trim,s*28.55,v,h,.1,.09,3.12);
        for(const t of [0,1.47,3.12])block(trim,s*28.55,v,h+t,.14,2.06,.114);
        block(stone,s*28.44,v,h-.23,.45,2.38,.201);
      }
    }
  }
  block(brick,0,12.43,1.6,11.87,4.1,13.49);
  block(granite,0,15.05,-.94,12.61,8.18,3.69);
  for(const i of [-1,0,1]){
    const x=3.64*i;
    bay(x,14.52,2.78,2.88,5.01,1,10+i);
    sash(f,x,14.54,9.12,2.33,3.54,archBrick,true);
    arch(f,brick,x,18.21,6.01,1.44,.44,3.47);
    for(const a of [-1,1]){
      pole(stone,x+1.515*a,17.65,2.73,6.11,.361,.341);
      pole(trim,x+1.515*a,17.65,5.84,6.16,.48);
    }
  }
  for(let n=0;n<16;n++){
    const y=2.74*(n+1)/16;
    block(granite,0,24.73-.363*n,-.78,11.21,.37,y+.78);
    block(trim,0,24.9-.363*n,y-.047,11.27,.084,.047);
  }
  if(Math.abs(base-grade(0,25))<1.64)
    tools.surface.addPlatform([[...xy(0,25),grade(0,25)],[...xy(0,19.06),base+2.74],[...xy(0,14.82),base+2.74]],11.1,'entrance');
  for(const h of [7.83,8.25,14.37])block(stone,0,15.84,h,12.38,5.56,.29);
  const a0=Math.PI/8,ring=(i,r,h)=>[Math.sin(i*Math.PI/4+a0)*r,8.44+Math.cos(i*Math.PI/4+a0)*r,h];
  pole(brick,0,8.44,13.63,22.52,6.68,6.68,8,a0);
  for(let i=0;i<8;i++){
    const a=ring(i,6.76,15.15),b=ring(i+1,6.76,15.15);
    const pt=(t,y)=>[a[0]*(1-t)+b[0]*t,a[1]*(1-t)+b[1]*t,y];
    block(stone,a[0],a[1],15.18,.49,.5,7.04);
    face('c|#3b474d',pt(.231,16.02),pt(.769,16.02),pt(.769,20.48),pt(.231,20.48));
    for(const t of [.229,.5,.771])rod(trim,pt(t,16.05),pt(t,20.42),.126);
    for(const h of [16.03,18.51,20.45])rod(trim,pt(.2,h),pt(.8,h),.16);
  }
  for(const y of [15.01,20.91,21.93])pole(trim,0,8.44,y,y+.36,7.05,7.19,8,a0);
  const rings=[[7.39,22.46],[7.22,23.09],[6.04,24.14],[5.26,26.94],[3.64,28.83],[1.68,30.51],[.76,30.98]];
  for(let j=1;j<rings.length;j++){
    const [r,h]=rings[j-1],[t,g]=rings[j];
    for(let i=0;i<8;i++){
      face(copper,ring(i,r,h),ring(i+1,r,h),ring(i+1,t,g),ring(i,t,g),[0,0,r*.44,(g-h)*.48]);
      rod(iron,ring(i,r+.016,h),ring(i,t+.018,g),.115);
    }
  }
  pole(bronze,0,8.44,30.89,31.36,.95,.69);
  pole(iron,0,8.44,31.21,m.height,.151,.071);
});
