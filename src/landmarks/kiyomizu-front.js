import {registerBuilder} from '../landmarks.js';
import {frame} from './construction.js';
import {local,roof,rails,brackets,column} from './temple-joinery.js';
import {templeRoof} from './pavilion.js';

// Exterior reconstruction only: vermilion timber and light upper panels,
// dark cypress-bark gate roof and tiled pagoda roof. No copied image,
// ornamental painting, statuary or temple crest.
const paint='v|#b7482b',dark='w|#823521',red='v|#a23c25',
  ink='c|#382e29',plaster='p|#eee4d1',stone='g|#b0a792',
  stoneCap='g|#c4baaa',green='c|#376c61',gold='au|#c39a4c',
  tile='r|kawara|#54585d',bark='r|slate|#574e43',metal='u|#555b5b',pair=[-1,1];
function sides(f,w,d,fn){
  fn(f,w,d,0);fn(local(f,0,0,0,2),w,d,2);
  fn(local(f,0,0,0,1),d,w,1);fn(local(f,0,0,0,-1),d,w,-1);
}
function capBeam(f,w,d,y,k=paint){
  sides(f,w,d,(g,a,v)=>{g.block(k,0,v,y,2*a+.22,.28,.27);});
}
function diamondScreen(f,u,v,y,w,h){
  const b=f.block;
  b(ink,u,v-.14,y,w,.16,h);
  for(const t of pair){
    const pitch=f.detailed?.18:.32,n=Math.ceil((w+h)/pitch);
    for(let i=0;i<=n;i++){
      const c=u-w/2+i*pitch-(t<0?h:0);
      // Clip diagonal slats to the actual rectangular opening.
      // Parameterise x=c-t*s using a sign-specific valid interval.
      const lo=t>0?Math.max(0,c-u-w/2):Math.max(0,u-w/2-c);
      const hi=t>0?Math.min(h,c-u+w/2):Math.min(h,u+w/2-c);
      if(hi>lo+.025)f.rod(green,[c-t*lo,v,y+lo],[c-t*hi,v,y+hi],.032);
    }
  }
  for(const y0 of [y,y+h-.09])b(paint,u,v+.02,y0,w+.06,.12,.115);
  for(const t of pair)b(paint,u+t*w/2,v+.022,y,.12,.13,h);
}
function upperPanels(f,w,d,y,h,n=3,m=2){
  sides(f,w,d,(g,a,v,turn)=>{
    const k=turn%2===0?n:m,dx=2*a/k;
    for(let i=0;i<k;i++){
      const u=-a+dx*(i+.5);g.block(plaster,u,v-.08,y+.16,dx-.18,.16,h-.3);
      g.block(red,u,v+.015,y+h*.42,dx-.06,.15,.103);
      g.block(red,u,v+.035,y+h*.69,dx-.06,.13,.14);
      if(turn%2===0 && i===Math.floor(k/2) && h>1.4){
        g.block(ink,u,v+.04,y+.23,dx*.37,.15,h*.41);
        for(let j=0;j<7;j++)g.block(green,u+dx*.045*(j-3),v+.12,y+.26,.035,.057,h*.36);
      }
    }
    for(let i=0;i<=k;i++){
      const x=a*(2*i/k-1);
      if(i<k||turn%2===0)g.block(paint,x,v,y,.18,.24,h+.07);
      brackets(g,x,v,y+h-.34,.18,true,2);
    }
    g.block(paint,0,v,y,a*2+.17,.32,.19);
    g.block(paint,0,v,y+h-.15,a*2+.22,.31,.18);
  });
}
function tails(f,w,d,y,lift,s=.9){
  sides(f,w,d,(g,a,v)=>{
    const n=Math.min(100,Math.ceil(a*2/(f.detailed?.22:.56)));
    for(let j=0;j<n;j++){
      const u=a*(2*(j+.5)/n-1),h=y+lift*Math.pow(Math.abs(u/a),2.4)-.24*s;
      g.rod(red,[u*.94,v-.89*s,h-.1*s],[u,v-.07,h],.112*s);
      g.block(gold,u,v-.04,h-.065*s,.091*s,.039,.096*s);
    }
  });
}

