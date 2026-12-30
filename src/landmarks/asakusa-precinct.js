import {registerBuilder} from '../landmarks.js';
import {frame} from './construction.js';
import {templeRoof} from './pavilion.js';
import {paint,dark,red,old,gilt,metal,copper,black,plaster,white,stone,tile,hip,shade,wood,pair,local,lantern,column,brackets,lattice,rails,roof} from './temple-joinery.js';

// Lower buildings bordering the approach. A model keeps the same street
// address, but an overhanging roof does not push the wall into the passage.
registerBuilder('precinct-stall',(m,tools)=>{
  const f=frame(m,tools),b=f.block,w=m.footprint[0]/2,d=m.footprint[1]/2,wall=m.frontWall;
  const front=wall-.022,back=-d+1.42,h=m.small?3.24:3.275;
  const span=w-1.053,n=m.small?4:5,step=span*2/n;
  b(stone,0,(back+front)/2,-.743,span*2,front-back,1.012);
  b(wood,0,(back+front)*.5,.246,span*2,front-back,2.853);
  b(dark,0,0,2.896,2*w-1.06,2*d-1.22,.318);
  for(const s of pair){
    const g=local(f,span*s,(front+back)*.5,0,-s);
    const radius=(front-back)*.5-.065;
    g.block(plaster,0,.053,.454,radius*2,.153,2.353);
    for(const t of [-1,0,1])g.block(red,radius*t,.152,.275,.186,.161,2.75);
    lattice(g,0,.161,.41,2*radius-.242,1.461,{bars:26,rows:2,k:wood,back:dark,stock:.063});
    lattice(g,0,.156,2.162,2*radius-.285,.489,{bars:17,rows:1,k:dark,back:shade,stock:.067});
    g.block(wood,0,.197,1.917,radius*2,.204,.111);
  }
  for(let j=0;j<=n;j++){
    const x=j*step-span,v=d-.979;
    column(f,x,v,f.grade(x,v)-f.base,2.973,.103,red,false,8);
    f.solid(x,v,.114,3.016);
    b(paint,x,front,.221,.161,.211,2.776);
    b(wood,x,0,2.834,.129,d*2-.703,.173);
    if(j===n)continue;
    const a=x+step*.5;
    b(shade,a,front+.043,.981,step-.18,.102,1.703);
    b(red,a,front+.139,.961,step-.139,.138,.111);
    b(red,a,front+.134,2.527,step-.023,.164,.126);
    b(plaster,a,front+.139,.23,step-.23,.11,.638);
    b(wood,a,front+.24,.864,step,.678,.114);
    // Recessed drawers with brass pulls. No invented commercial names.
    if(j%2){
      const k=step*.187;
      for(let r=0;r<5;r++)for(let c=-2;c<=2;c++){
        b((c+r)%2?'w|#885333':wood,a+c*k,front+.156,1.092+r*.252,k-.019,.134,.229);
        if(f.detailed)b(gilt,a+c*k,front+.24,1.201+r*.252,.04,.037,.033);
      }
    }else{
      lattice(f,a,front+.172,1.154,step-.256,1.377,{bars:7,rows:2,k:wood,back:dark,stock:.061});
      for(let j=-1;j<=1;j++){
        const c=a+j*.412;
        b(gilt,c,front+.34,.973,.204,.183,.123);
        b('w|#ac8052',c,front+.36,1.092,.119,.12,.286);
      }
    }
    for(let s=-1;s<=1;s++)b(j%2?red:'w|#585770',a+s*step*.298,d-1.133,2.412,step*.285,.064,.497);
    b(white,a,d-1.096,2.479,.118,.024,.128);
  }
  for(const s of pair)b(wood,0,s*(d-1.023),2.922,2*w-.821,.299,.22);
  roof(f,tools.batch,{w:w+.124,d:d+.11,eave:h,top:m.height,s:.59,lift:.149,
    tiles:m.small?copper:tile,rich:false,ribs:false,rafterStep:.33,trim:wood});
});

