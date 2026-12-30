import {registerBuilder} from '../landmarks.js';
import {frame} from './construction.js';
import {acanthus,porticoCarving,windowCarving} from './relief.js';
import {bronzePair} from './lions.js';

// Hyokeikan, Ueno. Ring radii and heights in metres are a reduced section
// of PLATEAU Taito 2025, 53394662, bldg_e6bd4673-d246-499a-aeed-141248016837.
// The base of that LOD2 model is 16.78 m. The measuredHeight attribute
// (24.4 m) does not include the entire lantern in the geometry.
// Only exterior massing comes from CityGML. Ornament is an interpretation.
const stone='course|pearl',ledge='course|dressed',foot='course|plinth',cap='course|copestone',
  roof='course|verdigris',rib='c|#426d65',brass='course|bronze',dark='c|#283132',
  reveal='c|#6f6b63',crest='c|#cdc4b0',iron='c|#48433b',glass='c|#42515a';
const tau=Math.PI*2;

export const rotundaSection=[
  [8.56,16.28],[8.49,18.1],[8.13,20.42],[6.93,22.76],[4.98,24.56],[2.13,25.49]
];
export const endSection=[
  [4.97,15.69],[4.48,17.33],[3.56,18.56],[2.21,19.51],[1.22,19.75]
];

// Construct the copper skin in courses. Raised meridian ribs have an actual
// section at grazing angles. The repeated vertical joints share one material.
function dome(f,u,large){
  const {face,pole,block,rod,detailed}=f;
  const anchors=large?rotundaSection:endSection;
  const sections=[anchors[0]];
  // Interpolate a rounded meridian between the measured courses. Do not
  // displace the survey rings, lantern centre or either dome's summit.
  for(let i=1;i<anchors.length;i++){
    const A=anchors[i-1],B=anchors[i],P=anchors[i-2]||A,Q=anchors[i+1]||B;
    if(detailed)sections.push(A.map((p,k)=>Math.max(Math.min(p,B[k]),
      Math.min(Math.max(p,B[k]),(p+B[k])*.5625-(P[k]+Q[k])*.0625))));
    sections.push(B);
  }
  const n=large?(detailed?64:32):(detailed?48:24),facets=large?16:12;
  const at=(theta,r,h)=>[u+Math.sin(theta)*r,Math.cos(theta)*r,h];
  const span=(h,r,R,d,k)=>pole(k,u,0,h,h+d,r,R,detailed?facets*2:facets);
  const [radius,start]=sections[0];
  span(start-.72,radius-.42,radius+.01,.48,stone);
  span(start-.34,radius+.04,radius+.17,.16,ledge);
  span(start-.18,radius+.15,radius+.14,.13,reveal);
  span(start-.08,radius+.25,radius+.17,.2,roof);
  for(let j=1;j<sections.length;j++){
    const [r,h]=sections[j-1],[R,H]=sections[j];
    if(large&&h<18.1&&detailed){
      span(h,r-.058,R-.059,H-h+.008,stone);
      continue;
    }
    for(let k=0;k<n;k++){
      const a=tau*k/n,b=tau*(k+1)/n;
      face(roof,at(a,r,h),at(b,r,h),at(b,R,H),at(a,R,H),[k*.75,h*.54,(k+1)*.75,H*.54]);
      if(k%(n/facets)!==0)continue;
      const w=large?.0105:.0145,up=large?.12:.085;
      face(rib,at(a-w,r+.038,h),at(a,r+up,h+.044),at(a,R+up,H+.044),at(a-w,R+.038,H));
      face(detailed?roof:rib,at(a,r+up,h+.044),at(a+w,r+.038,h),at(a+w,R+.038,H),at(a,R+up,H+.044));
      if(detailed&&j%2===0&&j<sections.length-1){
        const e=at(a,R+.13,H+.04),b=at(a,R+.09,H-.095);
        rod(brass,b,e,large?.123:.084);
      }
    }
  }
  if(detailed&&large){
    span(16.291,8.57,8.57,.183,ledge);
    span(17.982,8.724,8.69,.171,roof);
    span(18.153,8.618,8.658,.125,rib);
    for(let j=0;j<16;j++){
      const a=j*tau/16;
      const p=(dx,y,r=8.526)=>[u+r*Math.sin(a)+dx*Math.cos(a),r*Math.cos(a)-dx*Math.sin(a),y];
      const w=1.009;
      face(glass,p(-w,16.56),p(w,16.56),p(w,17.843),p(-w,17.843));
      for(const t of [-1,1]){
        rod(stone,p(t*1.127,16.38),p(t*1.127,17.97),.249);
        rod(ledge,p(t*1.152,17.76),p(t*1.152,17.941),.335);
        rod(iron,p(t*.326,16.56,8.572),p(t*.326,17.84,8.572),.064);
      }
      rod(iron,p(-w,17.52,8.562),p(w,17.52,8.562),.064);
      rod(ledge,p(-1.23,16.496),p(1.23,16.496),.176);
      rod(ledge,p(-1.25,17.902),p(1.25,17.902),.143);
    }
  }
  const [r,h]=sections.at(-1),top=large?28.30:20.45,peak=large?30.27:21.6;
  span(h-.015,r+.17,r+.16,.19,roof);
  span(h+.155,r+.11,r-.04,.18,rib);
  span(h+.32,r*.79,r*.79,top-h-.32,glass);
  const m=large?8:6;
  for(let i=0;i<m;i++){
    const a=tau*i/m,[x,z]=at(a,r*.87,0),w=large?.23:.14;
    pole(roof,x,z,h+.22,top,w,w*.91,detailed?10:6);
    if(large&&detailed){
      pole(rib,x,z,h+.23,h+.61,.32,.26,10);
      pole(roof,x,z,top-.36,top,.26,.36,10);
      rod(rib,at(a+Math.PI/m,r*.806,h+.28),at(a+Math.PI/m,r*.806,top-.16),.061);
    }
  }
  span(top-.14,r+.17,r+.16,.17,rib);
  span(top+.03,r+.18,r,.16,roof);
  const h1=top+.16+(peak-top)*.43,h2=top+.16+(peak-top)*.76;
  span(top+.17,r,r*.87,h1-top-.17,roof);
  span(h1,r*.87,r*.51,h2-h1,roof);
  span(h2,r*.51,.055,peak-h2,roof);
  if(detailed)block(brass,u,0,peak-.094,.112,.11,.094);
}

