import {registerBuilder} from '../landmarks.js';
import {frame} from './construction.js';
import {templeRoof} from './pavilion.js';
import {paint,dark,red,old,gilt,metal,black,plaster,white,stone,tile,hip,shade,wood,pair,local,lantern,column,brackets,lattice,rails,roof} from './temple-joinery.js';

// Light catches the raised portions of a carved figure behind the screen.
// Original simplified silhouettes, not scans or reproductions of statuary.
function guardian(f,size,side){
  const m=side<0?'w|#793b24':'u|#665743';
  const limb=(a,b,w,k=m)=>f.rod(k,a.map(t=>t*size),b.map(t=>t*size),w*size);
  const round=(x,z,y,w,h,d,k=m)=>{
    const N=8;
    const p=(i,j)=>{
      const t=i*Math.PI*2/N,u=j*Math.PI/4;
      return [(x+Math.cos(t)*w*Math.sin(u))*size,(z+Math.sin(t)*d*Math.sin(u))*size,(y+Math.cos(u)*h)*size];
    };
    for(let i=0;i<N;i++){
      f.tri(k,p(i,0),p(i,1),p(i+1,1));
      for(let j=1;j<3;j++)f.face(k,p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1));
      f.tri(k,p(i,3),p(i,4),p(i+1,3));
    }
  };
  round(0,0,.616,.208,.228,.152);
  round(0,0,.404,.17,.125,.153,metal);
  round(.022*side,.05,.85,.114,.132,.115);
  round(.02*side,.031,.953,.076,.066,.068,black);
  round(.024*side,.153,.853,.022,.04,.025);
  limb([-.092,.15,.913],[.091,.15,.913],.026,gilt);
  for(const a of pair){
    const t=side*a,hand=t===1?.927:.489;
    limb([a*.147,.014,.746],[a*.285,.067,.616],.116);
    limb([a*.285,.067,.616],[a*.246,.184,hand],.089);
    round(a*.238,.177,hand,.058,.08,.058);
    limb([a*.063,0,.414],[a*.184,t*.064,.269],.13,metal);
    limb([a*.184,t*.064,.269],[a*.198,-t*.061,.058],.091);
    round(a*.198,.036-t*.061,.042,.064,.041,.092);
    limb([a*.191,.027,.653],[a*.03,.148,.554],.027,gilt);
    limb([a*.115,.131,.414],[a*.162,.081,.162],.049,red);
  }
  limb([-.162,.145,.469],[.162,.145,.469],.037,gilt);
}

// A pair of 4.5 m straw sandals can be seen only after passing through
// the gate. Vary the weave and pinch the sole just above the heel.
function waraji(f) {
  const straw='w|#b08b54',rope='w|#d6b373';
  const width=t=>.742*(.825+.169*Math.sin((t-.15)*Math.PI*2)+.115*t)*Math.pow(Math.max(.002,Math.sin(t*Math.PI)),.18);
  for(let j=0;j<36;j++){
    const a=j/36,b=(j+1)/36,y=a*4.5;
    f.face(straw,[-width(a),0,y],[width(a),0,y],[width(b),0,4.5*b],[-width(b),0,4.5*b],[0,0,2,.5]);
    f.rod(j%3?straw:rope,[-width(a+.015),.018,y+.056],[width(a+.015),.018,y+.066],.117);
    for(const side of pair)f.rod(rope,[side*width(a),.053,y],[side*width(b),.053,b*4.5],.149);
  }
  for(const sign of pair){
    for(let n=0;n<2;n++){
      const a=[sign*(.378+n*.133),.18,1.09],b=[sign*(.593+n*.099),.464,1.83],c=[sign*.045,.262,3.91];
      f.rod(rope,a,b,.106);f.rod(rope,b,c,.115);
    }
    f.rod(straw,[sign*.25,.14,4.17],[sign*.24,.14,4.69],.096);
  }
}