// The high wing of the office is set back from the visitor desk. The
// three different pitches and heights follow one compound LOD2 record.
registerBuilder('shrine-office',(m,tools)=>{
  const f=frame(m,tools),b=f.block;
  const wall='c|#d7ceb8',base='c|#8c8072',frameKey='w|#5b4236';
  function wing(u,v,w,d,eave,hi,storeys){
    const g=local(f,u,v),bottom=.81,step=(eave-bottom)/storeys;
    g.block(base,0,0,-1.373,2*w-1.123,d*2-1.157,2.198);
    g.block(wall,0,0,bottom,2*w-1.334,d*2-1.294,eave-bottom);
    for(let k=0;k<4;k++){
      const side=local(g,0,0,0,k),front=(k%2?w:d)-.628,hw=(k%2?d:w)-.642;
      const n=Math.max(2,Math.floor(hw/1.238)),gap=2*hw/n;
      for(let j=0;j<storeys;j++){
        const y=bottom+j*step;
        side.block(frameKey,0,front+.023,y,hw*2,.151,.191);
        side.block(metal,0,front+.155,y+step-.438,hw*2+.234,.532,.096);
        for(let i=0;i<n;i++){
          const x=gap*(i+.5)-hw,h=step*.566;
          side.block(frameKey,x-gap*.5,front,y,.157,.14,step);
          side.block('c|#35434a',x,front+.037,y+step*.265,gap*.734,.071,h);
          for(let m=-1;m<=1;m++)side.block(frameKey,x+gap*.356*m,front+.112,y+step*.261,.069,.086,h);
          side.block(frameKey,x,front+.129,y+step*.421,gap*.761,.074,.083);
          side.block(frameKey,x,front+.121,y+step*.229,gap*.79,.176,.109);
        }
      }
    }
    roof(g,tools.batch,{w,d,eave,top:hi,lift:.175,s:.551,rich:false,ribs:false,trim:wood,rafterStep:.44});
  }
  wing(-12.97,2.51,6.48,5.744,13.2,m.height,4);
  wing(6.668,3.063,6.23,5.922,9.64,12.94,3);
  b(base,-3.326,2.956,-.731,7.061,8.864,1.364);
  b(wall,-3.326,2.956,.612,7.047,8.837,9.698);
  b(metal,-3.326,2.956,10.264,7.457,9.252,.342);
  b(wall,-9.27,-5.671,-.546,5.87,5.886,6.958);
  b(metal,-9.27,-5.671,6.367,6.16,6.17,.169);
  for(const y of [1.337,4.631,7.824])lattice(f,-3.229,7.421,y,5.96,1.745,{bars:14,rows:2,back:'c|#374347',k:frameKey,stock:.092});
  const porch=local(f,16.008,2.986);
  porch.block(stone,0,0,-.689,5.789,10.687,1.178);
  porch.block(plaster,0,-1.053,.442,5.513,8.467,4.948);
  for(const side of pair){
    const view=local(porch,0,0,0,-side);
    lattice(view,-1.103,2.879,1.318,7.126,2.234,{bars:13,rows:3,k:wood,back:'c|#50433b'});
    view.block(wood,0,3.227,1.114,8.842,1.182,.171);
    column(porch,side*2.536,4.568,.361,5.29,.166,wood,false,10);
  }
  roof(local(porch,0,0,0,1),tools.batch,{w:5.87,d:2.862,eave:5.42,top:6.73,s:.49,lift:.111,rich:false,trim:wood});
});