function turret(f,s){
  const {pole,face,rod,detailed}=f;
  const u=35.45*s;
  const drum=(k,r,y,h)=>pole(k,u,0,y,y+h,r,r,detailed?32:16);
  drum(foot,4.98,-2,6.81);
  drum(stone,4.81,4.76,10.44);
  for(const [y,h,r,k] of [[.2,.36,5.2,foot],[4.6,.44,5.15,ledge],[5.13,.13,4.99,reveal],
    [12.35,.28,5.03,stone],[14.7,.22,5,reveal],[14.95,.37,5.11,ledge]])drum(k,r,y,h);
  const cell=(a,t,y,r=4.82)=>[u+Math.sin(a)*r+Math.cos(a)*t,Math.cos(a)*r-Math.sin(a)*t,y];
  for(let i=0;i<8;i++){
    const a=tau*i/8;
    if(s*Math.sin(a)<-.5)continue;
    for(const [lo,hi,w] of [[1,4.02,.56],[6.1,11.82,.92]]){
      const d=lo===1?5:4.85;
      const q=(x,y,r=d)=>cell(a,x,y,r);
      face(glass,q(-w,lo),q(w,lo),q(w,hi),q(-w,hi));
      rod(ledge,q(-w-.2,hi),q(w+.2,hi),.28);
      rod(ledge,q(-w-.2,lo),q(w+.2,lo),.23);
      if(!detailed)continue;
      for(const t of [-w,w])rod(stone,q(t,lo),q(t,hi),.21);
      rod(iron,q(0,lo,d+.035),q(0,hi,d+.035),.08);
      for(const y of [lo+(hi-lo)*.49,hi-.87])rod(iron,q(-w,y,d+.035),q(w,y,d+.035),.072);
    }
    const edge=a+Math.PI/8;
    rod(stone,cell(edge,0,5.13),cell(edge,0,14.82),.39);
  }
  dome(f,u,false);
}

