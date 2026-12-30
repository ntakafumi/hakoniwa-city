import './asakusa-gates.js';
import './asakusa-precinct.js';
import {registerBuilder} from '../landmarks.js';
import {frame} from './construction.js';
import {templeRoof,stoneLantern} from './pavilion.js';
import {paint,dark,red,old,gilt,metal,copper,black,plaster,white,stone,tile,hip,shade,wood,pair,local,lantern,column,brackets,lattice,rails,roof} from './temple-joinery.js';

function stop(f,tools,x,z,a,b,r,h){
  tools.surface.solids?.as('wall').segment(...f.xy(x,z),...f.xy(a,b),r,h+1,f.base-1);
}
function steps(f,tools,width,near,far,floor,wall,n,flights=1){
  const start=Math.min(f.grade(0,far)-f.base,.23),rise=(floor-start)/n,tread=(far-near)/n;
  const {block:b,rod,xy,base}=f;
  for(let i=0;i<n;i++){
    const y=floor-i*rise,z=near+(i+.5)*tread;
    b(stone,0,z,start-.6,width,tread+.002,y-start+.6,1.48);
    b(metal,0,z+.5*tread+.006,y-.059,width,.017,.022);
  }
  b(stone,0,(near+wall)*.5,start-.6,width,near-wall+.02,floor-start+.6);
  tools.surface.addPlatform([[...xy(0,far),base+start],[...xy(0,near),base+floor]],width,'entrance');
  tools.surface.addPlatform([[...xy(0,near+.02),base+floor],[...xy(0,wall),base+floor]],width,'entrance');
  for(let j=0;j<=flights;j++){
    const x=width*(j/flights-.5);
    const outer=j===0||j===flights;
    if(outer){
      for(let i=0;i<n;i+=2)b(stone,x,near+(i+1)*tread,start-.6,.397,2*tread,floor-i*rise-start+.76);
    }
    for(const y of [.48,.92])rod(outer?red:metal,[x,near,y+floor],[x,far,y+start],outer?.115:.071);
    const count=Math.max(2,Math.ceil(n/5));
    for(let i=0;i<=count;i++){
      const t=i/count;
      const z=near+t*(far-near),y=floor+t*(start-floor);
      b(outer?paint:metal,x,z,y-.11,outer?.138:.067,outer?.138:.067,1.084);
      if(outer)f.pole(metal,x,z,y+.965,y+1.15,.126,.04,8);
    }
    stop(f,tools,x,near,x,far,outer?.195:.055,floor+1.22);
  }
}

function lanternRow(f,batch,locations,v,top,h){
  for(const x of locations) {
    f.rod(metal,[x,v,top+.37],[x,v,top-.07],.055);
    lantern(f,batch,x,v,top,{height:h},true);
  }
}

