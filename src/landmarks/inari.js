// Fushimi Inari Taisha. The gate, its covered wings and the two worship
// halls have different sections. All dimensions are local metres.
import {registerBuilder,placeOf} from '../landmarks.js';
import {stoneLantern} from './pavilion.js';
import {frame} from './construction.js';
import {dark,red,gilt,metal,black,plaster,white,stone,shade,pair,local,column,brackets,lattice,rails,roof} from './temple-joinery.js';

const orange='port|vermilion',bark='port|cypress',boards='w|#6a4834';
const whiteStone='g|#aca393',bronze='u|#776037';
const bar=(f,s,x,z,u,v,h,r=.12)=>s.solids.as('wall').segment(...f.xy(x,z),...f.xy(u,v),r,h+3,f.base-3);

function giltEnds(f,u,v,y,w,z){
  f.block(gilt,u,v,y,w,.035,z);
  f.block(bronze,u,v+.023,y+.09*z,w*.77,.018,z*.82);
  f.block(gilt,u,v+.04,y+.205*z,w*.36,.021,z*.59);
}

function stair(f,s,front,back,width,n){
  const low=f.grade(0,front)-f.base;
  const dy=-low/n,tread=(front-back)/n;
  if(dy<.005){
    f.block(stone,0,(front+back)*.5,-.44,width,front-back,.44);
  }else for(let j=0;j<n;j++){
    const v=front-tread*(j+.5),hi=dy*(j+1)+low;
    f.block(whiteStone,0,v,low-.56,width,tread+.014,hi-low+.56);
    f.block(stone,0,v+.5*tread,hi-.077,width,.073,.074,1.37);
    if(f.detailed)for(let i=-3;i<=3;i++){
      f.block('c|#746d64',(i+(j%2)*.5)*width/7.5,v,hi-.014,.013,tread+.031,.017);
    }
  }
  for(const side of pair){
    const x=side*(width*.5+.176);
    f.rod(stone,[x,front,low+.112],[x,back,.113],.343);
    f.rod(whiteStone,[x,front,low+.277],[x,back,.278],.251);
    bar(f,s,x,front,x,back,1.03,.176);
  }
  s.addPlatform([[...f.xy(0,front),f.base+low],[...f.xy(0,back),f.base]],width,'entrance');
}

function lantern(f,x,z,h,size){
  const y=h-size,hex=(k,r,b)=>[x+Math.cos(k*Math.PI/3)*r*size,z+Math.sin(k*Math.PI/3)*r*size,y+b*size];
  if(!f.detailed){
    f.pole(bronze,x,z,h-.26*size,h+.44*size,.02*size,.02*size,5,0,false,false);
    f.pole(gilt,x,z,y+.03*size,y+.239*size,.078*size,.279*size,6);
    f.pole('port|lantern',x,z,y+.229*size,y+.697*size,.218*size,.237*size,6,0,false,false);
    f.pole(bronze,x,z,y+.685*size,y+.85*size,.35*size,.096*size,6);
    return;
  }
  f.pole(bronze,x,z,h-.26*size,h+.44*size,.018*size,.018*size,6);
  f.pole(gilt,x,z,y,y+.113*size,.025*size,.12*size,6);
  f.pole(bronze,x,z,y+.1*size,y+.21*size,.18*size,.28*size,6);
  f.pole(gilt,x,z,y+.20*size,y+.24*size,.281*size,.261*size,6);
  for(let k=0;k<6;k++){
    const a=hex(k,.212,.239),b=hex(k+1,.212,.239);
    const c=hex(k+1,.23,.69),d=hex(k,.23,.69);
    f.face('port|lantern',a,b,c,d);
    f.rod(gilt,a,d,.028*size);
    if(f.detailed){
      f.rod(bronze,a,c,.017*size);
      f.rod(bronze,b,d,.016*size);
    }
    f.face(bronze,hex(k,.356,.69),hex(k+1,.356,.69),hex(k+1,.141,.835),hex(k,.141,.835));
    f.rod(gilt,hex(k,.356,.69),hex(k+1,.356,.69),.037*size);
    f.rod(gilt,hex(k,.356,.682),hex(k,.14,.839),.035*size);
  }
  f.pole(gilt,x,z,y+.82*size,y+.93*size,.149*size,.041*size,6);
}