function hip(f,u,v,w,d,y,top,rx,rz){
  const corners=(a,b,h)=>[[-a,-b],[-a,b],[a,b],[a,-b]].map(([i,j])=>[u+i,v+j,h]);
  const base=corners(w/2,d/2,y),ridge=corners(rx,rz,top);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    f.face(roof,base[i],base[j],ridge[j],ridge[i],[0,0,(i%2?w:d)*.86,1.28]);
    f.rod(rib,base[i],ridge[i],.138);
  }
  f.face(roof,...ridge);
  f.rod(rib,ridge[1],ridge[2],.16);
}

function clerestory(f,u,v,side,wide=false){
  const {block,rod,bay,detailed}=f,w=wide?2.64:1.88;
  for(const [y,h,b] of [[1.02,2.94,w*.8],[6.12,5.17,w]]){
    const d=v+side*.24,k=y>5?stone:foot;
    block(reveal,u,v+side*.105,y-.18,b+.42,.24,h+.38);
    bay(u,d,y,b,h,side,Math.round(301+u*17+y),16);
    for(const dx of [-1,1])block(k,u+dx*(b*.5+.17),d,y-.05,.276,.33,h+.15);
    block(ledge,u,d,y-.26,b+.76,.58,.24);
    block(ledge,u,d,y+h,b+.64,.4,.2);
    if(!detailed&&side<0)continue;
    block(iron,u,d+side*.05,y,.068,.089,h);
    for(const t of [.44,.81])block(iron,u,d+side*.05,y+h*t,b,.09,.073);
    if(y<5)continue;
    block(reveal,u,d,y+h+.25,b+.8,.34,.12);
    block(ledge,u,d,y+h+.38,b+.78,.63,.19);
    if(!detailed)continue;
    for(const x of [-.5,.5])block(iron,u+b*x*.5,d+side*.054,y,.038,.05,h);
    // Recessed sculptural panel above each tall light.
    block(crest,u,v+side*.08,12.29,b+.49,.21,1.32);
    if(side>0)windowCarving(f,u,v+.309,wide);
    const P=(x,y)=>[u+x*b*.51,v+side*.234,y];
    for(const a of [-1,1]){
      rod(ledge,P(a*.89,13.42),P(a*.48,12.82),.15);
      rod(ledge,P(a*.48,12.82),P(0,12.62),.17);
    }
    block(ledge,u,v+side*.28,12.74,.46,.25,.64);
    if(side>0){
      for(let i=-3;i<=3;i++)block(stone,u+i*b/7,v+.29,5.22,.116,.18,.64);
      block(ledge,u,v+.33,5.78,b+.63,.55,.18);
    }
  }
}