registerBuilder('kiyomizu-niomon',(m,ctx)=>{
  const f=frame(m,ctx),b=f.block,s=ctx.surface;
  const w=m.width/2,d=m.depth/2,xs=[-w,-2.13,2.13,w],r=.29;
  // Preserve the mapped sloping approach and the original stair path.
  // All feet find local grade; do not add an invisible level platform in
  // the central passage. Side stone thresholds are separate solids.
  for(const u of xs)for(const v of [-d,d]){
    const low=f.grade(u,v)-f.base;
    column(f,u,v,low,5.7,r,paint,false,f.detailed?16:10);
    f.solid(u,v,.38,6.08);
  }
  for(const side of pair){
    const u=side*(w+2.13)/2,hw=(w-2.13)/2;
    const lo=Math.min(...pair.flatMap(t=>pair.map(v=>f.grade(u+t*hw,v*d))))-f.base-.12;
    const hi=Math.max(f.grade(u,0)-f.base+.23,.31);
    b(stone,u,0,lo,2*hw-.08,2*d+.08,hi-lo);
    b(stoneCap,u,0,hi-.1,2*hw+.07,2*d+.16,.1);
    // A screened, recessed flanking chamber, not a reproduction of the statues.
    b(ink,u,0,hi,2*hw-.2,.19,4.35-hi);
    for(const t of pair){
      const g=local(f,0,0,0,t>0?0:2);
      diamondScreen(g,side*t*(w+2.13)/2,d-.035,hi+.26,2*hw-.16,Math.max(2.6,4.08-hi));
    }
    for(const x of [side*w,side*2.13]){
      b(paint,x,0,hi,.18,2*d,4.36-hi);
      const [a,z]=f.xy(x,-d),[c,n]=f.xy(x,d);
      s.solids.as('wall').segment(a,z,c,n,.21,6.0,f.base+lo);
    }
    const [a,z]=f.xy(u,-d),[c,n]=f.xy(u,d);
    s.solids.as('wall').segment(a,z,c,n,hw-.01,5.4,f.base+lo);
  }
  for(const t of pair){
    const g=local(f,0,0,0,t>0?0:2);
    // Three structural bays, the central gate stays open from front to back.
    for(let j=0;j<3;j++){
      const [x0,x1]=xs.slice(j,j+2),u=(x0+x1)/2;
      g.block(plaster,u,d-.075,4.35,x1-x0-.16,.19,.76);
      g.block(red,u,d+.005,4.27,x1-x0+.06,.26,.19);
      g.block(red,u,d+.005,4.84,x1-x0+.06,.28,.22);
    }
    for(const u of xs)brackets(g,u,d,5.0,.25,true,2);
    g.block(ink,0,d,5.75,2*w+.43,.29,.19);
  }
  for(const side of pair){
    const g=local(f,0,0,0,side);
    g.block(plaster,0,w-.08,4.34,2*d-.12,.21,.74);
    g.block(red,0,w,4.24,2*d+.15,.26,.19);
    for(const u of [-d,d])brackets(g,u,w,5.0,.245,true,2);
  }
  b(paint,0,0,5.8,2*w+.48,2*d+.45,.34);
  b(ink,0,0,6.14,2*w+.82,2*d+1.15,.16);
  // A continuous upper gallery, not another full roof.
  sides(f,5.46,3.14,(g,a,v)=>rails(g,-a,a,v,6.27,.72,1.32,paint,false));
  upperPanels(f,4.55,2.3,6.23,3.17,3,2);
  roof(f,ctx.batch,{w:8.12,d:5.83,hipW:5.88,hipD:2.97,top:m.height,eave:9.75,
    join:10.87,lift:.63,s:.86,rich:true,tiles:bark,trim:paint,rafterStep:.22,ribs:false});
});

