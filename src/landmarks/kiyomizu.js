// Kiyomizu-dera. Coordinates follow the south facade, in metres, with
// zero at the walkable deck. This is a timber structure on a slope: its
// elevation is sampled before building the hall, not flattened to a pad.
import {registerBuilder} from '../landmarks.js';
import {hillsideFloor} from './under-deck.js';
import {footprintAt} from './site.js';
import {gableRoof,templeRoof} from './pavilion.js';
import {frame} from './construction.js';
import {pair,local,lattice,shade,metal} from './temple-joinery.js';

const cedar='w|#6a4934',dark='w|#38281f',end='w|#b2926c',old='w|#76563d',rim='w|#947456';
const gold='c|#c29459',black='c|#26221d',back='w|#423226',stone='course|pearl';
const bark='port|cypress',board='port|boards',copper='u|#4b5147';
const atHeight=(pt,h)=>[pt[0],pt[1],pt[2]+h];

function tie(f,surface,x,z,u,v,h,base=0,r=.107,kind='wall'){
  surface.solids.as(kind).segment(...f.xy(x,z),...f.xy(u,v),r,h,f.base+base);
}

// The rounded upper slope and kicked eave are separate terms. A straight
// pyramid with curled corners misses the crown of the hinoki bark roof.
export function hipBark(f,w,d,ridge,lo,hi,lift,rich=true) {
  const rise=hi-lo,edge=Math.min(.52,.042*rise+.081);
  const {block,rod,face}=f;
  const y=(t,r)=>hi-rise*t*(1.316-.316*t)+
    lift*(Math.pow(Math.abs(2*r-1),3.2)*t*t+.22*(1-t)*Math.pow(Math.abs(2*r-1),2));
  const scale=Math.min(1,d/15),N=f.detailed&&rich?24:10;
  for(let side=0;side<4;side++){
    const wide=!(side%2),L=wide?w:d,sign=side<2?1:-1;
    const pt=(t,r)=>{
      const X=(ridge+(w-ridge)*t)*.5,Z=d*t*.5,a=2*r-1;
      return [sign*(wide?a*X:X),sign*(wide?Z:-a*Z),y(t,wide?r:(side===1?1:0))-
        (wide?0:lift*t*t*(1-Math.pow(Math.abs(a),3.2)))];
    };
    const steps=rich?13:6;
    for(let i=0;i<N;i++){
      const r=i/N,q=(i+1)/N,uv=(r,t)=>(r-.5)*(wide?ridge+(w-ridge)*t:d*t);
      for(let j=1;j<=steps;j++){
        const t=j/steps,k=(j-1)/steps;
        const A=pt(t,r),B=pt(t,q),C=pt(k,q),D=pt(k,r);
        const U=uv(r,t)/3.7,V=uv(q,t)/3.7;
        const colour=.75+.218*Math.sin(t*2.74)+.041*Math.cos(17*r+side*7);
        if(!wide&&j===1)f.tri(bark,A,B,C);
        else face(bark,A,B,C,D,[U,t*d*.32,V,k*d*.32],[colour,colour,colour+.018,colour+.018]);
        if(t>.64)face(dark,...[B,A,D,C].map(v=>atHeight(v,-edge)));
      }
      const a=pt(1,r),b=pt(1,q);
      face(cedar,a,b,atHeight(b,-edge),atHeight(a,-edge),[r*L*.61,0,q*L*.61,edge]);
      for(const [k,height,size] of [[black,.008,.087],[old,-edge,.103],[end,-edge+.09,.045]]){
        rod(k,atHeight(a,height*scale),atHeight(b,height*scale),size*scale);
      }
      if(f.detailed&&rich)for(let t=1;t<4;t++){
        const dh=-edge*t*.208;
        rod(t===2?end:dark,atHeight(a,dh),atHeight(b,dh),.025);
      }
    }
    // Each hip closes the adjacent pair of surfaces with a narrow dark cap.
    for(let j=0;j<steps;j++)rod(dark,pt(j/steps,0),pt((j+1)/steps,0),.114*scale);
    const beams=Math.ceil(L/(f.detailed?.46:.81));
    for(let i=0;i<=beams;i++){
      const r=i/beams,at=(t,h)=>atHeight(pt(t,r),h-edge),tip=at(.975,-.107);
      rod(old,at(.79,-.14),tip,.144*scale);
      block(rim,tip[0],tip[1],tip[2]-.085*scale,.151*scale,.15*scale,.149*scale);
    }
  }
  for(let n=0;n<16;n++){
    const a=n/16,b=(n+1)/16;
    for(const [k,h,t] of [[dark,.04,.58],[old,.31,.28],[copper,.516,.145]]) {
      rod(k,[(a-.5)*ridge,0,y(0,a)+h*scale],[(b-.5)*ridge,0,y(0,b)+h*scale],t*scale);
    }
  }
  for(const s of pair){
    const x=s*(ridge*.5+.05),h=y(0,1);
    block(copper,x,0,h-.05*scale,.24*scale,.82*scale,.68*scale);
    rod(copper,[x,0,h+.37*scale],[x+s*.248*scale,0,h+.79*scale],.15*scale);
    f.pole(metal,x,0,h+.58*scale,h+.86*scale,.151*scale,.071*scale,8);
  }
}