function wings(f){
  const {block,face,rod,detailed}=f;
  const body=(u,v,w,d,y)=>{
    block(foot,u,v,-2.4,w+.59,d+.59,2.92);
    block(foot,u,v,.51,w+.13,d+.13,4.38);
    block(stone,u,v,4.85,w,d,y-4.85,3.28);
    for(const [lo,h,t,k] of [[.47,.25,.52,foot],[4.38,.21,.36,stone],[4.65,.28,.8,ledge],
      [5,.12,.32,reveal],[5.18,.15,.5,stone],[13.95,.23,.58,ledge],
      [y-.9,.18,.46,reveal],[y-.73,.29,.92,ledge],[y-.28,.28,1.15,stone]]){
      block(k,u,v,lo,w+t,d+t,h);
    }
  };
  for(const s of [-1,1]){
    const u=s*27.05;
    body(15.11*s,0,15.04,10.55,15.47);
    body(u,0,9.98,17.15,15.89);
    hip(f,s*15.13,0,15.6,11.12,15.91,18.21,7.24,.19);
    hip(f,u,0,10.39,17.72,16.04,18.3,.23,3.6);
    for(const side of [-1,1]){
      const v=side*8.58;
      for(let i=0;i<3;i++)clerestory(f,s*(10.41+4.61*i),side*5.28,side);
      for(let i=0;i<=3;i++){
        const x=s*(8.1+i*4.61);
        block(stone,x,side*5.37,5.19,.71,.47,8.67);
        block(ledge,x,side*5.41,13.52,1.09,.62,.39);
      }
      clerestory(f,u,v,side,true);
      for(const dx of [-1,1]){
        for(const x of [2.74,4.56]){
          block(stone,u+dx*x,v,5.14,.76,.62,9.76);
          block(ledge,u+dx*x,v,14.18,1.02,.82,.48);
        }
        rod(ledge,[u+dx*2.09,v+side*.41,11.92],[u,v+side*.41,12.79],.24);
        rod(ledge,[u+dx*4.57,v+side*.57,16.08],[u,v+side*.59,17.53],.29);
      }
      f.tri(stone,[u-4.6*side,v+side*.48,15.92],[u+4.6*side,v+side*.48,15.92],[u,v+side*.48,17.42]);
      if(detailed){
        for(let i=0;i<18;i++)block(crest,u-4.62+i*.544,v+side*.39,15.28,.21,.32,.35);
        for(let i=0;i<24;i++)block(crest,s*(8.61+i*.55),side*5.64,14.86,.18,.32,.31);
        for(let i=0;i<19;i++)block(stone,s*(8.25+i*.73),5.29,15.51,.195,.28,.67);
        block(stone,s*14.96,5.31,16.08,14.47,.42,.18);
      }
    }
    turret(f,s);
  }
  // Lower stair bay behind the main hall and its semicircular termination.
  block(foot,0,-14,-2.4,11.42,15.86,3.7);
  block(stone,0,-14,1.29,11.11,15.7,6.87);
  block(ledge,0,-14,7.9,11.66,15.75,.36);
  hip(f,0,-14.68,11.33,15.24,8.23,9.28,.22,5.9);
  f.pole(stone,0,-20.8,-1.8,8.3,5,4.95,18);
  f.pole(roof,0,-20.8,8.3,9.24,5.1,.2,18);
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const v=-11.37-3.86*i;
    const P=(k,y)=>[s*5.58,v+k,y];
    face(glass,P(-.68*s,2),P(.68*s,2),P(.68*s,6.9),P(-.68*s,6.9));
    rod(ledge,P(-.9,1.91),P(.9,1.91),.23);
    rod(iron,P(0,2),P(0,6.9),.069);
  }
}

function column(f,x,v,y,h){
  const {pole,face,block,detailed}=f;
  block(foot,x,v,y,1.12,1.12,.71);
  const a=y+.71,b=h-1.14;
  for(const [dz,H,r,R] of [[0,.13,.58,.58],[.13,.19,.54,.44],[.31,.12,.47,.46]]){
    pole(ledge,x,v,a+dz,a+dz+H,r,R,16);
  }
  if(detailed){
    // Entasis and shallow fluting. Keep a narrow arris between grooves.
    const n=18;
    const at=(i,k,y,r)=>{
      const angle=(i+k)*tau/n;
      return [x+Math.sin(angle)*r,v+Math.cos(angle)*r,y];
    };
    const profile=[[a+.41,.43],[a+1.92,.447],[b-.2,.37],[b,.41]];
    for(let j=1;j<profile.length;j++){
      const [lo,r]=profile[j-1],[hi,R]=profile[j];
      for(let i=0;i<n;i++)for(const [t,T,m,M] of [[0,.37,1,.952],[.37,.74,.952,1],[.74,1,1,1]]){
        face(stone,at(i,t,lo,r*m),at(i,T,lo,r*M),at(i,T,hi,R*M),at(i,t,hi,R*m),
          [(i+t)/n,lo*.31,(i+T)/n,hi*.31]);
      }
    }
  }else pole(stone,x,v,a+.41,b,.45,.405,14);
  pole(ledge,x,v,b,b+.14,.45,.45,16);
  pole(stone,x,v,b+.14,b+.74,.39,.637,16);
  if(detailed){
    acanthus(f,x,v,b);
    for(let k=0;k<10;k++){
      const t=tau*k/10,dx=Math.sin(t),dz=Math.cos(t);
      f.rod(ledge,[x+dx*.405,v+dz*.405,b+.16],[x+dx*.649,v+dz*.649,b+.684],.124);
    }
    for(const dx of [-.454,.454])for(const dz of [-.454,.454])
      pole(ledge,x+dx,v+dz,b+.61,b+.91,.154,.174,8);
  }
  block(ledge,x,v,b+.78,1.21,1.21,.2);
  block(stone,x,v,b+.97,1.32,1.32,.18);
}