registerBuilder('asakusa-hall',(m,tools)=>{
  const f=frame(m,tools),{batch}=tools,{block:b,rod}=f;
  const floor=3.25,hw=m.width*.5,hd=m.depth*.5;
  b(metal,0,-2.58,-1.09,39.9,33.8,floor+1.06);
  b(stone,0,-2.63,floor-.319,40.24,33.8,.319);
  // Exterior hall stops just behind the doors. A dark, layered reveal
  // replaces the blank wall without promising access to the sanctuary.
  b(dark,0,-1.87,floor,hw*2,27.2,8.05);
  b(shade,0,12.45,floor,23,.25,7.94);
  b(dark,0,0,11.24,38.83,39.54,1.995);
  b(red,0,0,11.15,38.89,39.61,.238);
  for(let i=-4;i<=4;i++){
    const x=i*(hw/4);
    column(f,x,14.29,floor,11.288,.373,paint);
    f.solid(x,14.29,.467,11.33);
    brackets(f,x,14.29,10.716,.592,true);
    column(f,x,-hd,floor,11.21,.345,red,false,12);
    brackets(local(f,0,0,0,2),x,hd,10.81,.539,false,2);
  }
  for(let j=0;j<8;j++){
    const x=(j-3.5)*(hw/4);
    const open=Math.abs(x)<9.3;
    if(open){
      lattice(f,x,12.64,floor+.18,4.01,1.033,{bars:15,rows:2,stock:.092,k:red});
      for(const s of pair){
        b(gilt,x+s*1.72,12.611,4.71,.057,.069,4.12);
        b(dark,x+s*1.833,13.287,floor,.32,1.93,6.33);
        for(let i=0;i<4;i++)b(gilt,x+s*1.836,14.265,floor+1.16+1.269*i,.174,.102,.116);
      }
    } else {
      b(white,x,14.19,floor,4.31,.22,6.88);
      lattice(f,x,14.36,floor+.08,3.94,3.87,{bars:16,rows:4,stock:.095,k:red,back:wood});
    }
    lattice(f,x,14.341,9.129,4.152,1.231,{bars:15,rows:3,stock:.098,k:dark});
    lattice(local(f,0,-hd,0,2),x,.096,5.21,3.84,4.02,{bars:9,rows:3,stock:.113,k:red});
  }
  for(const y of [8.84,10.29,11.236])b(paint,0,14.33,y,35.91,.545,.319);
  for(const s of pair) {
    const side=local(f,0,0,0,s),x=hw;
    for(let j=0;j<=7;j++){
      const u=-hd+(hd+14.29)*j/7;
      column(side,u,x,floor,11.28,.372,paint,false,12);
      brackets(side,u,x,10.76,.543,true,2);
      if(j<7) {
        side.block(plaster,u+2.191,x-.04,floor,4.415,.253,7.43);
        lattice(side,u+2.191,x+.128,5.867,3.875,3.738,{bars:13,rows:3,stock:.085,k:red});
      }
    }
    for(const y of [5.33,9.66,10.514,11.12])side.block(red,-1.21,x,y,32.79,.5,.26);
    rails(side,-13.95,18.95,19.88,floor,1.13);
    rails(f,s<0?-19.93:10.09,s<0?-10.09:19.93,14.03,floor,1.12);
    const x0=s*14.96;
    b(red,x0,13.89,-.24,9.63,.48,floor+.1);
    stop(f,tools,s*10.14,14.15,s*20.04,14.15,.184,floor+1.12);
  }
  // Span from the PLATEAU eave break to the real ridge. Published floor
  // dimensions are smaller than these roof overhangs.
  roof(f,batch,{w:24.45,d:23.81,hipW:16.14,hipD:15.14,top:m.height,eave:12.99,join:16.54,
    s:1.48,rafterStep:.46,lift:1.13});
  // Projecting canopy and four working columns on the broad porch.
  const outer=10.03,inner=4.14;
  steps(f,tools,20.11,22.89,30.56,floor,13.93,20,3);
  for(const x of [-outer,-inner,inner,outer]){
    const v=22.485;
    column(f,x,v,floor,9.42,.434,paint,true,18);
    f.solid(x,v,.51,9.71);
    brackets(f,x,v,8.95,.331,true);
    b(red,x,18.64,9.23,.545,10.26,.473);
    b(gilt,x,22.965,8.89,.213,.092,.203);
  }
  b(dark,0,21.41,9.899,21.93,9.987,.232);
  for(let j=-19;j<=19;j++)b(red,.552*j,21.397,9.748,.134,10.65,.176);
  b(paint,0,22.532,9.01,21.78,.672,.585);
  b(gilt,0,22.892,9.065,21.55,.04,.047);
  for(let i=0;i<22;i++){
    const x=(i/11-1)*11.46,q=x+11.46/11;
    const y=x=>10.17+.574*Math.pow(Math.abs(x/11.46),3.4);
    f.face(tile,[x,28.26,y(x)],[q,28.26,y(q)],[q,19.32,13.153],[x,19.32,13.153],[x*.5,0,q*.5,5]);
    f.face(dark,[x,28.26,y(x)-.239],[q,28.26,y(q)-.239],[q,19.32,12.86],[x,19.32,12.86]);
    rod(paint,[x,28.26,y(x)-.112],[q,28.26,y(q)-.112],.238);
    for(let j=0;j<3;j++){
      const a=x+j*(q-x)/3;
      rod(hip,[a,28.26,y(a)+.046],[a,19.32,13.19],.122);
      rod(red,[a,28.08,y(a)-.273],[a,25.12,10.167],.133);
      b(white,a,28.073,y(a)-.355,.136,.139,.137);
    }
  }
  lantern(f,batch,0,21.768,10.12,m.lantern);
  lanternRow(f,batch,[-7.09,7.09],20.94,9.76,1.625);
  for(const x of [-6.48,6.48]){
    b(wood,x,12.64,floor+1.28,.637,.31,3.9);
    b(gilt,x,12.837,floor+1.512,.209,.125,3.436);
  }
});