function gallery(f,s,n,batch){
  const step=10.16/n,begin=4.41,end=begin+step*n;
  const {block:b}=f;
  b(stone,(begin+end)*.5,0,-2.17,end-begin,3.32,2.265);
  b(whiteStone,(begin+end)*.5,0,.085,end-begin,3.46,.185);
  b(dark,(begin+end)*.5,0,2.83,end-begin,3.28,.28);
  bar(f,s,begin,0,end,0,4.33,1.29);
  for(const z of [-1.42,1.42]){
    for(let i=0;i<=n;i++){
      const x=begin+i*step;
      b(orange,x,z,.25,.246,.239,2.86);
      b(black,x,z,.23,.28,.27,.24);
      if(i<n){
        const u=x+step*.5;
        b(plaster,u,z,.287,step,.131,.91);
        b(plaster,u,z,2.46,step,.131,.551);
        if(i>0){
          lattice(f,u,z+.018,1.166,step-.143,1.284,{bars:12,rows:2,k:'w|#39534e',stock:.074,back:null});
        }else b(plaster,u,z,1.14,step,.123,1.36);
      }
      if(f.detailed){
        b(red,x,z,2.982,.527,.648,.22);
        b(orange,x,z,3.19,.307,.877,.234);
      }
    }
    for(const y of [.24,1.085,2.422,2.82])b(red,(begin+end)*.5,z,y,end-begin+.21,.212,.132);
  }
  for(const side of pair)b(plaster,side>0?end-.04:begin+.04,0,.279,.104,2.81,2.67);
  roof(local(f,(begin+end)*.5,0),batch,{w:(end-begin)*.5+.383,d:2.59,eave:3.55,top:5.14,
    lift:.153,tiles:bark,trim:red,s:.652,rich:false,rafterStep:.38,ribs:false});
}