registerBuilder('kiyomizu-sanjunoto',(m,ctx)=>{
  const f=frame(m,ctx),b=f.block;
  const lo=Math.min(...pair.flatMap(a=>pair.map(v=>f.grade(a*4.6,v*4.6))))-f.base-.18;
  const floor=Math.max(.69,...pair.flatMap(a=>pair.map(v=>f.grade(a*4.6,v*4.6)-f.base+.34)));
  b(stone,0,0,lo,9.5,9.5,floor-lo);
  b(stoneCap,0,0,floor-.12,9.67,9.67,.12);
  // The first, second and third roofs have broad, gradually tapering
  // eaves. The 13 m mapped envelope is the outer first roof, not wall width.
  const stories=[
    {y:floor,body:3.35,r:6.44,eave:7.91,top:10.16,next:2.87},
    {y:10.12,body:2.73,r:5.66,eave:14.42,top:16.36,next:2.28},
    {y:16.31,body:2.26,r:4.99,eave:20.45,top:23.62,next:.17}
  ];
  for(let k=0;k<stories.length;k++){
    const {y,body,r,eave,top,next}=stories[k],h=eave-y-.97,bal=body+.63;
    b(red,0,0,y-.06,2*bal,2*bal,.16);
    sides(f,bal,bal,(g,a,v)=>rails(g,-a,a,v,y+.11,.65,1.35,paint,false));
    sides(f,body,body,(g,a,v,turn)=>{
      const dx=a*2/3;
      for(let i=0;i<3;i++){
        const u=dx*(i-1),w=dx-.22;
        g.block(paint,u,v-.12,y+.12,w,.23,h-.2);
        g.block(plaster,u,v-.08,y+h*.72,w-.05,.18,h*.20);
        if(i===1){
          g.block(red,u,v+.015,y+.14,w*.78,.11,h*.59);
          g.block(ink,u,v+.087,y+.14,.039,.045,h*.58);
          for(const a of pair)g.block(gold,u+a*.10,v+.105,y+h*.32,.043,.05,.11);
        }else{
          g.block(green,u,v+.03,y+h*.27,w*.73,.09,h*.36);
          for(let j=0;j<6;j++)g.block(ink,u+w*.12*(j-2.5),v+.09,y+h*.28,.034,.034,h*.33);
          g.block(red,u,v+.04,y+h*.62,w,.14,.10);
        }
        // Thin horizontal ocher bands hint at multicolour framing without
        // reproducing sacred paintings or invented inscriptions.
        g.block(gold,u,v+.13,y+h*.68,w,.05,.055);
      }
      for(let i=0;i<=3;i++){
        const u=a*(2*i/3-1);
        if(i<3||turn%2===0)column(g,u,v,y,y+h,.14+(2-k)*.027,paint,false,12);
        brackets(g,u,v,eave-1.07,.24-k*.023,true,3);
      }
      g.block(red,0,v,eave-1.05,a*2+.32,.30,.24);
    });
    templeRoof(ctx.batch,f.pt,{iw:next,id:next,yTop:top-.08,ow:r,od:r,yEave:eave,
      roofKey:tile,fascia:paint,soffit:red,hip:metal,lift:.5-k*.07,
      thick:.24,tiles:f.detailed?'profile':false});
    tails(f,r,r,eave,.5-k*.07,1-k*.1);
  }
  // Separate sōrin: base flared above the final roof, nine rings and
  // a tapering openwork-shaped finial. Sizes are visual estimates.
  const y=23.55,z=m.height;
  f.pole(metal,0,0,y,y+.53,.69,.40,16);
  f.pole(metal,0,0,y+.45,z-.3,.16,.075,12);
  for(let i=0;i<9;i++){
    const at=y+1.07+i*.43,r=.49-i*.027;
    f.pole(metal,0,0,at-.055,at+.07,r,r,16);
  }
  for(const a of pair){
    f.rod(metal,[a*.11,0,z-1.52],[a*.42,0,z-.99],.065);
    f.rod(metal,[0,a*.11,z-1.52],[0,a*.42,z-.99],.065);
    f.rod(metal,[a*.42,0,z-.99],[0,0,z-.28],.065);
    f.rod(metal,[0,a*.42,z-.99],[0,0,z-.28],.065);
  }
  f.pole(metal,0,0,z-.32,z-.13,.18,.11,12);
  f.pole(gold,0,0,z-.13,z,.11,.02,10);
});