// Abstract polychrome transoms. Small relief petals and cloud scrolls are
// procedural, avoiding the use of photographs or copies of painted panels.
function transom(f,u,v,y,w){
  f.block(dark,u,v,y,w,.14,.53);
  for(const d of [0,.467])f.block(gilt,u,v+.08,y+d,w,.044,.04);
  for(const s of pair) {
    f.rod(copper,[u+s*w*.427,v+.096,y+.194],[u+s*w*.26,v+.113,y+.377],.089);
    f.rod(copper,[u+s*w*.26,v+.113,y+.377],[u,v+.113,y+.243],.088);
    f.rod(red,[u+s*w*.314,v+.112,y+.165],[u+s*w*.16,v+.113,y+.142],.079);
  }
  if(!f.detailed)return;
  const p=(r,a,z)=>[u+r*Math.cos(a),v+z,y+.257+r*Math.sin(a)];
  for(let i=0;i<8;i++){
    const a=i*Math.PI*.25;
    f.face(gilt,p(.044,a,.196),p(.12,a-.354,.168),p(.205,a,.142),p(.12,a+.354,.168));
  }
}
function bellCord(f,x,v,h,low){
  const c='w|#c29252';
  f.pole(metal,x,v,h-.16,h,.194,.13,12);
  f.pole(gilt,x,v,h-.25,h-.16,.213,.19,12);
  const pt=(i,k)=>[x+.036*Math.sin(i*.693+k),v+.036*Math.cos(i*.693+k),low+(h-.2-low)*i/26];
  for(let i=0;i<26;i++)for(const t of [0,Math.PI])f.rod(t?c:white,pt(i,t),pt(i+1,t),.061);
  f.pole(red,x,v,low-.157,low,.063,.083,10);
  f.pole(c,x,v,low-.395,low-.157,.146,.075,12);
}

