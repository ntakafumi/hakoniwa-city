import {registerBuilder} from '../landmarks.js';
import {honkanRoofs} from './honkan-roofs.js';
import {frame} from './construction.js';
import {museumDoors} from './portico.js';

// Imperial Crown style. Plan and heading come from the registered site.
// The two light courts stay open. Dimensions of individual roof members,
// windows and stone courses are visual estimates, not surveyed attributes.
registerBuilder('museum-honkan',(m,tools)=>{
  const f=frame(m,tools),{pt,block,bay,face,detailed}=f;
  const stone='course|limestone',brick='course|terracotta',granite='course|plinth',
    trim='course|dressed',bronze='course|bronze',shade='c|#685239',lip='c|#b8aa8d',
    dark='c|#372d24',ridge='c|#674a3a',tile='r|kawara|#693f34',oak='w|#895839';

  // Leave real space behind the piers so that the reveals turn into the
  // masonry instead of being drawn as dark strips over an unbroken wall.
  const wing=(u,v,w,d,h,finish=brick)=>{
    block(granite,u,v,-2.35,w+.25,d+.24,3.91,3.4);
    block(finish,u,v,1.54,w,d,h-1.54,3.48);
    for(const [y,extra,ht,k] of [[1.44,.55,.17,trim],[1.6,.42,.12,stone],
      [h>19?8.88:6.18,.4,.27,trim],[h>19?9.14:6.42,.56,.085,lip],[h-.88,.37,.22,stone],
      [h-.66,.7,.15,shade],[h-.51,.96,.27,trim],[h-.22,1.12,.22,oak]])
      block(k,u,v,y,w+extra,d+extra,ht);
  };
  // The broad eaves are at the second storey, behind a lower
  // porte-cochere. The main roof crosses two shorter side galleries.
  wing(0,24,95.95,15.4,21.64);
  wing(0,9.63,68.44,13.26,15.13);
  wing(0,-36.91,60.47,12.18,16.12);
  block(stone,0,-28.65,0,60.41,5.91,15.21,3.18);
  lightwell(0,-28.63,59.97,5.86,15.12);
  wing(0,-24.34,64.52,5.55,15.18);
  wing(0,-9.32,23.3,28.64,19.1);
  function lightwell(x,z,w,d,y){
    block(trim,x,z,y,w,d,.24);
    for(const s of [-1,1]){
      block(stone,x+s*(w-.19)/2,z,y+.184,.22,d,.41);
      block(stone,x,z+s*(d-.19)/2,y+.184,w,.22,.41);
      block(bronze,x+s*(w-.19)/2,z,y+.58,.31,d,.079);
      block(bronze,x,z+s*(d-.19)/2,y+.58,w,.31,.079);
    }
  }
  lightwell(0,-9.32,23.3,28.64,19.05);
  lightwell(0,9.56,68.4,13.25,15.05);
  block(stone,0,9.54,15.1,23.1,13.45,5.92);
  lightwell(0,9.54,23.16,13.56,20.98);
  // Join the central spine to the rear of the transverse gallery.
  // Skylight frames have no collision or independent building ID.
  for(let j=0;j<3;j++){
    const z=-17.9+j*8.1;
    block(bronze,0,z,19.26,17.6,6.2,.22);
    for(let i=-4;i<=4;i++)block('cg|#86a39e',i*1.93,z,19.47,1.78,5.95,.115);
  }
  // The warm limestone belt follows the actual window heads.
  block(stone,0,31.775,8.826,95.97,.33,.54);
  block(trim,0,31.89,9.31,96.31,.48,.157);
  block(granite,0,31.746,1.4,96.09,.44,.604);
  block(shade,0,31.84,19.85,96.2,.47,.142);

  function opening(u,v,h,w,hgt,s,seed){
    const r=w/2,front=s===1;
    bay(u,v+.018*s,h,w,hgt,s,seed,17);
    // Project the stone jambs past the bronze frame. The sills and dark
    // sloping heads put a separate light-catching lip around each pane.
    for(const t of [-1,1]){
      block(bronze,u+t*(r-.063),v+.091*s,h,.123,.1,hgt);
      block(trim,u+t*(r+.1),v+s*.158,h-.109,.212,.422,hgt+.25,3.25);
      if(detailed){
        block(dark,u+t*r*.346,v+.079*s,h,.047,.09,hgt);
        block(lip,u+t*(r+.034),v+.345*s,h,.046,.083,hgt+.04);
      }
    }
    block(trim,u,v+s*.213,h-.21,w+.69,.67,.197);
    block(shade,u,v+s*.12,h+hgt,w+.24,.282,.12);
    block(trim,u,v+s*.163,h+hgt+.11,w+.52,.42,.18);
    for(const y of hgt>6?[.265,.525,.775]:[.48,.8])block(bronze,u,v+.098*s,h+hgt*y,w,.114,.064);
    if(detailed&&front)for(const y of [.18,.328,.633]){
      const a=h+hgt*y,z=v+.118;
      face(dark,[u-r,z,a],[u+r,z,a],[u+r,z,a+.044],[u-r,z,a+.044]);
    }
  }
  for(const s of [-1,1]){
    wing(s*49.08,-5.34,16.24,57.53,21.29);
    wing(s*44.3,-35.35,26.18,15.97,21.55);
    wing(s*52.47,23.12,9.46,13.92,21.42);
    wing(s*36.68,-7.78,9,46.05,15.93);
    lightwell(s*36.68,-7.78,8.8,46.05,15.92);
    for(let j=0;j<9;j++){
      const u=s*(13.92+j*3.84);
      for(const [y,h] of [[2.59,5.82],[10.46,8.33]])opening(u,31.711,y,2.21,h,1,j);
      const a=u-s*1.92;
      block(stone,a,31.93,1.52,.743,.659,18.41,3.46);
      block(trim,a,31.98,19.36,1.019,.74,.61);
      block(granite,a,31.95,1.53,.923,.91,.68);
      if(detailed){
        block(trim,a,32.01,8.82,.887,.741,.52);
        block(lip,a,32.05,19.93,1.074,.931,.17);
        block(oak,a,32.18,20.17,1.33,1.005,.24);
        for(const off of [-.251,.251])
          block(trim,a+off,32.273,10.52,.093,.103,8.33);
      }
    }
    for(let j=0;j<3;j++)for(const [y,h] of [[2.56,5.78],[10.43,8.01]])opening(s*(49.58+j*2.86),30.09,y,1.81,h,1,j);
    // Lower gallery between the high transverse roofs at the back.
    for(let j=0;j<6;j++){
      const u=s*(33.61+j*4.25);
      for(const [y,h] of [[2.55,5.61],[10.38,7.75]])opening(u,-43.345,y,2.11,h,-1,25+j);
      if(j<5)block(stone,u+2.12*s,-43.429,1.5,.54,.38,18.52,3.44);
    }
    // The outside face breaks at the ends of both cross wings.
    for(let j=0;j<15;j++){
      const z=-40.27+4.82*j,v=z< -27.28?57.403:57.21;
      for(const y of [2.45,10.3])gallery(v*s,z,y,s,0,j,true);
      if(detailed&&j%3===0){
        block(trim,(v+.08)*s,z-2.19,1.48,.325,.475,17.84,3.43);
        block(granite,(v+.12)*s,z-2.19,1.49,.47,.58,.46);
        block(trim,(v+.15)*s,z-2.19,18.97,.58,.79,.43);
      }
    }
    for(const v of [-41.92,2.15,28.35]){
      block(bronze,57.55*s,v,.43,.169,.182,20.12);
      block(dark,57.59*s,v,20.21,.31,.33,.57);
      if(detailed)for(const h of [.79,4.84,8.84,13.85,18.42])block(ridge,57.491*s,v,h,.448,.255,.105);
    }
    for(const y of [2.27,7.19]){
      for(let j=0;j<4;j++){
        const x=(14.57+4.81*j)*s;
        gallery(x,2.96,y,0,-1,j);
        gallery(x,-21.525,y,0,1,j+5);
      }
      for(let j=0;j<5;j++){
        const v=-18.98+4.85*j;
        gallery(11.69*s,v,y,s,0,j);
        gallery(32.15*s,v,y,-s,0,j+7);
      }
    }
  }
  for(let i=-6;i<=6;i++)for(const y of [2,8])opening(i*4.38,-43.012,y,2.12,4.7,-1,i);

  function gallery(x,z,y,nx,nz,seed,outside=false){
    const h=outside?(y>8?7.92:5.88):4.38;
    // Local horizontal tangent is (nz,-nx). Its cross product with up
    // gives the outward normal even when the whole museum is rotated.
    const p=(a,b,d)=>pt(x+nz*a+nx*d,z-nx*a+nz*d,y+b);
    const n=pt(nx,nz,0),origin=pt(0,0,0);
    tools.glaze(p(-.966,.114,.038),p(.966,.114,.038),p(.966,h-.119,.038),p(-.966,h-.119,.038),
      [n[0]-origin[0],0,n[2]-origin[2]],{seed,share:16,cells:[8,9,10,13,15]});
    const strip=(a,b,c,d,e,k=dark)=>tools.batch.quad(k,p(a,b,e),p(c,b,e),p(c,d,e),p(a,d,e));
    const sill=(k,b,d,w,dep,ht)=>block(k,x+nx*d,z+nz*d,y+b,nx?dep:w,nz?dep:w,ht);
    sill(bronze,0,-.048,2.144,.166,h);
    sill(trim,-.194,.11,2.55,.457,.21);
    strip(-.037,0,.037,h,.103);
    for(const b of [.325*h,.66*h])strip(-1,b,1,b+.063,.105);
    if(outside){
      sill(shade,h,.082,2.41,.296,.139);
      for(const s of [-1,1]){
        const a=1.157*s;
        block(trim,x+nz*a+nx*.094,z-nx*a+nz*.094,y,nx?.278:.178,nz?.278:.178,h);
        if(detailed)strip(.533*s-.027,0,.533*s+.027,h,.109);
      }
    }
  }

  // The central return is visible above and behind the lower roof.
  block(stone,0,33.08,1.14,22.82,2.87,18.69,3.31);
  block(trim,0,33.18,19.78,23.38,3.07,.587);
  block(oak,0,33.22,20.308,23.73,3.32,.37);
  for(let j=-2;j<=2;j++)opening(j*4.28,34.533,12.21,2.86,6.85,1,j+42);
  for(let j=-3;j<=2;j++){
    const x=(j+.5)*4.28;
    block(trim,x,34.63,7.55,.783,.856,12.05);
    block(granite,x,34.65,19.46,1.156,.943,.387);
    block(stone,x,34.75,19.836,1.4,1.08,.46);
    if(detailed)for(const t of [-.19,.19])block(shade,x+t,35.077,12.2,.033,.051,6.731);
  }
  // Wall behind the glass keeps the roof separate from the doors.
  block(stone,0,36.46,-1.21,22.79,5.94,8.06,3.62);
  block(stone,0,43.34,6.68,28.75,8.54,.595,3.72);
  block(trim,0,43.33,7.184,29.16,9.5,.151);
  for(const s of [-1,1]){
    block(stone,s*11.62,43.52,-.91,6.14,8.28,7.61,4.32);
    block(granite,s*11.62,43.69,-1.47,6.27,8.35,3.39,3.25);
    block(trim,s*11.62,43.71,1.89,6.46,8.58,.21);
    block(trim,s*11.62,43.71,6.335,6.43,8.56,.347);
    for(const u of [2.95,9.02,13.96]){
      block(stone,u*s,47.755,6.62,.92,.681,.855,4.32);
      block(trim,u*s,47.825,6.63,1.02,.77,.213);
      block(granite,u*s,47.96,6.849,.57,.444,.305);
      block(trim,u*s,47.98,7.16,1.17,.764,.196);
      if(detailed){
        block(bronze,u*s,48.19,6.918,.303,.062,.202);
        for(let j=0;j<3;j++)block(lip,u*s,48.24,6.93+j*.062,.256,.07,.028);
      }
    }
  }
  // Recessed metalwork at the side of the drive. The shallow head,
  // reveal and shadow gap must remain visible at a grazing angle.
  for(const s of [-1,1]){
    const x=s*11.61;
    block(granite,x,47.758,3.342,2.087,.24,1.411);
    block(bronze,x,47.908,3.51,1.803,.121,1.097);
    block(dark,x,47.971,3.599,1.639,.034,.932);
    block(trim,x,47.886,3.273,2.243,.411,.126);
    block(trim,x,47.838,4.767,2.261,.455,.161);
    if(detailed){
      for(let j=-4;j<=4;j++)block(bronze,x+j*.175,48.009,3.586,.033,.052,.966);
      for(let j=1;j<5;j++)block(bronze,x,48.023,3.588+.19*j,1.66,.056,.037);
    }
  }
  honkanRoofs(f,m,{tile,ridge,oak,stone,trim,dark});
  museumDoors(f,tools,{stone,granite,trim,bronze,oak,dark,lip,shade});
});