// Coarse stage joists. Place supports and through-ties down to each
// measured ground level; a stepped terrain must never leave hanging posts.
function supports(f,surface,xs,zs,r,main){
  const mins=[];
  for(const [i,x] of xs.entries()){
    mins[i]=[];
    for(const [j,z] of zs.entries()){
      const bottom=f.grade(x,z)-f.base;
      mins[i][j]=bottom;
      if(bottom>-.71)continue;
      const foot=r*2.76;
      f.block(stone,x,z,bottom-.79,foot,foot,.96);
      f.block('g|#8c8980',x,z,bottom+.12,foot*.92,foot*.92,.18);
      const wood=['w|#685746','w|#776452','w|#6f5742','w|#574636'][(3*i+j)%4];
      const wet=main&&f.detailed&&bottom<-2.4?Math.min(1.24,.92+.38*Math.sin(i*27+j*4)):0;
      if(wet)f.pole('w|#483f34',x,z,bottom+.24,bottom+.24+wet,r*1.121,r*1.07,14,0,false,false);
      f.pole(wood,x,z,bottom+.24+wet,-.31,r*1.07,r,f.detailed?14:9,0,false,false);
      surface.solids.as('post').circle(...f.xy(x,z),r+.055,-.29-bottom,bottom+f.base);
      f.block(cedar,x,z,-.81,1.02,.89,.34);
      f.block(end,x,z,-.62,1.36,.76,.21);
      f.block(old,x,z,-.44,.97,1.23,.22);
      if(f.detailed){
        f.pole(dark,x,z,bottom+.28,bottom+.36,r*1.086,r*1.084,12);
        f.pole(dark,x,z,-.914,-.83,r*1.06,r*1.06,12);
      }
    }
  }
  const begin=xs[0],last=xs.at(-1),near=zs[0],far=zs.at(-1);
  for(const z of zs)f.block(old,(begin+last)*.5,z,-.58,last-begin+1.28,.4,.37);
  for(const x of xs)f.block(cedar,x,(near+far)*.5,-.394,.33,far-near+1.24,.23);
  // The cross ties at alternate elevations pass through the columns.
  for(let h=-1.51;h>Math.min(...mins.flat())+.45;h-=main?2.375:2.61){
    for(let j=0;j<zs.length;j++){
      for(let i=1;i<xs.length;i++){
        if(Math.min(mins[i][j],mins[i-1][j])>h)continue;
        f.block(i%2?cedar:old,(xs[i]+xs[i-1])*.5,zs[j],h,xs[i]-xs[i-1]+.01,main?.211:.174,main?.361:.29);
      }
    }
    for(let i=0;i<xs.length;i++){
      for(let j=1;j<zs.length;j++){
        if(Math.min(mins[i][j],mins[i][j-1])>h-.42)continue;
        f.block(cedar,xs[i],(zs[j]+zs[j-1])*.5,h-.38,.19,zs[j]-zs[j-1]+.015,.261);
      }
      if(h-.36>mins[i].at(-1)){
        f.block(old,xs[i],far+.25,h-.38,.20,1.013,.29);
        f.block(rim,xs[i],far+.761,h-.37,.188,.022,.273);
        if(f.detailed){
          f.block(dark,xs[i],far+.48,h-.49,.31,.081,.46);
          f.block(end,xs[i],far+.502,h-.479,.207,.114,.362);
          f.block(cedar,xs[i],far+.729,h-.276,.26,.085,.068);
        }
      }
      if(i&&i<xs.length-1)continue;
      for(let j=0;j<zs.length;j++){
        if(h<mins[i][j])continue;
        const s=i?1:-1;
        f.block(old,xs[i]+s*.32,zs[j],h,.925,.18,.29);
        f.block(end,xs[i]+s*.791,zs[j],h,.024,.168,.275);
      }
    }
  }
}