registerBuilder('shrine-tower-gate',(m,ctx)=>{
  const {surface:s,batch,site}=ctx,datum=s.heightAt(site.x,site.z)+.286;
  const f=frame(m,ctx,datum),{block:b}=f;
  const slab=-3.4,lip=4.593,width=12.4;
  b(stone,0,.592,-2.02,14.18,lip-slab,1.944);
  b(whiteStone,0,.592,-.094,14.34,lip-slab+.012,.094);
  stair(f,s,10.52,lip,width,13);
  s.addPlatform([[...f.xy(0,lip+.006),datum],[...f.xy(0,slab-.015),datum]],14.28,'entrance');
  s.addPlatform([[...f.xy(0,slab+.018),datum],[...f.xy(0,-5.36),f.grade(0,-5.36)]],8.9,'entrance');
  b(whiteStone,0,slab-.41,-.424,9.22,.84,.338);
  b(whiteStone,0,slab-1.031,-.456,9.22,.46,.299);
  // Centre of the stone lamp (OSM node 10964864699). Its form and
  // height are illustrative. Keep the stair and any mapped road clear.
  const lamp=placeOf(ctx.scene,34.9670159,135.7725982);
  if(lamp&&Math.max(...lamp.map(Math.abs))<ctx.scene.size/2-2&&
     !s.wet.at(...lamp)&&!s.railAt(...lamp)&&!s.solids.hit(...lamp,null,.45)){
    const [x,z]=lamp;
    stoneLantern(batch,x,s.heightAt(x,z),z,1,0,2.418);
    s.solids.as('lamp').circle(x,z,.426,2.414);
  }
  const piers=[-4.944,-2.058,2.058,4.944];
  for(const x of piers){
    for(const z of [-2.48,.0,2.48]){
      const r=Math.abs(x)<3?.311:.277;
      column(f,x,z,0,4.48,r,orange,true,16);
      s.solids.as('post').circle(...f.xy(x,z),r+.044,4.55,datum);
      b(red,x,z,3.57,.82,.683,.253);
    }
    b(red,x,0,3.921,.36,6.89,.449);
    b(orange,x,0,4.54,.48,7.73,.292);
  }
  for(const side of pair){
    const x=side*3.501;
    b(stone,x,0,.016,2.76,5.12,.396);
    b(shade,x,0,.41,2.68,1.65,3.22);
    // A thick capsule across this bay would close the opening beside
    // it. Test the actual walls and the two grilles independently.
    for(const z of [-2.39,2.39])bar(f,s,side*2.095,z,side*4.97,z,4.9);
    for(const u of [2.094,4.931])bar(f,s,side*u,-2.39,side*u,2.39,4.9);
    b(plaster,x,0,3.4,2.73,4.83,1.28);
    b(plaster,side*4.933,0,.434,.211,4.84,3.27);
    b(plaster,side*2.089,0,.434,.192,4.84,3.14);
    b(dark,x,side*2.951,4.79,3.43,1.89,.269);
    for(const z of [-2.341,2.341]){
      lattice(f,x,z,.638,2.677,2.507,{bars:f.detailed?19:10,rows:3,k:'w|#513127',stock:.061,back:null});
      b(boards,x,z,.414,2.91,.21,.336);
      b(red,x,z,3.129,2.87,.352,.28);
    }
  }
  b(dark,0,0,4.36,10.56,5.93,.59);
  b(orange,0,0,4.933,12.37,7.946,.306);
  b(boards,0,0,5.22,12.66,8.098,.124);
  b(plaster,0,0,5.341,9.84,4.88,3.775);
  b(red,0,0,8.89,10.38,5.69,.497);
  for(const a of pair){
    const front=local(f,0,0,0,a>0?0:2);
    const side=local(f,0,0,0,a),{block:g}=front;
    g(orange,0,2.497,3.39,10.78,.35,.29);
    g(plaster,0,2.48,3.68,10.27,.25,.686);
    g(red,0,2.67,4.14,11.02,.46,.252);
    g(gilt,0,3.972,5.156,12.525,.044,.048);
    for(const x of piers){
      brackets(front,x,2.52,4.07,.359,true,2);
      g(orange,x,2.464,5.31,.348,.332,3.69);
      g(dark,x,2.45,5.33,.406,.37,.345);
      brackets(front,x,2.51,7.676,.495,true,3);
      giltEnds(front,x,2.797,3.472,.239,.186);
    }
    for(let i=1;i<piers.length;i++){
      const w=piers[i]-piers[i-1]-.38,u=(piers[i]+piers[i-1])*.5;
      lattice(front,u,2.58,5.431,w,1.58,{bars:Math.ceil(w/.176),rows:2,k:dark,stock:.057});
      g(orange,u,2.56,6.977,w+.17,.24,.195);
      g(orange,u,2.54,7.616,w+.24,.262,.16);
      g(red,u,2.542,7.131,.15,.202,.532);
      brackets(front,u,2.45,7.789,.418,true,3);
    }
    for(const x of [-2.48,0,2.48]){
      side.block(orange,x,4.906,5.316,.309,.298,3.81);
      brackets(side,x,4.91,7.75,.478,true,3);
      brackets(side,x,4.918,4.11,.381,true,2);
    }
    side.block(red,0,4.985,7.05,5.15,.247,.216);
    side.block(red,0,4.985,7.68,5.15,.247,.216);
    rails(front,-6.157,6.157,3.88,5.334,.787,1.29,orange,true);
    rails(side,-3.91,3.91,6.144,5.334,.788,1.39,orange,false);
    gallery(front,s,m.wings,batch);
    if(f.detailed)for(let j=-8;j<=8;j++){
      const x=j*.678;
      g(red,x,3.408,4.784,.166,1.426,.133);
      g(white,x,4.133,4.784,.145,.038,.119);
    }
  }
  roof(f,batch,{w:7.683,d:5.483,top:m.height,eave:9.371,hipW:5.38,hipD:3.013,join:10.34,
    tiles:bark,trim:red,s:1.047,lift:.754,rich:true,rafterStep:.294,ribs:false});
  for(const a of pair)for(const t of pair)giltEnds(f,a*5.33,t*.247,13.239,.261,.394);
});

function plankFloor(f,x,z,width,depth,top){
  const n=f.detailed?Math.floor(depth/.279):7;
  f.block(boards,x,z,top-.277,width,depth,.263);
  for(let i=0;i<n;i++){
    const l=x-width*.5,r=x+width*.5,a=z+depth*(i/n-.5)+.007,b=a+depth/n-.014;
    const tint=.61+.16*Math.sin(i*23.41),v=i*.11;
    f.face('port|boards',[l,b,top],[r,b,top],[r,a,top],[l,a,top],
      [0,v,width*.246,v+.14],[tint,tint,tint,tint]);
  }
}