registerBuilder('gongen-shrine',(m,tools)=>{
  const f=frame(m,tools),{batch}=tools,{block:b}=f;
  for(const part of tools.site.parts)tools.replace(part);
  // Raised worship hall (7 x 3 bays), an enclosed central link and a
  // separate deeper sanctuary on the same axis. Keep the ridge breaks.
  const floor=1.013,span=7.67,bay=2*span/7;
  b(stone,0,-2.413,-.7,16.96,8.35,1.712);
  b(dark,0,-2.304,floor,15.45,6.61,5.38);
  b(wood,0,-2.47,floor-.238,17.341,8.763,.242);
  b(red,0,-2.414,5.684,16.875,8.195,.611);
  for(let j=0;j<=7;j++){
    const x=j*bay-span;
    for(const s of pair){
      const front=s>0,wall=front?f:local(f,0,-4.63,0,2),v=1.078;
      column(wall,x,v,floor,5.749,.192,old,true,14);
      brackets(wall,x,v,5.48,.324,front,3);
      if(j===7)continue;
      const u=x+bay*.5,central=front&&j>=2&&j<=4;
      if(!central) {
        wall.block(old,u,v,floor,bay-.16,.155,3.898);
        lattice(wall,u,v+.152,floor+.694,bay-.357,3.128,{bars:10,rows:12,stock:.052,k:old,back:wood});
        wall.block(dark,u,v+.113,floor+.072,bay-.262,.082,.599);
        wall.block(metal,u,v+.177,floor+.171,bay-.491,.056,.347);
      } else {
        wall.block(shade,u,v,floor,bay-.12,.118,3.802);
        lattice(wall,u,v+.088,floor+.012,bay-.291,1.24,{bars:10,rows:2,stock:.082,k:dark});
        for(const t of pair)wall.block(gilt,u+t*.764,v+.094,floor+.137,.039,.046,3.464);
      }
      transom(wall,u,v+.21,4.851,bay-.05);
    }
  }
  for(const s of pair){
    const side=local(f,0,-2.31,0,s);
    rails(side,-3.93,3.93,8.337,floor,.827,1.959);
    for(let j=-1;j<=1;j++){
      lattice(side,j*2.201,7.776,floor+.499,2.041,3.188,{bars:9,rows:9,k:old,back:wood});
      transom(side,j*2.201,7.819,4.844,2.156);
    }
    for(let i=0;i<=3;i++){
      const u=(i-1.5)*2.193;
      column(side,u,7.67,floor,5.716,.186,old,true,12);
      brackets(side,u,7.67,5.43,.33,true,3);
    }
    for(const z of [1.086,-5.85])for(const y of [4.615,5.36,5.758])
      b(red,0,z,y,16.37,.426,.187);
    if(s>0)rails(f,3.661,8.37,1.883,floor,.86,1.56,red);
    else rails(f,-8.37,-3.661,1.883,floor,.86,1.56,red);
    stop(f,tools,3.62*s,1.853,s*8.49,1.853,.124,floor+.98);
  }
  b(shade,0,-2.1,6.202,16.78,8.83,.65);
  roof(local(f,-.139,-2.095),batch,{w:9.37,d:5.46,top:10.68,eave:6.82,join:7.21,
    hipW:7.93,hipD:4.12,lift:.414,s:.751,trim:old,rafterStep:.297});
  // Three-bay projecting entrance. The top steps and canopy stay clear.
  steps(f,tools,7.23,5.236,7.593,floor,1.14,6);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*2.518;
    column(f,x,4.867,floor,4.797,.216,old,true);
    f.solid(x,4.867,.281,4.95);
    brackets(f,x,4.867,4.653,.251,true,3);
    b(red,x,2.792,4.848,.24,4.43,.369);
  }
  b(old,0,4.934,4.611,8.32,.326,.265);
  for(let i=-1;i<=1;i++){
    transom(f,i*2.512,4.99,4.817,2.43);
    bellCord(f,i*2.512,4.286,4.974,2.52);
  }
  for(let i=0;i<28;i++){
    const x=(i/14-1)*5.131,q=x+5.131/14,h=x=>5.786+Math.pow(Math.abs(x/5.131),3)*.36;
    f.face(tile,[x,6.056,h(x)],[q,6.056,h(q)],[q,.49,7.473],[x,.49,7.473],[x,0,q,3]);
    f.rod(hip,[x,6.064,h(x)+.043],[x,.49,7.494],.119);
    f.rod(white,[x,6.052,h(x)-.075],[q,6.052,h(q)-.075],.127);
    f.rod(dark,[x,5.967,h(x)-.21],[x,.446,6.239],.167);
    b(white,x,5.964,h(x)-.282,.13,.133,.133);
  }
  b(dark,0,3.39,5.37,9.36,5.061,.26);
  for(const x of [-2.52,0,2.52]){
    b(wood,x,2.867,floor,2.261,.928,1.128);
    b(metal,x,2.867,floor+.18,2.311,.974,.133);
    b(metal,x,2.867,floor+.961,2.331,.971,.098);
    for(let i=0;i<=9;i++)b(old,x+i*.222-1,2.873,floor+1.112,.096,.949,.066);
  }
  stop(f,tools,-3.55,3.351,3.55,3.351,.083,floor+1.18);
  for(const s of pair){
    const x=s*5.411,v=7.46,[a,z]=f.xy(x,v);
    stoneLantern(batch,a,f.grade(x,v),z,1,0,2.34);
    f.solid(x,v,.494,2.416);
  }
  // Heiden, honden and the narrow covered crossing on the east side.
  for(const [v,w,d,h,j,axis] of [[-8.23,3.39,2.69,6.82,5.51,1],[-13.97,5.19,4.57,7.21,6.11,1],[-21.24,5.968,5.65,9.95,6.129,0]]){
    const g=local(f,0,v,0,axis);
    g.block(stone,0,0,-.763,2*w-1.11,2*d-1.536,1.816);
    g.block(old,0,0,1.049,2*w-1.374,2*d-1.706,j-1.086);
    for(const s of pair){
      const side=local(g,0,0,0,s>0?0:2);
      for(let i=0;i<5;i++){
        const x=(i*.5-1)*(w-.648);
        column(side,x,d-.775,1.041,j-.426,.156,old,false,10);
        if(i<4)lattice(side,x+(w-.648)*.25,d-.712,1.67,(w-.72)*.478,2.461,{bars:6,rows:3,k:red,back:wood});
      }
    }
    roof(g,batch,{w,d,top:h,eave:j,lift:.229,s:.559,rich:false,ribs:false,rafterStep:.45});
  }
  const annex=local(f,7.567,-8.936,0,1);
  annex.block(old,0,0,.186,3.11,3.241,3.916);
  roof(annex,batch,{w:2.092,d:1.856,top:4.95,eave:4.11,lift:.17,s:.44,rich:false,ribs:false});
});