function floorBoards(f,surface,x,z,w,d,main=false){

  f.block(shade,x,z,-.243,w,d,.231);
  const n=main?41:Math.ceil(d/.295),p=main?10:Math.ceil(w/3.6);
  for(let j=0;j<n;j++)for(let i=0;i<p;i++){
    const a=x+(i/p-.5)*w+.004,b=a+w/p-.008,c=z+(.5-j/n)*d-.004,e=c-d/n+.008;
    const u=(i*29+j*11)%31*.098,v=(i*3+j*17)%29*.046;
    const shade=.924+.068*Math.sin(i*87+j*5);
    f.face(board,[a,c,0],[b,c,0],[b,e,0],[a,e,0],
      [u,v,u+(b-a)*.33,v+.13],[shade,shade,shade,shade]);
  }
  for(const s of pair) {
    f.block(old,x,z+s*(d/2-.042),-.31,w,.115,.22);
    f.block(cedar,x+s*(w/2-.06),z,-.31,.13,d,.208);
  }
}

function balustrade(f,surface,l,r,v,posts){
  const n=posts??Math.max(1,Math.round((r-l)/2.94)),L=r-l;
  tie(f,surface,l,v,r,v,1.21,-.1,.099,'bridge_rail');
  for(const [k,h,d] of [[old,.18,.139],[cedar,.506,.091],[rim,.944,.141]]){
    f.block(k,(l+r)/2,v,h,L+.08,d,d*.83);
  }
  for(let i=0;i<=n;i++){
    const x=l+L*i/n,cap=(i===0||i===n||i%2===0);
    f.block(old,x,v,-.19,.153,.16,1.29);
    f.block(end,x,v,.08,.234,.207,.11);
    f.block(dark,x,v,.834,.244,.19,.045);
    if(!cap)continue;
    f.pole(copper,x,v,1.042,1.157,.149,.128,10);
    f.pole(copper,x,v,1.157,1.284,.116,.181,10);
    f.pole(metal,x,v,1.284,1.39,.181,.06,10);
    f.pole(copper,x,v,1.39,1.46,.06,.009,8);
  }
}


// Horizontal in members, vertical in screens. Keep the joinery behind
// the front posts so that a walk under the eaves reveals real parallax.
function facade(f,surface,len,v,bays,front=false){
  const step=len/bays;
  for(let i=0;i<=bays;i++){
    const x=-len/2+i*step,foot=Math.min(-.11,f.grade(x,v)-f.base-.13);
    f.pole(i%3?cedar:old,x,v,foot,8.18,.348,.303,14);
    f.pole(black,x,v,.13,.294,.368,.355,14);
    f.block(cedar,x,v,6.18,.96,.82,.35);
    for(let k=0;k<3;k++){
      f.block(k===1?old:cedar,x,v+k*.39,6.55+k*.42,1.16+.254*k,.52,.27);
      f.block(old,x,v+k*.39+.34,6.81+k*.42,.39,1.33,.235);
      f.block(rim,x,v+k*.39+1.015,6.829+k*.42,.365,.026,.19);
    }
    if(!i) continue;
    const u=x-step/2;
    f.block(i%3?'p|#c69861':'p|#bf9158',u,v-.079,4.38,step+.02,.24,3.78);
    f.block(front?'w|#916845':back,u,v-.18,.012,step+.02,.196,4.5);
    const mid=front&&Math.abs(u)<step*.6;
    if(mid){
      const h=4.021;
      f.block('c|#15110e',u,v-.012,.007,step-.425,.07,h);
      for(const s of pair){
        f.block(cedar,u+s*(step*.5-.57),v+.024,.06,.66,.14,h);
        for(let k=0;k<3;k++)f.block(rim,u+s*(step*.5-.57),v+.101,.6+1.27*k,.636,.033,.109);
        f.pole('gl|#e3a34d',u+s*.48,v+.049,1.23,1.66,.069,.071,9);
        f.pole(black,u+s*.48,v+.04,.07,1.23,.052,.041,9);
      }
    }else {
      const w=step*.5-.384;
      for(const s of pair){
        const a=u+s*(w*.5+.055);
        lattice(f,a,v+.026,.55,w,3.64,{bars:f.detailed?10:5,rows:f.detailed?13:6,k:front?rim:old,stock:.051});
        f.block(cedar,a,v+.03,.12,w,.186,.412);
        for(const k of [1.12,2.98])f.block(cedar,a,v+.055,k,w,.09,.092);
        if(front)f.block(metal,u+s*.099,v+.127,1.37,.094,.064,.305);
      }
    }
    if(f.detailed)lattice(f,u,v+.105,5.01,step-.93,.86,{rows:2,bars:12,k:dark,stock:.068});
  }
  for(const h of [.02,4.19,4.63,5.92,7.24])f.block(h<4.7?cedar:old,0,v+.057,h,len+.68,.45,.285);
  tie(f,surface,-len/2,v+.065,len/2,v+.065,10,-1,.215);
}