// Open stage, five by three bays. Keep the view through to the upper
// court and make the hanging lanterns read in silhouette through the gate.
registerBuilder('shrine-offering-stage',(m,ctx)=>{
  const {batch,surface:s}=ctx,f=frame(m,ctx),b=f.block,w=6.38,d=3.649;
  b(stone,0,0,-1.61,13.84,8.473,1.837);
  b(whiteStone,0,0,.188,13.939,8.52,.202);
  b(boards,0,0,.347,13.238,7.65,.451);
  plankFloor(f,0,0,13.66,8.21,1.037);
  b(dark,0,0,4.14,13.41,7.77,.477);
  b(plaster,0,0,4.526,13.37,7.675,.928);
  b(red,0,0,5.347,13.682,7.94,.351);
  for(const side of pair){
    const front=local(f,0,0,0,side===1?0:2),end=local(f,0,0,0,side);
    for(const [wall,width,depth,bays,frontage] of [[front,w,d,m.bays,true],[end,d,w,m.depthBays,false]]){
      const step=width*2/bays;
      for(let i=0;i<=bays;i++){
        const x=i*step-width;
        if(frontage||i>0&&i<bays){
          column(wall,x,depth,.37,4.65,.214,orange,true,f.detailed?14:9);
          wall.block(orange,x,depth+.105,4.24,.274,.311,1.31);
        }
        brackets(wall,x,depth,4.267,.426,true,3);
        if(i===bays)continue;
        const u=x+step*.5;
        if(f.detailed){
          brackets(wall,u,depth+.097,4.722,.342,true,2);
          wall.block(orange,u,depth+.204,4.47,.146,.194,.9);
          giltEnds(wall,u,depth+.34,4.69,.18,.235);
        }
        for(let j=0;j<2;j++){
          const px=u+(j-.5)*step*.5;
          lantern(wall,px,depth+.355,4.04,.855+.065*Math.sin(i+j));
        }
      }
      for(const y of [1.06,4.164,5.229])wall.block(y<2?red:orange,0,depth+.191,y,2*width+.681,.281,.228);
      wall.block(white,0,depth+.333,4.343,2*width+.325,.046,.066);
      wall.block(black,0,depth+.293,.782,2*width+.75,.151,.091);
      wall.block(orange,0,depth+.633,4.631,2*width+.622,.244,.171);
      if(f.detailed)for(let i=0;i<bays;i++){
        wall.block(black,step*(i+.5)-width,depth+.317,.58,step-.41,.052,.147);
      }
      if(frontage)rails(wall,-width+.117,width-.117,depth-.21,1.04,.648,step,red);
    }
    // Side flights stay inside the edge of the mapped roof.
    for(let i=0;i<5;i++){
      end.block(boards,0,w+1.53-i*.297,-.229,2.63,.351,.414+(i+1)*.15);
    }
    for(const a of pair)end.rod(red,[a*1.234,w+.18,1.738],[a*1.234,w+1.627,.898],.093);
    end.block(black,0,w+.054,.562,2.53,.33,.377);
  }
  for(let i=0;i<=5;i++)b(red,2*w*i/5-w,0,3.94,.303,8.913,.253);
  roof(f,batch,{w:8.56,d:6.391,top:m.height,hipW:6.48,hipD:3.759,eave:5.568,join:6.756,lift:.648,
    s:.91,tiles:bark,trim:red,rafterStep:.304,ribs:false,rich:true});
  bar(f,s,-6.87,4.217,6.87,4.217,1.32);
  for(const a of pair)bar(f,s,6.98*a,-1.4,6.98*a,1.4,1.32,.872);
});