registerBuilder('asakusa-pagoda',(m,tools)=>{
  const f=frame(m,tools),{batch}=tools,{block:b,pole}=f;
  const start=5,peak=m.height-m.finial;
  b(stone,0,0,-1.58,17.266,17.266,6.251);
  b(metal,0,0,4.421,17.591,17.591,.282);
  b(stone,0,0,4.69,17.971,17.971,.31);
  // Roof planes come from the outer envelope. The timber frame bearing
  // each roof is considerably narrower than the overhanging corners.
  const heights=[start,12.36,19.17,25.7,32.07,peak];
  for(let i=0;i<5;i++){
    const w=(m.width-i*.467)*.5,lo=heights[i],top=heights[i+1],edge=top-(i===4?3.817:3.336),
      r=8.923-i*.412,width=i===4?.137:w-.281;
    b(plaster,0,0,lo,w*2,w*2,edge-lo-.084);
    b(dark,0,0,lo-.296,2*w+2.416,2*w+2.416,.511);
    b(paint,0,0,lo+.101,2*w+2.61,2*w+2.61,.174);
    b(dark,0,0,edge-.501,w*2+2.381,w*2+2.381,.616);
    for(let j=0;j<4;j++){
      const side=local(f,0,0,0,j);
      rails(side,-w-.99,w+.99,w+.99,lo+.223,.898,1.91,paint);
      for(let k=0;k<=3;k++){
        const x=(k/1.5-1)*w;
        side.block(paint,x,w,lo+.214,.319,.361,edge-lo-.366);
        if(k<3){
          const u=x+w/3;
          side.block(red,u,w+.049,lo+.37,w*.564,.16,(edge-lo)*.549);
          lattice(side,u,w+.145,lo+.984,w*.49,(edge-lo)*.339,{bars:6,rows:2,k:red,back:dark,stock:.079});
        }
        brackets(side,x,w,edge-1.492,.343,true,i===0?3:2);
      }
      for(const y of [lo+.366,edge-1.53,edge-.569])side.block(red,0,w+.092,y,2*w+1.026,.291,.212);
      side.block(white,0,w+.241,edge-1.795,2*w+.459,.15,.266);
    }
    templeRoof(batch,f.pt,{iw:width,id:width,yTop:top,ow:r,od:r,yEave:edge,roofKey:tile,
      fascia:red,soffit:dark,rafter:paint,lift:1.059-i*.054,thick:.263,tiles:f.detailed?'profile':false});
    if(i<4)b(red,0,0,top-.721,2*w-.411,2*w-.411,.778);
    for(const x of pair)for(const z of pair){
      pole(metal,x*(r-.388),z*(r-.388),edge+.486,edge+1.144,.064,.064,8);
      pole(gilt,x*(r-.388),z*(r-.388),edge+.233,edge+.499,.133,.083,8);
    }
  }
  pole(metal,0,0,peak-.4,peak+.94,.98,.61,16);
  pole(gilt,0,0,peak+.93,peak+1.371,.66,.41,16);
  pole(metal,0,0,peak+1.31,m.height-.482,.236,.077,14);
  for(let i=0;i<9;i++){
    const y=peak+1.621+i*.912,r=1.256-.049*i;
    pole(gilt,0,0,y,y+.128,r,r,20);
    pole(metal,0,0,y+.128,y+.245,r,.257,20);
    pole(gilt,0,0,y+.254,y+.45,.317,.228,12);
  }
  for(const s of pair){
    for(let i=0;i<6;i++){
      const y=peak+9.59+i*.505;
      f.rod(gilt,[0,0,y],[s*(.54-i*.06),0,y+.39],.09);
      f.rod(gilt,[0,0,y],[0,s*(.54-i*.06),y+.39],.09);
    }
  }
  for(const [y,a,w,r] of [[12.55,.39,.48,.37],[12.94,.811,.37,.145],[13.78,.283,.33,.44],
    [14.063,.492,.44,.261],[14.555,m.finial-14.555,.261,.014]])pole(gilt,0,0,peak+y,peak+y+a,w,r,16);
});