function canopy(f,width,start,endZ,h,rise,n) {
  const step=width/n,y=(v,p)=>h+rise*(1-p)+.31*Math.pow(2*Math.abs(v)/width,3.2);
  const pt=(x,r,offset=0)=>[x,start+r*(endZ-start),y(x,r)+offset];
  for(let i=0;i<n;i++){
    const a=-width/2+step*i,b=a+step;
    f.face(bark,pt(a,1),pt(b,1),pt(b,0),pt(a,0),[a*.4,0,b*.4,1.74]);
    f.face(dark,pt(a,0,-.24),pt(b,0,-.24),pt(b,1,-.24),pt(a,1,-.24));
    f.face(old,pt(a,1),pt(b,1),pt(b,1,-.247),pt(a,1,-.247));
    f.rod(dark,pt(a,1,.024),pt(b,1,.024),.074);
    f.rod(cedar,pt(a,1,-.268),pt(b,1,-.268),.126);
    f.rod(copper,pt(a,1,.013),pt(a,0,.014),.044);
    const x=(a+b)*.5;
    f.rod(old,pt(x,.93,-.314),pt(x,.075,-.317),.133);
    f.block(rim,x,endZ-.072*(endZ-start),y(x,.929)-.4,.131,.064,.125);
  }
}

function hall(f,ctx,m){
  const {surface}=ctx;
  const half=16.17,front=9.95,backV=-13.74;
  // The enclosed core must reject entries from the rear and from below.
  f.block(back,0,(front+backV)*.5,-2.5,half*2-.16,front-backV-.135,2.54);
  f.block(dark,0,-1.9,7.91,32.63,24.1,1.81);
  const pit=front-backV;
  for(const s of pair){
    facade(local(f,s*half,(front+backV)*.5,0,-s),surface,pit,0,m.depthBays);
    tie(f,surface,s*half,backV,s*half,front,26,-16,.29);
  }
  facade(f,surface,2*half,front,m.bays,true);
  facade(local(f,0,backV,0,2),surface,2*half,0,m.bays);
  for(const v of [front,backV])tie(f,surface,-half,v,half,v,26,-16,.32);
  for(const s of pair){
    const side=local(f,s*half,-1.35,0,-s);
    canopy(side,28.43,-.16,4.99,4.17,1.88,38);
    for(let i=0;i<=m.depthBays;i++){
      const x=(i/m.depthBays-.5)*26.11,z=3.44;
      const grade=side.grade(x,z)-f.base;
      side.pole(cedar,x,z,Math.min(-.35,grade-.21),4.86,.219,.207,11);
      side.block(old,x,z,3.94,.772,.68,.23);
      side.block(rim,x,z,4.17,.48,.71,.211);
      if(grade<4.56)surface.solids.as('post').circle(...side.xy(x,z),.213,4.86-grade,f.base+grade);
    }
    side.block(old,0,3.44,3.793,28,.393,.26);
  }
  canopy(local(f,0,-13.35,0,2),41.4,-.21,4.74,4.22,1.85,43);
  canopy(f,42.1,9.57,16.29,4.29,1.87,49);
  for(let i=0;i<=m.bays;i++){
    const x=(i/m.bays-.5)*2*half;
    const y=3.78+.284*Math.pow(Math.abs(x)/half,2.8);
    f.pole(i%3?old:cedar,x,14.04,-.38,y+.63,.247,.217,14);
    f.block(cedar,x,14.04,y-.226,.71,.63,.31);
    f.block(old,x,14.04,y+.071,1.2,.47,.261);
    f.block(cedar,x,14.52,y+.29,.307,1.96,.227);
    f.block(end,x,15.51,y+.309,.269,.051,.177);
    f.block(dark,x,14.04,.082,.49,.49,.15);
    surface.solids.as('post').circle(...f.xy(x,14.04),.246,4.89,f.base-.24);
  }
  f.block(cedar,0,14.04,3.558,36.22,.354,.336);
  f.block(old,0,14.04,4.046,36.68,.54,.25);
  f.block(dark,0,13.97,4.297,36.77,.45,.103);
  // The front wings have open sides and a lower protective roof.
  for(const s of pair){
    const wing=local(f,s*14.25,16.87);
    hipBark(wing,11.36,7.88,5.3,3.52,5.12,.402,false);
    for(const i of pair){
      const x=i*4.15;
      wing.pole(old,x,2.37,-.29,3.86,.22,.197,12);
      wing.block(cedar,x,2.37,3.04,.79,.52,.18);
      wing.block(end,x,2.51,3.23,.55,.68,.17);
      wing.rod(cedar,[x,2.37,2.94],[x-i*.94,2.37,3.453],.145);
      surface.solids.as('post').circle(...wing.xy(x,2.37),.228,4.2,f.base-.28);
    }
    wing.block(old,0,2.37,3.448,9.59,.28,.24);
  }
  hipBark(local(f,0,-1.8),42.6,32.4,18.33,8.32,m.height-1.197,1.414);
}

