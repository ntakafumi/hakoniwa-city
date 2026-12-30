import {registerBuilder} from '../landmarks.js';
import {frame} from './construction.js';
import {local,roof,lattice} from './temple-joinery.js';
import {templeRoof} from './pavilion.js';

// Asuka timber: the undecorated plank surfaces, deep eaves and quiet
// dark joints are as important as the layered silhouettes. These are
// exterior reconstructions, not measured architectural drawings.
const timber='w|#594438',end='w|#856d51',ink='c|#29231f',
  panel='p|#d8d2bf',tile='r|kawara|#63696c',bark='r|slate|#66615a',
  stone='g|#b0aa98',cap='g|#bcb7a9',rail='w|#8b6041',pair=[-1,1];

function platform(f,w,d,h,stairs=0){
  const b=f.block;
  // Side walls extend into local terrain; do not leave a floating plinth.
  const foot=Math.min(...pair.flatMap(a=>pair.map(v=>f.grade(a*w,v*d))))-f.base-.18;
  b(stone,0,0,foot,w*2,d*2,h-foot-.13);
  b(cap,0,0,h-.13,w*2+.16,d*2+.16,.13);
  if(stairs>0){
    const n=Math.max(2,Math.ceil(h/.18)),rise=h/n;
    for(let j=0;j<n;j++){
      const y=(n-j)*rise;
      b(j%2===0?stone:cap,0,d+(j+.5)*.29,Math.min(foot,0),stairs,.29,y-Math.min(foot,0));
    }
  }
}
function pilaster(f,x,z,y0,hi,r,cyl=true){
  if(hi<=y0)return;
  if(!cyl){f.block(timber,x,z,y0,r*2,r*2,hi-y0);return;}
  f.pole(stone,x,z,y0-.045,y0+.12,r*1.32,r*1.16,10);
  const lo=y0+.12,H=hi-lo,n=f.detailed?14:10;
  f.pole(timber,x,z,lo,lo+.37*H,r*.93,r*1.045,n,0,false,false);
  f.pole(timber,x,z,lo+.37*H,lo+.71*H,r*1.045,r*.96,n,0,false,false);
  f.pole(timber,x,z,lo+.71*H,hi,r*.96,r*.86,n,0,false,true);
}
// Layered broad, rounded silhouette in profile. Not a carved reproduction.
function cloudBracket(f,u,v,y,r){
  const b=f.block;
  b(timber,u,v,y,r*2,r*1.5,r*.55);
  b(ink,u,v,y+r*.48,r*1.45,r*1.2,r*.32);
  for(const s of pair){
    const p=[u+s*r*.54,v+.12*r,y+.72*r],q=[u+s*r*1.51,v+.25*r,y+1.29*r],z=[u+s*r*1.81,v+.25*r,y+1.41*r];
    f.rod(timber,p,q,r*.49);f.rod(timber,q,z,r*.35);
    b(end,u+s*r*1.39,v,y+1.22*r,r*.75,r*.74,r*.33);
  }
  b(timber,u,v+.7*r,y+1.41*r,r*3.8,r*1.69,r*.43);
  b(ink,u,v+1.56*r,y+1.77*r,r*3.95,r*.4,r*.17);
  b(timber,u,v+1.77*r,y+1.9*r,r*4.05,r*.59,r*.24);
}
function around(f,hw,hd,cb){
  cb(f,hw,hd,0);cb(local(f,0,0,0,2),hw,hd,2);
  cb(local(f,0,0,0,1),hd,hw,1);cb(local(f,0,0,0,-1),hd,hw,-1);
}
function slats(f,u,v,y,w,h){
  f.block(ink,u,v-.07,y,w,.09,h);
  const n=Math.max(4,Math.min(40,Math.round(w/(f.detailed?.135:.24))));
  for(let i=0;i<=n;i++)f.block(timber,u+w*(i/n-.5),v,y,.041,.073,h,2.55,false);
  for(const a of [0,1])f.block(timber,u,v+.017,y+h*a-.032,w,.14,.094);
}
function fasciaWall(f,hw,hd,y0,y1,bays,depthBays,{door=false,board=false}={}){
  around(f,hw,hd,(g,a,v,turn)=>{
    const n=turn%2===0?bays:depthBays,L=y1-y0,s=2*a/n;
    for(let j=0;j<n;j++){
      const x=-a+s*(j+.5);
      const w=s-.14;
      if(board){
        g.block(panel,x,v-.08,y0,w,.18,.53);
        slats(g,x,v,y0+.61,w-.13,L-.73);
        if(door&&j===Math.floor(n/2)&&turn===0){
          g.block(timber,x,v+.038,y0,w-.03,.11,L-.19);
          for(let k=1;k<15;k++)g.block(ink,x+(k-7.5)*w/16,v+.11,y0+.08,.031,.038,L-.31);
          for(const h of [.11,L*.31,L*.64,L-.39])g.block(end,x,v+.16,y0+h,w-.09,.066,.092);
        }
      }else{
        g.block(panel,x,v-.075,y0,w,.15,L-.04);
        g.block(timber,x,v,y0+.03,w,.13,.16);
        g.block(timber,x,v,y1-.37,w,.21,.36);
      }
    }
    for(let j=0;j<=n;j++){
      const u=-a+s*j;
      if(j<n||turn===0||turn===2)pilaster(g,u,v,y0,y1,.17,!(board));
      if(!board)cloudBracket(g,u,v,y1-.34,.22);
    }
    g.block(timber,0,v,y0-.08,a*2+.22,.23,.13);
    g.block(ink,0,v,y1-.14,a*2+.34,.33,.17);
  });
}
function balcony(f,w,d,y){
  around(f,w,d,(g,a,v)=>{
    const h=.71,n=Math.max(2,Math.ceil(a*2/1.08));
    g.block(rail,0,v,y,a*2+.17,.15,.095);
    g.block(rail,0,v,y+h,a*2+.2,.21,.12);
    for(let i=0;i<=n;i++)g.block(rail,a*(2*i/n-1),v,y,.11,.14,h+.09);
    // Angular interlocking frames, not a replicated carved pattern.
    for(let j=0;j<n;j++){
      const o=a*(2*(j+.5)/n-1),s=2*a/n;
      g.block(rail,o-s*.19,v,y+.15,.085,.09,.42);
      g.block(rail,o+s*.19,v,y+.15,.085,.09,.42);
      g.block(rail,o,v,y+.35,s*.76,.086,.08);
      g.rod(rail,[o-.19*s,v,y-.06],[o,v-.03,y-.32],.075);
      g.rod(rail,[o+.19*s,v,y-.06],[o,v-.03,y-.32],.075);
    }
  });
}
function eaves(f,batch,{w,d,iw,id,top,y,lift=.25,material=tile,thick=.19}){
  templeRoof(batch,f.pt,{iw,id,yTop:top,ow:w,od:d,yEave:y,
    roofKey:material,fascia:timber,soffit:ink,hip:tile,
    lift,thick,tiles:f.detailed&&material===tile?'profile':false});
  // Parallel rafter tails show at a low eye-level without excess geometry.
  if(f.detailed)around(f,w,d,(g,a,v)=>{
    const n=Math.min(100,Math.ceil(a*2/.23));
    for(let j=0;j<n;j++){
      const u=a*(2*(j+.5)/n-1),h=y+lift*Math.pow(Math.abs(u/a),2.4)-thick-.09;
      g.rod(timber,[u*.972,v-.81,h-.14],[u,v-.06,h],.093);
      g.block(end,u,v-.045,h-.046,.089,.046,.09);
    }
  });
}