registerBuilder('precinct-cloister',(m,tools)=>{
  const f=frame(m,tools),{batch}=tools;
  if(m.fence){
    // The input polygon is a thin perimeter wall. Preserve the void.
    for(const [u,v,turn,w] of [[-9.699,-.019,1,12.94],[0,-12.195,0,9.82],[9.662,-9.907,1,2.986]]){
      const wall=local(f,u,v,0,turn);
      wall.block(stone,0,0,-.695,w*2,.566,1.278);
      wall.block(dark,0,0,.573,w*2,.282,1.611);
      for(let i=-w;i<w;i+=.401)wall.block(old,i,0,.448,.274,.356,1.766);
      wall.block(hip,0,0,2.19,w*2,.963,.266);
      wall.block(hip,0,0,2.446,w*2,.39,.09);
    }
    return;
  }
  // Match the bent wings of the podium instead of covering its court
  // with a single cuboid or hiding the entire surrounding block.
  for(const [u,v,turn,w,d] of [[-5,-21.12,0,15.86,5.14],[6.38,.06,1,17.14,4.69],
    [-9.67,21.63,0,20.15,4.71],[-25.57,6.353,1,10.26,4.379],[20.397,12.889,0,9.621,4.459]]){
    const g=local(f,u,v,0,turn);
    g.block(stone,0,0,-1.083,2*w,2*d,2.081);
    g.block(plaster,0,0,.954,2*w-.098,2*d-.372,3.622);
    g.block(dark,0,0,4.298,w*2,d*2,.392);
    for(const s of pair){
      const wall=local(g,0,d*s,0,s>0?0:2),n=Math.round(w*.574);
      for(let j=0;j<=n;j++){
        const x=w*(2*j/n-1);
        wall.block(red,x,0,.321,.262,.341,4.192);
        if(j<n)lattice(wall,x+w/n,0,1.14,2*w/n-.612,2.59,{bars:7,rows:3,stock:.079,k:red});
      }
      wall.block(red,0,0,3.831,2*w,.3,.2);
      wall.block(red,0,0,.941,2*w,.24,.17);
    }
    templeRoof(batch,g.pt,{iw:w-3.34,id:.089,yTop:m.height,ow:w+.75,od:d+.696,yEave:4.66,
      roofKey:tile,fascia:red,soffit:dark,lift:.328,thick:.238,tiles:false});
  }
});

