// Exposed boardwalks and roofed galleries. All dimensions are local metres.
// The same centre line supplies the geometry, the walking surface and
// the end points of the rails. No screen-space geometry is used.
import {frame} from './construction.js';
import {local,pair,roof} from './temple-joinery.js';

export const vermilion='port|vermilion';
export const oldRed='v|#953b25';
export const under='w|#4b3427';
export const ink='c|#2e2722';
export const bark='port|bark';
export const bronze='u|#3e5649';
const deck='port|boards', iron='u|#353931', polished='c|#968258', sun='c|#f2e1bc';
const pin='c|#514433';

export function landing(f,surface,x,z,w,d,{along=false,y=0,piers=true,spacing=.301,light=false}={}){
  const a=local(f,x,z,y,along?1:0);
  const L=along?d:w,D=along?w:d;
  surface.addPlatform([[-L/2,0],[L/2,0]].map(([u,v])=>[...a.xy(u,v),a.base]),D,'gallery');
  // Shadows through a 1 cm joint are supplied by the recessed edge.
  // One board is one quadrilateral, so there are no polygons per nail at distance.
  a.block(ink,0,0,-.19,L,D,.175);
  const count=Math.max(1,Math.round(L/spacing)),pitch=L/count;
  for(let i=0;i<count;i++){
    const u=i*pitch-L/2+.005,z=u+pitch-.01;
    const tex=(i*7%13)*.162+Math.abs(x*.07), shade=.915+.071*Math.sin(3.3*i+x*.3+z*.4);
    const yy=.0014*(Math.sin(i*3.09+z)+.84);
    a.face(deck,[u,D/2,yy],[z,D/2,yy],[z,-D/2,yy],[u,-D/2,yy],
      [tex,.121*(i%5),tex+pitch*.75,D*.32+.121*(i%5)],[shade,shade,shade,shade]);
    if(f.detailed&&D<6.4&&!light&&i%2===0)for(const side of pair){
      const v=side*(D*.5-.27);
      a.face(pin,[u+.08,v,.005],[u+.099,v,.005],[u+.099,v+.019,.005],[u+.08,v+.019,.005]);
    }
  }
  const edge=light?under:'w|#74583e';
  for(const side of pair){
    a.block(edge,0,side*(D/2-.046),-.285,L+.04,.12,.176);
    a.block(edge,side*(L/2-.033),0,-.218,.097,D,.154);
  }
  if(!piers)return;
  const n=Math.max(1,Math.ceil(L/3.4)),m=Math.max(1,Math.ceil(D/4.1));
  const row=i=>(D-.88)*(i/m-.5);
  for(let j=0;j<=m;j++)a.block(under,0,row(j),-.462,L,.214,.196);
  for(let i=0;i<=n;i++){
    const u=(L-.84)*(i/n-.5);
    a.block('w|#65503c',u,0,-.306,.17,D-.14,.14);
    for(let j=0;j<=m;j++){
      const v=row(j);
      a.pole('w|#584637',u,v,-2.77,-.436,.186,.146,8);
      a.pole('w|#34332b',u,v,-2.78,-1.32+Math.sin(27*i+3*j)*.09,.194,.176,8);
      if(f.detailed)a.block(iron,u,v,-.61,.301,.3,.067);
    }
  }
}

export function bronzeLamp(f,x,z,top,size=.9,lit=false){
  const h=size,light=lit?'port|lantern':'c|#d1bd92';
  const body=top-.42*h;
  f.pole(iron,x,z,body+.14*h,top,.014*h,.014*h,6);
  f.pole(bronze,x,z,body+.115*h,body+.204*h,.075*h,.03*h,8);
  f.pole(bronze,x,z,body-.01*h,body+.134*h,.26*h,.066*h,8);
  f.pole(iron,x,z,body-.034*h,body-.011*h,.29*h,.276*h,8);
  f.pole(light,x,z,body-.316*h,body-.03*h,.156*h,.158*h,6);
  for(let j=0;j<6;j++){
    const a=Math.PI*j/3;
    f.block(bronze,x+.152*h*Math.cos(a),z+.152*h*Math.sin(a),body-.33*h,.021*h,.022*h,.315*h);
  }
  f.pole(bronze,x,z,body-.34*h,body-.308*h,.235*h,.24*h,8);
  f.pole(iron,x,z,body-.444*h,body-.338*h,.045*h,.181*h,8);
  f.pole(polished,x,z,body-.52*h,body-.44*h,.019*h,.046*h,6);
}

export function fence(f,surface,l,r,z,h=.84,{foot=0,stop=true,gilt=false,span=2.38}={}){
  if(r-l<.04)return;
  const m=(l+r)*.5,N=Math.max(1,Math.round((r-l)/span));
  // A landing on the road raster below a tidal deck would put the
  // character in the water. Guard the whole jump arc at the perimeter,
  // keeping the actual timber rail at its original height.
  if(stop)surface.solids.as('bridge_rail').segment(...f.xy(l,z),...f.xy(r,z),.07,Math.max(1.47,h+.112),f.base+foot);
  for(const [y,w,d,k] of [[.17,.095,.072,oldRed],[.49,.081,.058,vermilion],[.88,.122,.104,vermilion]])
    f.block(k,m,z,foot+h*y,r-l+.075,w,d);
  for(let j=0;j<=N;j++){
    const u=l+(r-l)*j/N;
    const last=j===0||j===N||gilt;
    const post=last?.152:.101;
    f.block(vermilion,u,z,foot,post,post,h*(last?1.18:.89));
    f.block(iron,u,z,foot-.025,post+.02,post+.02,.098);
    if(!last)continue;
    f.pole(bronze,u,z,foot+h*1.18,foot+h*1.18+.084,.117,.091,8);
    f.pole(gilt?polished:iron,u,z,foot+h*1.18+.084,foot+h*1.18+.21,.089,.015,8);
  }
}