registerBuilder('horyuji-kondo',(m,ctx)=>{
  const f=frame(m,ctx),b=f.block;
  platform(f,10.0,8.57,.98,5.1);
  b(cap,0,0,.96,18.72,15.9,.21);
  // White skirting, narrow board roof and closely-spaced vertical shutters
  // form the separate mokoshi (not an incorrectly inferred third storey).
  fasciaWall(f,9.0,7.45,1.17,3.69,5,4,{door:true,board:true});
  eaves(f,ctx.batch,{w:10.7,d:9.02,iw:7.46,id:5.95,top:4.72,y:3.8,lift:.07,material:bark,thick:.13});
  fasciaWall(f,7.74,6.08,4.14,6.06,5,4);
  // First tile roof is broader than the narrow upper body.
  eaves(f,ctx.batch,{w:11.53,d:10.04,iw:6.7,id:5.24,top:8.37,y:6.5,lift:.52});
  b(timber,0,0,8.18,13.29,10.62,.19);
  balcony(f,6.54,5.14,8.37);
  fasciaWall(f,5.39,4.22,8.33,11.62,3,2);
  roof(f,ctx.batch,{w:8.43,d:7.18,hipW:6.17,hipD:3.91,top:m.height,eave:11.91,join:13.02,lift:.49,s:.86,rich:false,tiles:tile,trim:timber,rafterStep:.28});
});
registerBuilder('horyuji-chumon',(m,ctx)=>{
  const f=frame(m,ctx),b=f.block,s=ctx.surface;
  const w=7.0,d=3.62,xs=[-w,-w*.5,0,w*.5,w];
  // Two doorways divided by a real central column. No fictitious wide
  // opening; the outer bays are enclosed and the modeled portals are
  // not a statement about current visitor access.
  for(const u of xs)for(const z of [-d,0,d]){
    const lo=Math.min(f.grade(u,z)-f.base,0);
    pilaster(f,u,z,lo,5.82,.34);
    f.solid(u,z,.48,6.16);
  }
  for(const q of pair){
    const u=q*w*.75,lo=Math.min(f.grade(u,0)-f.base,0);
    b(stone,u,0,lo,w*.49,2*d+.51,.25-lo);
    b(panel,u,0,.25,w*.44,2*d-.24,4.34);
    for(const z of pair){
      const g=local(f,0,0,0,z>0?0:2);
      lattice(g,u,d,.9,w*.37,3.08,{bars:f.detailed?17:9,rows:2,k:timber,stock:.11,back:ink});
    }
    const [a,z]=f.xy(q*5.25,-d),[c,n]=f.xy(q*5.25,d);
    s.solids.as('wall').segment(a,z,c,n,w*.25,5.6,f.base);
  }
  around(f,w,d,(g,a,v,turn)=>{
    const n=turn%2===0?4:2;
    g.block(timber,0,v,4.95,a*2+.18,.4,.31);
    for(let i=0;i<=n;i++)cloudBracket(g,a*(2*i/n-1),v,5.35,.26);
  });
  eaves(f,ctx.batch,{w:10.22,d:7.28,iw:6.03,id:4.2,top:7.88,y:6.11,lift:.41});
  b(timber,0,0,7.62,12.2,8.53,.28);
  balcony(f,5.93,4.04,7.9);
  fasciaWall(f,5.34,3.37,7.88,10.48,4,3);
  roof(f,ctx.batch,{w:8.5,d:6.21,hipW:6.26,hipD:3.59,
    top:m.height,eave:10.82,join:11.62,lift:.42,s:.82,rich:false,tiles:tile,trim:timber,rafterStep:.27});
});
registerBuilder('horyuji-daikodo',(m,ctx)=>{
  const f=frame(m,ctx),b=f.block,w=16.99,d=8.12,h=6.55;
  platform(f,18.71,9.55,.88,11.1);
  // A one-roof, nine-bay lecture hall. The repeated lower lintels
  // and the white curtains are stylized, not duplicated temple crests.
  around(f,w,d,(g,a,v,turn)=>{
    const n=turn%2===0?9:4,s=a*2/n;
    for(let j=0;j<n;j++){
      const u=-a+s*(j+.5);
      g.block(panel,u,v-.18,h-.94,s-.31,.19,.88);
      if(turn===0){
        g.block(ink,u,v-.24,.9,s-.27,.19,h-.9-1.12);
        const curtain=j>=1&&j<=7?true:false;
        if(curtain){
          for(let k=0;k<5;k++)g.block(j%2===0?'c|#dddcd0':'c|#d3d1c5',u+s*.164*(k-2),v-.07,3.25+.05*Math.sin(k),s*.152,.04,2.15-.05*Math.sin(k));
        } else slats(g,u,v,.92,s-.36,h-2.04);
        for(const y of [1.07,1.42])g.block(timber,u,v+.09,y,s-.29,.16,.11);
      }else{
        g.block(panel,u,v-.075,.9,s-.21,.21,h-1.99);
        slats(g,u,v,2.5,s*.61,1.62);
      }
    }
    for(let j=0;j<=n;j++){
      const x=-a+s*j;
      if(j<n||turn===0||turn===2)pilaster(g,x,v,.88,h,.22);
      cloudBracket(g,x,v,h-.51,.26);
    }
    g.block(ink,0,v,h-.35,a*2+.22,.36,.22);
  });
  b(timber,0,0,6.35,w*2+.24,d*2+.31,.29);
  roof(f,ctx.batch,{w:20,d:11.54,hipW:16.9,hipD:6.8,top:m.height,eave:7.16,
    join:8.57,lift:.55,s:1,rich:true,tiles:tile,trim:timber,rafterStep:.35});
});