function worshipScreen(f,x,v,w,outer){
  const top=3.98;
  f.block(plaster,x,v,top,w,.17,1.16);
  for(const s of pair){
    const u=x+s*(.25*w-.017);
    f.block(orange,u,v,1.26,.5*w-.037,.225,2.74);
    f.block(red,u,v+.09,1.17,w*.5-.11,.162,.578);
    lattice(f,u,v+.201,1.803,w*.5-.192,1.971,{k:outer?boards:'w|#275144',stock:.052,bars:f.detailed?9:5,rows:f.detailed?5:3});
    giltEnds(f,x+s*.087,v+.278,2.146,.091,.312);
  }
  f.block(orange,x,v+.097,top-.031,w+.19,.36,.169);
  lattice(f,x,v+.123,top+.278,w-.35,.558,{bars:f.detailed?16:8,rows:1,k:metal,stock:.061});
}

registerBuilder('shrine-worship-hall',(m,ctx)=>{
  const {batch,surface:s}=ctx,f=frame(m,ctx),{block:b}=f,rear=!!m.sanctuary;
  const w=rear?6.215:8.716,d=rear?3.87:4.451;
  b(stone,0,0,-1.857,2*w+.978,2*d+.191,2.34);
  b(whiteStone,0,0,.386,2*w+1.16,2*d+.318,.195);
  b(boards,0,0,.411,2*w+.305,2*d+.02,.671);
  b(dark,0,0,.99,2*w,2*d-.37,4.21);
  b(red,0,0,4.85,2*w+.447,2*d+.412,.481);
  for(const side of pair){
    const wall=local(f,0,0,0,side===1?0:2),end=local(f,0,0,0,side);
    for(const [face,width,depth,n] of [[wall,w,d,m.bays],[end,d,w,3]]){
      const step=width*2/n;
      for(let i=0;i<=n;i++){
        const x=-width+i*step;
        if(face===wall||i>0&&i<n){
          column(face,x,depth,.48,5.003,.221,orange,true,14);
          face.block(orange,x,depth,.991,.303,.286,4.496);
        }
        brackets(face,x,depth,4.412,.37,true,2);
        if(i<n)worshipScreen(face,x+step*.5,depth-.04,step-.187,!rear);
      }
      for(const h of [1.035,4.094,4.954])face.block(h===1.035?boards:orange,0,depth+.136,h,2*width+.564,.267,.247);
    }
  }
  if(!rear){
    const depth=6.399,step=2*w/m.bays;
    plankFloor(f,0,5.45,2*w+.95,2.17,1.049);
    for(let i=0;i<=m.bays;i++){
      const x=-w+step*i;
      column(f,x,depth,.24,4.38,.223,orange,true,14);
      s.solids.as('post').circle(...f.xy(x,depth),.235,5.43,f.base-.51);
      brackets(f,x,depth,3.89,.37,true,2);
      if(i<m.bays){
        const u=x+step*.5;
        b('c|#ede1c9',u,depth+.092,3.491,step-.405,.113,.44);
        b(red,u,depth+.101,3.909,step-.177,.155,.173);
        for(const sign of pair)lantern(f,u+sign*.97,depth-.32,3.821,.716);
      }
    }
    for(let i=0;i<4;i++)b(boards,0,7.133-i*.29,-1.22,6.403,.32,1.55+i*.206);
    for(const x of [-6.11,0,6.11]){
      b(boards,x,6.88,.211,3.342,1,.84);
      b(dark,x,6.88,1.041,3.432,1.082,.123);
      for(let k=-6;k<=6;k++)b(boards,x+k*.233,6.88,1.156,.097,1.033,.093);
    }
    bar(f,s,-w-.254,6.87,w+.254,6.87,1.34,.527);
    b(orange,0,depth,.634,w*2+.533,.283,.332);
    b(orange,0,depth,4.168,w*2+.773,.263,.341);
    b(boards,0,depth-1.05,4.719,w*2+.243,2.485,.137);
  }
  // The sanctuary has a long front slope (nagare-zukuri). The worship
  // hall projects over a line of separate veranda columns.
  const top=m.height,u=rear?8.189:10.928,back=rear?-6.31:-7.88,v=rear?6.594:7.98;
  const highest=rear?-1.104:-.933;
  for(const sign of pair){
    const edge=sign===1?v:back,y0=sign===1?4.862:5.657;
    const h=(t,p)=>y0+(top-.41-y0)*(1-t)*(1-.343*t)+.34*t*Math.pow(Math.abs(p/u),3);
    const pt=(t,p,dy=0)=>[p,highest+(edge-highest)*t,h(t,p)+dy];
    for(let j=0;j<10;j++){
      const a=j*.1,e=(j+1)*.1;
      for(let i=0;i<16;i++){
        const x=u*(i/8-1),y=u*((i+1)/8-1);
        f.face(bark,pt(a,x),pt(a,y),pt(e,y),pt(e,x),[x*.38,3.3*a,y*.38,3.3*e]);
        f.face(dark,pt(a,x,-.199),pt(e,x,-.199),pt(e,y,-.199),pt(a,y,-.199));
      }
      for(const side of pair){
        const x=side*u;
        f.rod(white,pt(a,x,-.116),pt(e,x,-.116),.201);
        f.rod(red,pt(a,x,-.291),pt(e,x,-.291),.21);
        f.rod(metal,pt(a,x,.012),pt(e,x,.012),.093);
        f.face(plaster,pt(a,x*.877),pt(e,x*.877),[x*.877,pt(e,x)[1],4.73],[x*.877,pt(a,x)[1],4.73]);
      }
    }
    const count=Math.floor(2*u/.328);
    for(let i=0;i<count;i++){
      const x=u*(2*i/count-1),X=x+2*u/count;
      f.rod(red,pt(1,x,-.113),pt(1,X,-.113),.273);
      f.rod(black,pt(1,x,.041),pt(1,X,.041),.09);
      f.rod(orange,pt(.72,x,-.263),pt(.98,x,-.294),.118);
      const a=pt(.98,x,-.344);
      b(white,x,a[1]+.054*sign,a[2],.109,.043,.111);
    }
  }
  b(metal,0,highest,top-.417,u*2+.438,.58,.381);
  b(gilt,0,highest,top-.08,u*2+.418,.344,.067);
});