registerBuilder('shrine-stage',(m,tools)=>{
  const f=frame(m,tools),g=local(f,1.32,.22),b=g.block;
  b(stone,0,0,-.833,7.32,6.79,1.117);
  b(dark,0,0,.273,7.27,6.72,1.041);
  b('w|#b1865e',0,0,1.282,7.649,7.018,.223);
  b(wood,0,-3.069,1.48,6.597,.376,3.561);
  b(shade,0,0,4.883,7.196,6.853,.381);
  for(const s of pair){
    for(const t of [-1,0,1]){
      column(g,t*3.017,s*2.968,1.485,4.857,.133,wood,false,12);
      const k=local(g,0,0,0,s>0?0:2);
      brackets(k,t*3.017,2.968,4.46,.182,false,2);
    }
    b(wood,0,s*2.971,4.341,7.167,.342,.238);
    rails(local(g,0,0,0,s),-3.4,3.4,3.497,1.502,.619,1.7,old);
    rails(g,s<0?-3.59:1.889,s<0?-1.889:3.59,3.397,1.502,.619,1.7,old);
    lattice(g,s*1.48,-2.862,1.582,2.919,2.61,{bars:12,rows:5,k:wood,back:plaster});
    for(let j=0;j<=6;j++)b('w|#504361',s*(.219+j*.484),3.159,3.59,.472,.04,.801);
  }
  roof(local(g,0,0,0,1),tools.batch,{w:4.562,d:4.481,hipW:3.148,hipD:2.937,top:m.height,eave:5.16,join:5.68,s:.615,lift:.307,trim:wood});
  const annex=local(f,-3.839,-1.656);
  annex.block(plaster,0,0,-.6,3.302,4.094,5.184);
  roof(annex,tools.batch,{w:2.215,d:2.376,eave:4.56,top:6.33,lift:.155,s:.455,rich:false,trim:wood});
});

registerBuilder('shrine-storehouse',(m,tools)=>{
  const f=frame(m,tools),g=local(f,1.123,-1.396),b=g.block;
  b(stone,0,0,-.86,11,8.36,1.486);
  b(plaster,0,0,.591,10.81,8.16,4.876);
  for(const i of [-1,0,1]){
    const x=i*3.419;
    b(wood,x,4.175,.589,3.277,.278,3.633);
    for(const t of pair){
      const u=x+t*.783;
      b(old,u,4.373,.671,1.498,.158,3.346);
      for(let j=-2;j<=2;j++)b(red,u+j*.267,4.448,.732,.046,.044,3.174);
      for(const h of [1.05,2.323,3.584])b(metal,u,4.491,h,1.486,.092,.149);
      b(black,x+t*.161,4.57,2.234,.118,.119,.288);
    }
  }
  b(dark,0,4.174,4.133,11.309,1.4,.292);
  b(hip,0,4.364,4.361,11.565,1.766,.167);
  templeRoof(tools.batch,g.pt,{iw:2.948,id:.1,yTop:m.height,ow:5.771,od:4.737,yEave:5.481,
    roofKey:tile,fascia:wood,soffit:dark,rafter:wood,lift:.273,thick:.238,tiles:'profile'});
  f.block(plaster,-5.54,.11,-.678,3.074,5.126,4.619);
  f.block(hip,-5.54,.11,3.906,3.764,5.358,.212);
});

// The mapped koban used to receive an unrelated retail name. A small
// neighbourhood office with a recessed window and lantern replaces it.
registerBuilder('asakusa-koban',(m,tools)=>{
  const f=frame(m,tools),b=f.block;
  b(stone,0,0,-.638,6.752,3.171,1.223);
  b(plaster,0,0,.548,6.612,3.081,2.703);
  const pane='c|#415559';
  for(const s of pair) {
    lattice(local(f,s*3.326,0,0,-s),0,0,.917,2.654,1.817,{bars:5,rows:2,stock:.077,k:metal,back:pane});
    const wall=local(f,0,1.573*s,0,s>0?0:2);
    for(let i=-1;i<=1;i++){
      const y=i?1.014:.098;
      lattice(wall,i*2.079,.056,y,1.847,2.618-y,{bars:4,rows:2,k:metal,back:pane});
    }
    wall.block(wood,0,0,2.766,6.853,.282,.276);
    wall.pole('v|#d43425',0,.2,2.797,3.074,.173,.098,10);
  }
  templeRoof(tools.batch,f.pt,{iw:2.216,id:.019,ow:3.621,od:1.967,yEave:3.216,yTop:m.height,
    roofKey:tile,fascia:wood,soffit:dark,thick:.155,lift:.194,tiles:'profile'});
});