// Each side bay has depth, an interior, front lattice and side closures.
// Walls, stone sills and columns are also the collision model.
function sideBay(f,tools,{x,w,d,clear,r,side,oldGate,tall}){
  const k=oldGate?old:red,v=d-.153,b=f.block,sh=clear*.33;
  const solid=(x1,z1,x2,z2,rad)=>tools.surface.solids?.as('wall').segment(...f.xy(x1,z1),...f.xy(x2,z2),rad,clear+1,f.base-1);
  const edge=x+side*w*.5,inner=x-side*w*.5;
  b(stone,x,0,-.63,w,d*2,.99);
  b(shade,x,0,.35,w-.097,.32,clear-.35);
  for(const s of pair){
    const a=local(f,x+s*w*.49,0,0,-s);
    a.block(k,0,0,.35,d*2,.17,clear-.34);
    for(let i=1;i<10;i++)a.block(dark,(i/5-1)*d,.105,.47,.054,.067,clear-.6);
    for(const y of [.55,clear*.45,clear-.31])a.block(k,0,.15,y,d*2,.14,.141);
    const plane=local(f,x,v*s,0,s>0?0:2);
    plane.block(dark,0,0,.32,w,.33,.15);
    plane.block(k,0,0,sh-.04,w,.223,.18);
    const n=Math.round(w/.136);
    for(let j=1;j<n;j++)plane.block(k,w*(j/n-.5),0,.45,.081,.101,sh-.331);
    if(tall&&s<0) {
      plane.block(dark,0,-.081,.5,w,.121,clear-.5);
      waraji(local(plane,0,.21,.83));
    }else{
      const h=Math.min(w*1.15,clear*.82);
      if(f.detailed)guardian(local(plane,0,-h*.299,clear*.16),h,side);
      lattice(plane,0,0,sh+.125,w-.22,clear-sh-.15,
        {bars:Math.round(w/.147),rows:Math.round((clear-sh)/.184),stock:.016,k:metal,back:false});
      for(let j=1;j<=5;j++)plane.block(k,(j/6-.5)*w,.06,sh+.12,.059,.065,clear-sh-.19);
    }
  }
  solid(inner,-d,inner,d,r*.64);solid(edge,-d,edge,d,r*.62);
  for(const t of pair)solid(inner,t*d,edge,t*d,r*.62);
}

// A pair of exposed, triangular ceilings between the central line of
// posts and the two flanking rows (the historic Nitenmon).
function foldedCeiling(f,w,d,y){
  for(const s of pair)for(const j of [0,1]){
    const p=d*s*j,q=d*s*.5;
    f.face(dark,[-w,p,y],[w,p,y],[w,q,y+.78],[-w,q,y+.78],[0,0,5,1]);
    for(let k=-8;k<=8;k++)f.rod(old,[w*k/8,p,y-.037],[w*k/8,q,y+.716],.099);
    f.rod(old,[-w,q,y+.61],[w,q,y+.61],.145);
  }
}