// A narrow passage continues west through Todoroki-mon. The map shows
// these as two extra roofs. Only model a passage or gate if its own plan
// also matches. The whole deck shares one datum; joins are kept within
// a single rectangle wherever an uninterrupted floor is visible.
function approaches(f,ctx,m){
  const {surface}=ctx;
  const annex=part=>{
    const q=footprintAt(ctx.scene,ctx.info,part);
    if(!q||ctx.taken?.has(q.i)||q.b.rings[0].some(([x,z])=>Math.max(Math.abs(x),Math.abs(z))>ctx.scene.size/2-.1))return false;
    ctx.replace(q);
    return true;
  };
  const passage=annex(m.shelters[1]),gate=annex(m.shelters[2]);
  function deck(x,z,u,v,width,lo=0,hi=lo){
    surface.addPlatform([[...f.xy(x,z),f.base+lo],[...f.xy(u,v),f.base+hi]],width,'butai');
  }
  // Underlying collision is continuous even at the T joints. In
  // particular do not rasterise the 3 separate strips of front boards.
  deck(-19.25,14.73,19.25,14.73,10.29);
  deck(0,18.87,0,25.48,17.98);

  for(const s of pair){
    const x=s*17.775;
    floorBoards(f,surface,x,3.02,2.95,13.153);
    deck(x,-3.49,x,11.02,3.28);
    supports(f,surface,[x-.97,x+.97],[-2.99,2.04,6.1,9.46],.207,false);
    const side=local(f,s*19.09,0,0,1);
    if(s===1)balustrade(side,surface,.002,9.95,0,4);
    else {
      balustrade(side,surface,-3.48,1.12,0,2);
      balustrade(side,surface,4.51,9.95,0,2);
    }
    balustrade(f,surface,x-1.34,x+1.34,-3.412,1);
  }
  // End at terrain elevation beyond the roof. Walk surfaces follow the
  // continuous gradient while individual visible boards have short risers.
  function way(f,b,level,roof=false){
    const a=0,v=0;
    const x0=Math.min(a,b),x1=Math.max(a,b),n=Math.max(5,Math.ceil((x1-x0)/.331));
    const width=3.36,run=x1-x0,sign=Math.sign(b-a);
    const y=x=>level*Math.min(1,Math.max(0,(x-a)/(b-a)));
    // The short overlap has the same datum as the landing.
    surface.addPlatform([[...f.xy(-sign*.83,v),f.base],[...f.xy(a,v),f.base],
      [...f.xy(b,v),f.base+level]],width,'butai');
    for(let i=0;i<n;i++){
      const x=x0+(i+.5)*run/n,h=y(x);
      f.block(i%4?old:rim,x,v,h-.225,run/n-.009,width,.226);
      f.block(dark,x,v,h-.327,run/n+.005,width-.03,.199);
    }
    for(const side of pair){
      const z=v+side*(width*.5-.081);
      for(const h of [.13,.47,.928])f.rod(h>.6?rim:cedar,[x0,z,y(x0)+h],[x1,z,y(x1)+h],.114);
      f.rod(cedar,[x0,z,y(x0)-.26],[x1,z,y(x1)-.26],.284);
      const count=Math.max(2,Math.ceil(run/3.318));
      for(let j=0;j<=count;j++){
        const x=x0+j*run/count,foot=f.grade(x,z)-f.base;
        const top=roof&&j<count?3.35:y(x)+1.015;
        if(foot<top-.12){
          f.pole(old,x,z,Math.min(foot-.16,y(x)-.28),top,.132,.106,10);
          if(foot<y(x)-.28)f.block(stone,x,z,foot-.47,.481,.438,.65);
        }
      }
      tie(f,surface,x0,z,x1,z,Math.abs(level)+1.22,Math.min(level,0)-.1,.09,'bridge_rail');
      if(roof)f.block(cedar,(x0+x1)*.5,z,3.05,run,.236,.277);
    }
    if(roof){
      const sub=local(f,(x0+x1)*.5,v);
      for(const s of pair)canopy(local(sub,0,0,0,s===1?0:2),run+.37,-.05,2.82,3.11,1.327,Math.ceil(run/.615));
      sub.block(black,0,0,4.357,run+.59,.39,.23);
    }
  }
  // The west gallery is skewed relative to the hall. The gate centre
  // and the side opening are about two metres apart in the v direction.
  const westEnd=passage?-45.235:-24.1,dx=westEnd+19.235;
  const angle=Math.atan2(2.79-.87,26),[x,z]=f.xy(-19.235,2.79);
  const west=frame({facing:m.facing+angle*180/Math.PI},{...ctx,site:{x,z}},f.base);
  const reach=dx/Math.cos(angle);
  way(west,reach,west.grade(reach,0)-f.base,passage);
  way(local(f,19.235,-1.73),25.76-19.235,f.grade(25.76,-1.73)-f.base);

  if(passage){
    (surface.viewpoints||=[]).push({owner:m.id,id:'kiyomizu-west-gallery',
      name:'清水寺 西の回廊',names:['清水寺 西の回廊','Kiyomizu-dera west gallery'],
      x:ctx.site.x,z:ctx.site.z,facing:m.facing,height:4.54,
      entryDeck:'butai',view:[-41.12,1.18,-19.24,2.79],approachPath:7});
  }
  if(gate){
    const x=-49.83,z=.536,grade=f.grade(x,z)-f.base,g=local(f,x,z,grade,1);
    for(const u of [-4.38,-1.615,1.615,4.38]){
      for(const v of [-2.18,0,2.18]){
        const lo=g.grade(u,v)-g.base;
        g.block(stone,u,v,lo-.45,.785,.785,.625);
        g.pole(cedar,u,v,lo+.17,3.81,.253,.215,12);
        g.block(old,u,v,3.394,.942,.642,.2);
        g.block(cedar,u,v,3.597,.564,1.104,.253);
        surface.solids.as('post').circle(...g.xy(u,v),.263,4.1,g.base+lo);
      }
    }
    for(const s of pair){
      const x=s*3.017;
      lattice(g,x,.034,.434,2.16,2.59,{bars:11,rows:4,stock:.09,k:cedar});
      g.block(old,x,0,.081,2.406,.237,.434);
      tie(g,surface,x-1.241,0,x+1.241,0,4.04,-.2);
      g.block(old,0,s*2.17,3.22,9.832,.245,.33);
    }
    g.block(old,0,0,3.097,9.44,.29,.492);
    gableRoof(ctx.batch,g.pt,{hw:5.412,hd:4.349,wall:4.38,wd:2.24,
      yTop:6.219,yEave:3.99,roofKey:'r|kawara|#444950',fascia:dark,soffit:back,plaster:'p|#d0bc97',wood:old,rafter:rim});
  }
}