export function quayFrame(ctx,u0,v0,u1,v1){
  const {f,m,tools}=ctx,[x,z]=f.xy((u0+u1)/2,(v0+v1)/2);
  return frame({facing:m.facing+Math.atan2(v1-v0,u1-u0)*180/Math.PI},{...tools,site:{x,z}},f.base);
}

export function gallery(ctx,points,openings=[],tag=''){
  const {surface,batch,lit}=ctx;
  const width=4,half=width/2;
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1],[x,z]=points[i],L=Math.hypot(x-a,z-b),l=L/2;
    const f=quayFrame(ctx,a,b,x,z);
    const bays=Math.max(1,Math.round(L/2.424)),pitch=L/bays;
    // Cover the corner of the previous span. The slight level change is
    // below foot clearance and keeps the two end boards from coinciding.
    const H=3.57,Y=-.007*(i%3),pos=j=>-l+j*pitch;
    const offset=i===1?0:half-.05;
    landing(f,surface,-offset/2,0,L+offset,width,{y:Y,spacing:(L+offset)/(8*bays+Math.round(offset/.303))});
    const cut=(u,sign)=>openings.some(([p,side,from,to])=>p===i&&(!side||side===sign)&&u+l>=from&&u+l<=to);
    for(const side of pair){
      const v=side*1.789;
      f.block(under,0,v,H-.21,L+.5,.227,.12);
      f.block(vermilion,0,v,H-.086,L+.48,.236,.19);
      f.block('w|#97482b',0,side*2.746,H+.045,L+.8,.121,.181);
      for(let j=0;j<=bays;j++){
        const u=pos(j);
        // Elbows and adjoining platforms have a genuinely open centre.
        if((i>1&&j===0)||(i+1<points.length&&j===bays))continue;
        if(!cut(u,side)){
          f.block(vermilion,u,v,Y,.219,.219,H);
          f.block(iron,u,v,Y-.06,.25,.25,.318);
          f.block('c|#725742',u,v,Y+.242,.26,.26,.032);
          f.block(oldRed,u,v,H-.426,.414,.229,.145);
          f.block(oldRed,u,v,H-.291,.244,.72,.134);
          surface.solids.as('post').circle(...f.xy(u,v),.128,3.83,f.base-.08);
          if(f.detailed&&j%4===2&&side===1)bronzeLamp(f,u,.99,H-.055,1,lit);
        }
      }
      let start=null;
      for(let j=0;j<=bays;j++){
        const p=pos(j);
        const panel=j<bays&&!(j===0&&i>1)&&!(j===bays-1&&i+1<points.length)&&!cut(p+pitch/2,side);
        if(panel&&start==null)start=p;
        if(!panel&&start!=null){
          fence(f,surface,start,p,side*1.86,.78,{span:pitch});
          start=null;
        }
      }
    }
    const ends=tag==='east'&&i===1?2.4:1.82;
    // A shallow gable with real overhangs, a broad bark edge and a ridge.
    const eave=H+.115,high=eave+1.36;
    const A=l+ends;
    for(const side of pair){
      const cr=[0,.4,.7,1],h=t=>eave+(high-eave)*(1-t)*(1-.32*t);
      for(let j=1;j<cr.length;j++){
        const q=cr[j-1],t=cr[j],z0=side*q*3.21,z1=side*t*3.21;
        f.face(bark,[-A,z0,h(q)],[A,z0,h(q)],[A,z1,h(t)],[-A,z1,h(t)],[0,q,A*.57,t]);
        f.face(under,[-A,z0,h(q)-.166],[A,z0,h(q)-.166],[A,z1,h(t)-.166],[-A,z1,h(t)-.166],[0,q,A*.5,t]);
        for(const sign of pair){
          f.rod(ink,[A*sign,z0,h(q)],[A*sign,z1,h(t)],.164);
          f.rod(sun,[A*sign,z0,h(q)-.152],[A*sign,z1,h(t)-.152],.089);
          f.face(oldRed,[A*sign,z0,h(q)-.18],[A*sign,z1,h(t)-.18],[A*sign,z1,eave-.18],[A*sign,z0,eave-.18]);
        }
      }
      f.block('w|#473329',0,side*3.207,eave-.189,2*A+.068,.099,.207);
      f.block(ink,0,side*3.226,eave-.168,2*A+.073,.106,.041);
      if(f.detailed){
        const n=Math.ceil(2*A/.389);
        for(let j=0;j<n;j++){
          const t=-A+(j+.5)*2*A/n;
          f.rod('w|#80432a',[t,0,high-.288],[t,3.075*side,eave-.198],.096);
          f.block('c|#d7b892',t,side*3.11,eave-.229,.098,.064,.091);
        }
      }
    }
    f.block(ink,0,0,high-.026,2*A+.289,.325,.201);
    f.block('c|#56524d',0,0,high+.168,2*A+.33,.337,.046);
    f.block(vermilion,0,0,H+.018,2*A-.8,.267,.194);
    for(let j=0;j<=bays;j++){
      const u=pos(j);
      f.block('w|#863923',u,0,H-.111,.18,4.78,.189);
      f.block(under,u,0,H+.1,.204,.246,.717);
      f.block(oldRed,u,0,H+.783,.619,.231,.111);
    }
  }
}