registerBuilder('precinct-gate',(m,tools)=>{
  const f=frame(m,tools),{batch}=tools,{block:b,base,grade}=f;
  const tall=m.storeys===2,aged=!!m.traditional;
  const w=m.width*.5,d=m.depth*.5,k=aged?old:paint;
  const xs=tall?[-w,-6.48,-2.44,2.44,6.48,w]:[-w,aged?-1.61:-2.23,aged?1.61:2.23,w];
  const r=tall?.479:aged?.284:.344,ceiling=tall?6.84:aged?4.19:6.54,depth=tall?9.18:aged?5.46:6.33;
  const eave=tall?8.89:aged?6.11:7.77;
  const over=tall?15.8:aged?6.46:8.79;
  const cut=tall?.481:aged?.295:.282;
  for(const x of xs){
    for(const v of [-d,0,d]){
      const low=Math.min(grade(x,v)-base-.048,0);
      const top=ceiling+.44;
      column(f,x,v,low,top,r,k,!aged,16);
      f.solid(x,v,r*1.18,top+.9);
      if(v>0)brackets(f,x,v,ceiling+.31,cut,!aged,3);
    }
    b(red,x,0,ceiling-.012,r*1.06,d*2+1.11,.45);
  }
  for(const s of pair){
    const width=Math.abs(xs[0]-xs[1]),x=s*(w-width*.5);
    sideBay(f,tools,{x,w:width,d,clear:ceiling,r,side:s,oldGate:aged,tall});
    const edge=local(f,0,d*s,0,s>0?0:2);
    edge.block(dark,0,0,ceiling-.22,w*2+.69,.414,.43);
    edge.block(k,0,.085,ceiling-.17,w*2+.85,.521,.377);
    edge.block(k,0,.225,ceiling+.55,w*2+1.24,.583,.281);
    edge.block(aged?red:white,0,.232,ceiling+.81,w*2+1.15,.606,.069);
    if(aged){
      edge.block(wood,0,.32,ceiling-.214,1.321,.149,.61);
      edge.block(metal,0,.411,ceiling-.178,1.18,.049,.515);
    }
    for(const u of xs){
      if(s<0)brackets(edge,u,0,ceiling+.31,cut,!aged,3);
      if(!aged)edge.block(gilt,u,.397,ceiling-.094,.203,.066,.162);
    }
  }
  if(aged)foldedCeiling(f,w,d,ceiling+.07);
  else {
    b(dark,0,0,ceiling+.366,w*2+1,d*2+1,.32);
    for(let i=-7;i<=7;i++)b(red,w*.064*i,0,ceiling+.242,.121,d*2,.159);
    for(const z of [-d*.5,0,d*.5])b(red,0,z,ceiling+.05,w*2,.162,.239);
    const hang=tall?1.26:.65;
    lantern(f,batch,0,hang,ceiling-.033,m.lantern);
    if(tall)for(const s of pair)lantern(f,batch,s*4.41,hang,ceiling-.22,m.sideLanterns,true);
  }
  if(!tall) {
    b(dark,0,0,ceiling+.831,w*2+.72,2*d+.63,eave-ceiling-.92);
    roof(f,batch,{w:over,d:depth,top:m.height,eave,lift:aged?.42:.63,s:aged?.78:.956,trim:k,rafterStep:.288,rich:!aged});
    return;
  }
  // The lower roof rises to an open railing, not a second closed box.
  templeRoof(batch,f.pt,{iw:11.29,id:4.86,yTop:10.78,ow:over,od:depth,yEave:eave,
    lift:1.06,roofKey:tile,fascia:red,soffit:dark,rafter:red,thick:.38,tiles:f.detailed?'profile':false});
  b(dark,0,0,10.684,23.86,11.43,.46);
  b(paint,0,0,11.01,24.41,11.89,.224);
  b(plaster,0,0,11.18,20.32,7.6,4.07);
  for(const s of pair){
    const wall=local(f,0,0,0,s>0?0:2);
    rails(wall,-11.87,11.87,5.67,11.25,1.164,2.39);
    rails(local(wall,0,0,0,1),-5.66,5.66,11.87,11.25,1.164,1.89);
    for(let j=-2;j<=2;j++){
      const x=j*4;
      wall.block(red,x,3.838,11.21,3.42,.11,3.127);
      lattice(wall,x,3.91,11.62,3.159,2.66,{bars:17,rows:4,k:red,stock:.079,back:dark});
    }
    for(let j=-5;j<=5;j+=2){
      column(wall,j*2,4.04,11.18,14.81,.318,k,false,10);
      brackets(wall,j*2,4.04,14.17,.43,true,3);
    }
    for(const v of [-2,0,2])wall.block(red,10.22,v,11.2,.25,.28,4.1);
    for(const y of [11.33,14.02,14.41,15.19])wall.block(red,0,4.02,y,21.48,.39,.231);
    wall.block(red,10.25,0,14.03,.37,8.14,.23);
  }
  b(dark,0,0,15.23,21.49,8.74,.932);
  roof(f,batch,{w:15.51,d:9.14,top:m.height,eave:16.05,join:16.81,hipW:12.42,hipD:6.16,lift:1.081,s:1.145});
});