registerBuilder('cliff-hall',(m,ctx)=>{
  const {site,surface}=ctx;
  // Tie the hall to the plateau at the back of the veranda. The actual
  // local relief controls the drop, including flat maps with no DEM.
  const a=m.facing*Math.PI/180,xy=(u,v)=>[site.x-u*Math.cos(a)+v*Math.sin(a),site.z-u*Math.sin(a)-v*Math.cos(a)];
  let ground=-Infinity;
  for(let u=-19;u<=19;u+=1.9)for(const v of [10.4,11.65,13,14.8,17]){
    ground=Math.max(ground,surface.heightAt(...xy(u,v)));
  }
  const f=frame(m,ctx,ground+.29);
  for(const q of site.parts||[])ctx.replace(q);
  const tag=surface.solids.tag;
  const start=14.96,w=m.stage.width,z2=start+m.stage.reach;
  floorBoards(f,surface,0,start+m.stage.reach/2,w,m.stage.reach,true);
  floorBoards(f,surface,0,12.28,38.52,5.37);
  for(const s of pair){
    floorBoards(f,surface,14.13*s,17.41,10.26,4.9);
    supports(f,surface,[-4.78,0,4.78].map(x=>14.13*s+x),[11.15,14.07,18.87],.259,false);
    balustrade(f,surface,s===1?9.26:-19.14,s===1?19.14:-9.26,19.66,4);
    balustrade(local(f,19.079*s,0,0,1),surface,9.65,19.68,0,4);
    balustrade(local(f,s*8.842,0,0,1),surface,19.66,z2-.153,0,2);
  }
  const columnX=Array.from({length:6},(_,i)=>(i-2.5)*3.244);
  supports(f,surface,columnX,[start+.38,start+4.77,z2-.848],.397,true);
  supports(f,surface,[-7.14,-3.57,0,3.57,7.14],[10.31,13.67],.25,false);
  balustrade(f,surface,-8.841,8.841,z2-.15,6);
  approaches(f,ctx,m);
  hall(f,ctx,m);
  hillsideFloor(f,surface,-19.2,19.2,9.2,25.6);
  const clear=surface.landmarkWalk;
  surface.landmarkWalk=(x,z)=>surface.decks[surface.deck.at(x,z)-1]?.kind==='butai'||!!clear?.(x,z);
  surface.solids.as(tag);
});