registerBuilder('incense-burner',(m,tools)=>{
  const f=frame(m,tools),{pole}=f;
  pole(stone,0,0,-.483,.17,1.32,1.289,12);
  pole(metal,0,0,.173,.708,.63,.472,16);
  for(const [lo,hi,a,b] of [[.65,.745,.52,.73],[.745,.979,.73,.861],[.979,1.244,.861,.847],
    [1.244,1.312,.89,.89],[1.312,1.338,.837,.724]])pole(metal,0,0,lo,hi,a,b,24);
  pole('c|#aa9c85',0,0,1.338,1.342,.716,.716,24);
  for(let i=0;i<24;i++){
    const x=Math.sin(i*1.941)*.419,z=Math.cos(i*1.38)*.416;
    f.rod(wood,[x,z,1.342],[x*1.07,z*1.06,1.47+.013*(i%6)],.013);
  }
  f.solid(0,0,.891,1.38);
  for(const x of pair)for(const v of pair){
    pole(metal,x*1.065,v*.798,.093,3.01,.073,.072,12);
    f.solid(x*1.065,v*.798,.085,3.03);
    f.block(metal,x*1.065,0,2.923,.156,1.92,.142);
    f.block(metal,0,v*.798,2.887,2.52,.169,.143);
  }
  templeRoof(tools.batch,f.pt,{iw:.231,id:.19,yTop:3.822,ow:1.549,od:1.328,yEave:3.026,roofKey:copper,hip:metal,fascia:metal,soffit:metal,lift:.273,thick:.126});
  pole(metal,0,0,3.704,3.887,.331,.233,8);
  pole(copper,0,0,3.885,4.063,.126,.165,12);
  pole(copper,0,0,4.062,m.height,.165,.013,12);
});

registerBuilder('precinct-fountain',(m,tools)=>{
  const f=frame(m,tools),small=!!m.small,{pole,block:b}=f;
  const x=small?1.69:4.892,v=small?.984:3.378,h=small?2.67:4.77;
  for(const s of pair)for(const t of pair){
    column(f,s*x,t*v,-.091,h,small?.105:.227,wood,false,10);
    f.solid(s*x,t*v,small?.162:.282,h);
    b(dark,0,t*v,h-.338,x*2+.71,.27,.298);
    b(dark,s*x,0,h-.343,.243,v*2+.757,.289);
    brackets(local(f,0,0,0,t>0?0:2),x*s,v,h-.349,small?.112:.233,false,2);
  }
  const r=small?.716:m.basinWidth/2,floor=small?.79:m.basinHeight;
  pole(stone,0,0,-.246,.236,r*1.033,r,8);
  pole(stone,0,0,.221,floor*.727,r*.622,r*.735,8);
  pole(stone,0,0,floor*.587,floor,r*.912,r,8);
  pole('c|#648789',0,0,floor+.003,floor+.017,r*.889,r*.898,8);
  f.solid(0,0,r,floor+.066);
  pole(copper,0,0,floor,floor+.48,r*.33,r*.161,10);
  const count=small?2:8;
  for(let i=0;i<count;i++){
    const t=Math.PI*2*i/count,a=Math.cos(t),b=Math.sin(t);
    f.rod(copper,[.061*a,.061*b,floor+.37],[a*r*.659,b*r*.659,floor+.499],.115);
    f.rod('c|#bfd9d6',[a*r*.659,b*r*.659,floor+.465],[a*r*.72,b*r*.72,floor+.013],.021);
  }
  templeRoof(tools.batch,f.pt,{iw:small?.96:3,id:.137,yTop:m.height,ow:small?2.623:7.281,od:small?1.668:5.011,
    yEave:h+.276,roofKey:small?tile:copper,fascia:wood,soffit:dark,rafter:wood,hip:metal,lift:small?.193:.518,thick:.168,tiles:false});
});