// Small roof on open supports. Only triggered by a matched outline, never
// by a radius around a place of worship (which may include a bus stop).
registerBuilder('precinct-shelter',(m,ctx)=>{
  const {batch,surface:s}=ctx,f=frame(m,ctx),b=f.block;
  const [w,d]=m.footprint,W=w*.5,D=d*.5,X=W-1.012,Z=D-.997;
  const eave=m.height*.668,beam=eave-.784,h=beam+.736;
  const k=m.basin?boards:orange,trim=m.basin?dark:red;
  for(const side of pair){
    for(const x of [-X,X]){
      const z=Z*side,y=f.grade(x,z)-f.base;
      column(f,x,z,y,h,.156,k,false,12);
      s.solids.as('post').circle(...f.xy(x,z),.187,h-y,f.base+y);
      b(trim,x,z,beam,.689,.579,.135);
      b(k,x,z,beam+.16,.32,.966,.149);
      b(k,x,z,beam+.32,.981,.242,.138);
      b(m.basin?stone:white,x,z+side*.493,beam+.179,.286,.036,.117);
      f.rod(trim,[x,z,beam-.536],[x*.731,z,beam+.066],.126);
    }
    b(k,0,side*Z,beam+.46,X*2+.69,.217,.178);
    b(k,side*X,0,beam+.52,.217,Z*2+.57,.162);
    b(trim,0,Z*side,beam-.037,X*2+.31,.181,.174);
  }
  b(boards,0,0,eave-.134,X*2+.422,Z*2+.329,.179);
  roof(f,batch,{w:W,d:D,top:m.height,eave,hipW:X-.129,hipD:Z-.14,join:eave+.572,lift:.263,
    tiles:m.basin?'r|kawara|#545351':bark,trim,s:.552,rich:false,rafterStep:.24,ribs:false});
  if(!m.basin)return;
  const bottom=Math.max(...pair.map(i=>f.grade(1.38*i,0)))-f.base;
  b(whiteStone,0,0,bottom-.942,3.511,1.704,1.473);
  b('c|#3c5958',0,0,bottom+.528,3.21,1.426,.037);
  for(const i of pair){
    b(stone,1.647*i,0,bottom+.49,.184,1.774,.197);
    b(stone,0,.761*i,bottom+.49,3.139,.232,.197);
    b(boards,.993*i,0,bottom+.686,.062,1.897,.078);
  }
  bar(f,s,-1.31,0,1.31,0,.755,.75);
});