// Two volumes above the main hall, aligned with the step in the mapped
// office. Keep current measured/user geometry if it conflicts with LOD1.
registerBuilder('precinct-office',(m,ctx)=>{
  const {anchor}=ctx.site,b=anchor?.b;
  if(!b || b.style?.kind || b.style?.height || b.style?.roofShape || b.roofPlanes ||
     b.minHeight || b.roofOnly || b.style?.wall || b.style?.roof ||
     (b.osmWay&&b.osmWay!==m.way) || (b.known&&Math.abs(b.height-m.height)>.61)||
     ((b.mappedFields?.includes('levels')||b.levelsSource)&&b.levels>2))return false;
  const f=frame(m,ctx);
  const wing=(u,v,w,d,top)=>{
    const g=local(f,u,v),y=top-Math.min(1.67,.245*d+.195),x=w*.5,z=d*.5;
    g.block(stone,0,0,-3.84,w-1.07,d-1.09,4.219);
    g.block('p|#d3ccb6',0,0,.34,w-1.14,d-1.21,y-.26);
    for(let side=0;side<4;side++){
      const wall=local(g,0,0,0,side),a=(side%2?z:x)-.573,b=(side%2?x:z)-.565;
      const n=Math.max(2,Math.round(a/1.367)),step=2*a/n;
      for(const j of [.38,.948,y-.34,y-.087])wall.block(old,0,b,j,2*a+.18,.167,.103);
      for(let i=0;i<=n;i++){
        const x=step*i-a;
        wall.block(cedar,x,b,.372,.118,.213,y-.34);
        if(i<n&&i%3!==1){
          const c=x+step*.5;
          wall.block('c|#373832',c,b+.054,1.02,step-.18,.09,y-1.45);
          for(const t of [-.25,0,.25])wall.block(cedar,c+step*t,b+.121,1.02,.057,.074,y-1.39);
        }
      }
    }
    templeRoof(ctx.batch,g.pt,{iw:x-z+.29,id:.06,yTop:top-.126,ow:x,od:z,yEave:y,
      roofKey:'r|kawara|#565857',fascia:back,soffit:cedar,hip:metal,lift:.132,thick:.173,tiles:false});
    g.block(metal,0,0,top-.181,(x-z)*2+.837,.32,.177);
  };
  wing(3.992,3.357,12.222,5.611,m.surveys[0].measuredHeight);
  wing(-4.317,-2.334,11.51,7.589,m.surveys[1].measuredHeight);
});