function hall(f,tools){
  const {surface}=tools;
  const {pole,face,block,rod,xy,grade,base,detailed}=f;
  // The upper cylinder is recessed behind the portico. Straight stone
  // reveals below the dome leave a usable sheltered landing at street level.
  pole(stone,0,0,-2,15.85,8.22,8.22,detailed?32:16);
  pole(foot,0,0,-1.5,4.84,8.36,8.36,32);
  pole(ledge,0,0,4.84,5.13,8.51,8.51,32);
  const floor=2.44, soffit=13.47;
  const [cx,cz]=xy(0,0),[nx,nz]=xy(0,1);
  surface.rotunda={origin:f.pt(0,0,0),normal:[nx-cx,0,nz-cz]};
  const solids=surface.solids,previous=solids?.tag;
  const wall=(a,b,h,r=.12)=>solids?.as('wall').segment(...xy(...a),...xy(...b),r,h,base-1);
  block(reveal,0,6.88,0,10.87,2.85,soffit);
  wall([-5.36,8.36],[5.36,8.36],soffit);
  const front=12.83;
  for(const sign of [-1,1]){
    const x=sign*5.118;
    // Return the pilaster to the drum. The two pieces are keyed into
    // one another to close the triangular gap at an oblique viewing angle.
    block(stone,sign*5.115,6.59,-1.89,1.034,2.49,soffit+1.89);
    block(foot,sign*5.129,6.5,-1.72,1.193,2.59,6.58);
    for(const [y,h,w] of [[4.72,.31,1.39],[12.89,.24,1.155],[13.23,.27,1.41]]){
      block(ledge,sign*5.2,6.61,y,w,2.51,h);
    }
    block(stone,x,10.24,-1.95,.891,5.3,soffit+1.95);
    block(foot,x,10.24,-.14,1.03,5.4,floor+.32);
    wall([x,8.03],[x,13.04],soffit,.495);
    for(const k of [1.56,3.87]){
      column(f,sign*k,12.08,floor,soffit);
      solids?.as('wall').circle(...xy(sign*k,12.08),.53,soffit,base+floor-.23);
    }
    block(stone,sign*3.55,8.44,floor,2.49,.35,10.98);
    block(ledge,sign*2.19,8.507,floor,.536,.62,8.71);
    block(brass,sign*1.25,8.475,3,.19,.13,5.42);
    wall([sign*4.53,8.4],[sign*4.53,11.5],soffit,.141);
  }
  f.bay(0,8.389,floor+.07,3.99,8.05,1,33,52);
  for(const x of [-1.87,-.94,0,.94,1.87])block(iron,x,8.466,floor+.03,.122,.116,8.27);
  for(const y of [2.53,3.24,7.29,8.16,10.54])block(brass,0,8.496,y,4.02,.164,.13);
  for(const x of [-.176,.176])block(brass,x,8.583,3.32,.08,.143,1.09);
  for(const a of [-1,1])rod(ledge,[a*2.75,8.77,11.2],[0,8.81,12.34],.38);
  block(ledge,0,8.71,10.75,5.4,.672,.409);
  block(ledge,0,10.205,soffit,11.58,5.73,1.86);
  block(reveal,0,10.265,13.69,11.76,5.85,.146);
  block(ledge,0,10.403,15.25,12.46,6.21,.41);
  block(stone,0,10.384,15.65,11.41,5.64,1.047);
  block(ledge,0,10.384,16.63,11.76,5.97,.24);
  block(rib,0,10.384,16.86,11.71,5.97,.074);
  if(detailed){
    for(let i=0;i<24;i++)block(crest,(i-11.5)*.47,13.103,14.91,.24,.42,.42);
    for(let i=-3;i<=3;i++)block(crest,i*1.44,10.36,13.32,.212,5.61,.15);
    for(let i=0;i<4;i++)block(crest,0,8.62+1.36*i,13.26,10.43,.162,.15);
    for(const s of [-1,1]){
      const x=s*4.86;
      pole(stone,x,12.08,16.92,17.36,.33,.24,12);
      pole(ledge,x,12.08,17.35,17.94,.28,.502,12);
      pole(ledge,x,12.08,17.94,18.06,.575,.565,12);
    }
    // Dressed attic and shallow central tablet.
    for(const s of [-1,1]){
      rod(stone,[s*3.8,13.11,16.7],[s*1.02,13.11,17.48],.375);
      f.tri(ledge,[s*3.76,13.07,16.7],[s*.6,13.07,16.7],[s*.6,13.07,17.43]);
    }
    block(stone,0,13.096,15.72,1.88,.489,2.16);
    block(crest,0,13.41,15.95,1.59,.166,1.76);
    porticoCarving(f);
    // Recessed bronze doors, an open transom grille and a suspended light.
    for(const sign of [-1,1])for(const k of [.477,1.396]){
      const x=sign*k;
      block(brass,x,8.515,2.53,.859,.083,1.08);
      block(iron,x,8.584,2.687,.636,.071,.737);
      block(brass,x,8.633,2.775,.531,.064,.563);
      for(const side of [-1,1])block(brass,x+side*.33,8.541,3.585,.042,.055,3.62);
      for(const h of [3.626,6.862])block(brass,x,8.539,h,.744,.049,.07);
    }
    for(let j=-4;j<4;j++){
      const a=j*.457;
      for(const sign of [-1,1]){
        rod(brass,[a,8.561,9.261],[a+.2285,8.561,9.261+sign*1.049],.039);
        rod(brass,[a+.457,8.561,9.261],[a+.2285,8.561,9.261+sign*1.049],.039);
      }
    }
    pole(brass,0,10.365,11.286,13.321,.043,.043,8);
    pole(brass,0,10.365,11.156,11.36,.434,.131,12);
    pole('gl|#ffcf86',0,10.365,10.37,11.154,.257,.34,12);
    for(let i=0;i<6;i++){
      const a=tau*i/6;
      rod(brass,[.27*Math.sin(a),10.365+.27*Math.cos(a),10.36],
        [.358*Math.sin(a),10.365+.358*Math.cos(a),11.17],.043);
    }
    pole(brass,0,10.365,10.251,10.417,.099,.33,12);
  }
  const n=14,start=18.65,end=12.82,gap=(start-end)/n;
  const lowest=Math.min(grade(0,start)-base,.43),rise=(floor-lowest)/n;
  for(let i=0;i<n;i++){
    const depth=start-(i+.5)*gap,y=lowest+rise*(i+1);
    block(foot,0,depth,Math.min(lowest,-.98)-.47,9.162,gap+.003,y+.42-Math.min(lowest,-.98));
    block(cap,0,depth+.016,y-.069,9.23,gap+.041,.069,1.81);
  }
  block(foot,0,10.54,-1.42,11.13,4.58,floor+1.32);
  block(stone,0,10.584,floor-.115,9.21,4.535,.115);
  surface.addPlatform([[...xy(0,start),base+lowest],[...xy(0,end),base+floor]],9.17,'entrance');
  surface.addPlatform([[...xy(0,end+.02),base+floor],[...xy(0,8.26),base+floor]],9.32,'entrance');
  for(const s of [-1,1]){
    const x=5.087*s;
    block(foot,x,15.32,-1.74,1.29,5.87,3.55);
    block(stone,x,15.32,1.77,1.37,5.94,.28);
    block(foot,x,16.14,2,1.241,2.96,.42);
    block(cap,x,16.14,2.396,1.39,3.11,.147);
    wall([x,12.64],[x,18.17],5.32,.661);
  }
  bronzePair(f);
  if(solids)solids.as(previous);
  dome(f,0,true);
}

registerBuilder('museum-hyokeikan',(m,tools)=>{
  const f=frame(m,tools);
  wings(f);
  hall(f,tools);
});

