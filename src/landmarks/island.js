// The buildings of Itsukushima are carried on piles, not a made-up
// island. A single frame gives the sight line from the shrine to the sea.
import {registerBuilder} from '../landmarks.js';
import {frame} from './construction.js';
import {local,pair,roof,lattice,brackets,plaster,shade,white,metal} from './temple-joinery.js';
import {vermilion,oldRed,under,ink,bark,bronze,landing,fence,gallery,bronzeLamp,quayFrame} from './sea-timber.js';
import {footprintAt} from './site.js';

const ridge='c|#403b34', cypress='w|#8e5a36', cedar='w|#74432c', sand='c|#d2b884';
const blue='u|#536964';

function railEdge(f,surface,x0,z0,x1,z1,h=.83){
  if(Math.abs(x1-x0)>.01)fence(f,surface,Math.min(x0,x1),Math.max(x0,x1),z0,h);
  else fence(local(f,x0,0,0,1),surface,Math.min(z0,z1),Math.max(z0,z1),0,h);
}
function footing(f,s,x,z,r,high){
  s.solids.as('post').circle(...f.xy(x,z),r,high,f.base-.13);
}
function post(f,s,x,z,top,r,finish,free=false){
  const q=finish===vermilion?oldRed:cedar;
  f.block(finish,x,z,-.02,r,r,top);
  f.block(metal,x,z,-.04,r+.05,r+.05,.27);
  f.block(ink,x,z,.213,r+.065,r+.065,.029);
  f.block(q,x,z,top-.42,r*1.74,r+.02,.161);
  f.block(q,x,z,top-.247,r+.06,r*2.31,.168);
  f.block(under,x,z,top-.079,r*1.81,r*1.144,.094);
  if(!free)footing(f,s,x,z,r*.58,top);
}

// A shallow two-sided cypress roof, with a second course of projecting
// eaves where the plan calls for an irimoya rather than a gable.
function canopy(ctx,f,w,d,top,eave,finish,hip=false,rake=.36){
  const s=Math.min(1.17,Math.max(.49,d/8));
  roof(f,ctx.batch,{w:w*.5,d:d*.5,top,eave,
    ...(hip?{hipW:w*.339,hipD:d*.286,join:eave+(top-eave)*.244}:{}),
    tiles:bark,trim:finish,s,lift:rake,rich:!!f.detailed,rafterStep:.42,ribs:false});
  for(const side of pair){
    f.block(ridge,0,side*d*.498,eave-.159*s,w*.87,.18*s,.16*s);
    if(f.detailed){
      const n=Math.floor(w/.415);
      for(let j=0;j<n;j++){
        const x=w*((j+.5)/n-.5)*.92;
        const lift=Math.pow(Math.abs(2*x/w),2.4)*rake;
        f.rod(cypress,[x,side*d*.316,eave+.11*s],[x,side*d*.494,eave-.237*s+lift],.091*s);
        f.block(sand,x,side*d*.493,eave-.277*s+lift,.099*s,.089*s,.091*s);
      }
    }
  }
}

function screens(ctx,f,u,v,w,h,count,finish,whitePanels=false,closed=true){
  const dx=w/count;
  for(let j=0;j<count;j++){
    const x=u-w*.5+(j+.5)*dx;
    const pilaster=whitePanels&&(j===0||j===count-1||j%3===1);
    f.block(pilaster?plaster:shade,x,v-.07,.125,dx,.137,h-.125);
    if(!pilaster)lattice(f,x,v+.015,.34,dx-.144,h*.697,{k:finish===vermilion?oldRed:cedar,rows:5,bars:Math.min(12,Math.max(6,Math.floor(dx/.233))),back:null});
    f.block(finish,x,v,h*.812,dx,.179,.173);
    f.block(under,x,v+.018,.198,dx,.196,.121);
    f.block(finish,x-dx*.5,v+.04,0,.134,.175,h);
    if(pilaster)f.block(cedar,x,v,.89,dx,.151,.089);
  }
  if(closed)ctx.surface.solids.as('wall').segment(...f.xy(u-w/2,v),...f.xy(u+w/2,v),.115,h+.34,f.base-.1);
}

// Long main hall, narrow connector and the transept behind the open
// worship space. Rear doors and white infill are not the public entrance.
function house(ctx,f,w,d,eave,high,n,{bare=false,hip=true,big=false,overhang=1.65,deck=true}={}){
  const k=bare?cypress:vermilion,x=w*.5-overhang,z=d*.5-overhang;
  const cap=eave-.34;
  if(deck)landing(f,ctx.surface,0,0,w-1.35,d-1.35,{light:true});
  for(const sign of pair){
    const a=local(f,0,0,0,sign===1?0:2);
    screens(ctx,a,0,z,2*x,cap,n,k,true);
    for(let i=0;i<=n;i++){
      const p=2*x*(i/n-.5);
      post(a,ctx.surface,p,z,cap+.07,big?.318:.224,k,true);
      if(big&&f.detailed)brackets(a,p,z,cap-.14,.57,false,2);
    }
    a.block(k,0,z,cap-.08,w-.72,.388,.276);
    a.block(under,0,z,eave-.131,w-.64,.471,.107);
    a.block(k,0,z-1.2,eave-.303,w-.55,1.7,.114);
    const flank=local(f,0,0,0,sign);
    screens(ctx,flank,0,x,2*z,cap,Math.max(2,Math.round(2*z/3)),k,true);
    flank.block(k,0,x,cap-.08,d-.82,.355,.242);
  }
  f.block(under,0,0,eave-.28,w-1.6,d-1.8,.144);
  canopy(ctx,f,w,d,high,eave,k,hip,big?.59:.296);
}

// Haraiden is entered from the gable end. The uninterrupted transverse
// path at the back also connects the two galleries.
function haraiden(ctx){
  const {surface}=ctx,f=local(ctx.f,.73,-14.74);
  const h=5.14;
  landing(f,surface,0,0,13.92,17.44,{along:true,light:true});
  for(const sign of pair){
    const x=sign*5.29;
    const a=local(f,0,0,0,sign);
    for(let i=0;i<=6;i++){
      const z=7.51*(i/3-1);
      // Central passage, including the entrances from both corridors.
      if(i===1)continue;
      post(f,surface,x,z,h-.19,.292,vermilion);
      if(f.detailed)brackets(a,z*sign,-5.29,h-.316,.62,false,2);
      f.block('w|#99391f',0,z,h-.319,11.29,.217,.23);
    }
    f.block(oldRed,x,0,h-.323,.272,17.81,.302);
    f.block(vermilion,x,0,h-.038,.373,17.9,.177);
    f.block(under,x,0,h+.119,.496,17.66,.132);
    for(const z of [-5.9,-1.2,3.4,6.3])bronzeLamp(f,x*.805,z,h-.31,1.29,ctx.lit);
    // Three bays across the gable. Keep a line of travel on either side.
    post(f,surface,sign*1.764,7.51,h-.17,.304,vermilion);
    const side=local(f,0,0,0,sign);
    fence(side,surface,sign>0?-2.33:-6.78,sign>0?6.78:2.33,-5.903,.83);
  }
  f.block(vermilion,0,7.55,h-.394,12.42,.375,.315);
  f.block(under,0,7.55,h-.072,12.69,.459,.143);
  f.block(white,0,7.556,h+.019,11.269,.552,.071);
  f.block(cedar,0,0,h-.20,10.82,15.68,.117);
  canopy(ctx,local(f,0,0,0,1),18.52,16.33,11.34,h,vermilion,true,.58);
  // Eight rows of receding joists and the dark space between them.
  for(let i=-9;i<=9;i++)f.block(cypress,0,i*.812,h-.369,10.651,.105,.18);
  for(let i=-3;i<=3;i++){
    const x=i*1.506;
    f.block(oldRed,x,7.816,h+.107,.104,.082,.536);
    if(i&&f.detailed)f.block('c|#b49a62',x,7.891,h+.282,.115,.055,.138);
  }
  f.rod('w|#b2986a',[-1.66,7.68,h-1],[0,7.68,h-1.22],.053);
  f.rod('w|#b2986a', [0,7.68,h-1.22],[1.66,7.68,h-1],.053);
  for(let i=-2;i<=2;i++)for(let j=0;j<3;j++)f.block(white,.67*i+.035*(j%2),7.7,h-1.34+.087*Math.abs(i)-j*.107,.113,.021,.128);
}

function floatingLight(ctx,f,x,v,s=1){
  f.block('course|pearl',x,v,-.07,.628*s,.628*s,.233);
  f.pole('course|pearl',x,v,.16,.34,.432*s,.318*s,8);
  f.pole(blue,x,v,.311,.515,.206*s,.132*s,10);
  f.pole(bronze,x,v,.517,1.478*s,.106*s,.089*s,10);
  f.pole(blue,x,v,1.452*s,1.59*s,.137*s,.326*s,10);
  f.pole(bronze,x,v,1.59*s,1.69*s,.377*s,.328*s,8);
  bronzeLamp(f,x,v,2.274*s,1.57*s,ctx.lit);
  footing(f,ctx.surface,x,v,.32*s,2.58*s);
}

function stages(ctx){
  const {f,surface}=ctx;
  landing(f,surface,0,3.45,44,20.5,{light:true});
  // Walkways run back along the sides, leaving open water either side
  // of the hall. OSM's path continues onto the narrow projection.
  for(const side of pair){
    landing(f,surface,side*17.52,-12.48,5.69,11.63,{along:true,y:-.008});
    railEdge(f,surface,side*14.81,-16.91,side*14.81,-7.24);
    railEdge(f,surface,side*20.21,-16.91,side*20.21,-7.24);
    railEdge(f,surface,side*21.85,-6.6,side*21.85,13.37);
    railEdge(f,surface,side*6.61,-6.61,side*14.6,-6.61);
    railEdge(f,surface,side*20.36,-6.61,side*21.79,-6.61);
    railEdge(f,surface,side*2.71,13.52,side*6.22,13.52);
    for(const t of [4.67,13.63,20.3])floatingLight(ctx,f,t*side,12.93,.97);
  }
  landing(f,surface,0,20.21,5.36,13.32,{along:true,y:.007});
  for(const sign of pair){
    railEdge(f,surface,2.55*sign,13.64,2.55*sign,26.7,.71);
    floatingLight(ctx,f,2.18*sign,26.31,.966);
  }
  railEdge(f,surface,-2.54,26.72,2.54,26.72,.71);
  // Raised dance stage. Approach the perimeter; no clipping into the
  // platform, no fictitious through route across the lacquered railing.
  for(let row=-3;row<=3;row++)
    surface.solids.as('wall').segment(...f.xy(-2.19,row*.84),...f.xy(2.19,row*.84),.483,.79,f.base);
  f.block(oldRed,0,0,0,5.305,5.956,.62);
  f.block(ink,0,0,.116,5.46,6.12,.099);
  f.block(vermilion,0,0,.475,5.59,6.29,.148);
  f.block(ink,0,0,.63,5.613,6.324,.055);
  f.block('w|#965736',0,0,.685,5.57,6.27,.094);
  for(const side of pair){
    fence(f,surface,-2.65,2.65,side*3,.68,{foot:.779,gilt:true,span:1.84});
    fence(local(f,0,0,0,1),surface,-3,3,side*2.65,.68,{foot:.779,gilt:true,span:1.92});
    surface.solids.as('wall').segment(...f.xy(-2.7,side*3.1),...f.xy(2.7,side*3.1),.105,1.5,f.base);
    surface.solids.as('wall').segment(...f.xy(side*2.7,-3.1),...f.xy(side*2.7,3.1),.105,1.5,f.base);
    for(let j=0;j<=5;j++){
      f.block('c|#ba9352',side*2.68,j-2.5,.288,.064,.137,.112);
      f.block('c|#bb9b53',j-2.5,side*3.013,.298,.137,.061,.127);
    }
  }
}

// The two small performance pavilions look in towards the stage.
// The pairs of side shrines face inland on their own raised platforms.
function sideStructures(ctx,has){
  const {f,surface}=ctx;
  for(const sign of pair){
    if(has(sign>0?'left':'right')){
      const a=local(f,17.27*sign,10.999,0,-sign);
      for(const x of [-1.75,1.75])for(const z of [-4.11,0,4.11])post(a,surface,x,z,2.87,.185,vermilion);
      screens(ctx,a,0,-4.1,3.55,2.73,2,oldRed,true);
      canopy(ctx,local(a,0,0,0,1),11.23,5.57,5.78,3.06,oldRed,true);
      for(const j of pair)fence(local(a,0,0,0,1),surface,-4.11,4.11,1.76*j,.69);
    }
    if(has(sign>0?'left-gate':'right-gate')){
      const a=local(f,sign*8.67,15.03,0,2);
      landing(a,surface,0,0,4.75,4.84,{y:-.018,light:true});
      house(ctx,a,5.45,5.18,2.82,5.35,2,{overhang:1.14,deck:false});
    }
  }
}

// The auxiliary shrine faces the connecting east corridor. Each wing
// and side hall is added only after its own plan has been identified.
function neighbouringHalls(ctx,has){
  const {f,surface}=ctx;
  if(has('guest')){
    const guest=local(f,-52.51,-9.94,0,-1);
    house(ctx,local(guest,0,-5.66),24.22,13.63,4.86,10.67,7,{big:true});
    canopy(ctx,local(guest,0,8.64,0,1),10.71,13.21,8.51,4.02,vermilion,true);
    landing(guest,surface,0,8.14,10.72,11.94,{light:true});
    for(const side of pair)for(const z of [4.06,12.87])post(guest,surface,side*4.69,z,3.83,.231,vermilion);
  }
  if(has('guest-nave'))house(ctx,local(f,-73.54,-11.76,0,-1),20.42,15.66,4.78,9.72,5,{hip:false});
  if(has('guest-link'))canopy(ctx,local(f,-64.9,-10.3,0,1),12.43,2.56,5.65,4.17,oldRed);
  if(has('guest-front')){
    // The gallery passes through the worship bay. Keep the transverse
    // openings unblocked and put the hanging fixtures above head height.
    const bay=local(f,-52.61,9.64,0,1);
    landing(bay,surface,0,0,8.65,6.63,{y:-.022,light:true});
    canopy(ctx,bay,10.34,8.46,6.67,3.81,vermilion,true);
    for(const side of pair){
      for(let j=0;j<=3;j++)post(bay,surface,(j-1.5)*2.54,side*2.88,3.66,.265,vermilion);
      bay.block(oldRed,0,side*2.88,3.422,8.78,.301,.235);
      fence(bay,surface,-3.79,3.79,side*2.98,.81);
      bronzeLamp(bay,0,side*2.24,3.56,.99,ctx.lit);
    }
  }
  if(has('guest-side'))house(ctx,local(f,-58.19,19.62,0,-1),7.65,5.49,3.4,6.17,3,{overhang:1.11});
  if(has('asazaya'))house(ctx,local(f,-52.59,-55.25),23.25,12.8,4.16,7.99,6,{hip:false});
  if(has('asazaya-link'))canopy(ctx,local(f,-43.55,-62.81),5.28,3.52,4.96,3.22,oldRed);
  if(has('daikoku'))house(ctx,local(f,26.03,-57.19),12.88,11.89,4.09,7.86,3);
  if(has('tenjin'))house(ctx,local(f,45.5,-63.92),10.19,9.42,3.78,7.37,3,{bare:true,hip:false});
  if(has('tenjin-link'))canopy(ctx,local(f,36.3,-62.6),8.72,4.95,5.04,3.58,cypress);
  if(has('noh-room'))house(ctx,local(f,67.26,-9.49),17.47,14.14,3.86,7.35,5,{bare:true,hip:false});
  if(has('noh')){
    const n=local(f,48.62,-24.39,0,1);
    landing(n,surface,0,0,8.77,8.77,{light:true});
    for(const x of [-3.61,3.61])for(const z of [-3.52,3.52])post(n,surface,x,z,4.02,.259,cypress);
    screens(ctx,n,0,-3.56,7.22,3.93,3,cedar,true);
    canopy(ctx,local(n,0,0,0,1),11.83,11.43,8.7,4.16,cypress,true);
    const link=quayFrame(ctx,52,-21.8,61.89,-14.78);
    landing(link,surface,0,0,12.27,2.83,{light:true});
    canopy(ctx,link,13.38,3.7,4.91,3.2,cypress);
  }
}

function gateRamp(ctx,a,b,c,d){
  const f=quayFrame(ctx,a,b,c,d),L=Math.hypot(c-a,d-b),x=L/2;
  const diff=f.grade(x,0)-f.base;
  if(!Number.isFinite(diff)||Math.abs(diff)>3.25)return;
  const points=[[-x-.25,0],[x,diff]].map(([u,y])=>[...f.xy(u,0),y+f.base]);
  ctx.surface.addPlatform(points,3.8,'gallery');
  const n=Math.max(4,Math.ceil(L/.29));
  for(let i=0;i<n;i++){
    const t=(i+.5)/n;
    f.block('w|#956748',L*(t-.5),0,diff*t-.145,L/n-.011,3.81,.146);
  }
  for(const side of pair){
    f.rod(oldRed,[-x,1.82*side,.927],[x,1.82*side,diff+.927],.112);
    ctx.surface.solids.as('bridge_rail').segment(...f.xy(-x,1.82*side),...f.xy(x,1.82*side),.081,Math.abs(diff)+1.47,f.base+Math.min(0,diff));
  }
}

registerBuilder('island-sanctuary',(m,tools)=>{
  const {site,surface,scene,batch}=tools;
  const sea=surface.terrain?.ocean?.y??surface.waterAt(site.x,site.z);
  const level=Number.isFinite(sea)?sea:surface.heightAt(site.x,site.z);
  const deckY=level+2.12;
  const f=frame(m,tools,deckY);
  const ctx={m,f,surface,batch,tools,lit:!!tools.night};
  const members=new Set();
  for(const q of site.near)tools.replace(q);
  for(const item of m.shelters){
    const q=footprintAt(scene,tools.info,item);
    if(q&&!tools.taken?.has(q.i)&&surface.publicRoofs?.get(q.b)?.id===item.id){
      tools.replace(q);members.add(item.id);
    }
  }
  const has=id=>members.has('itsukushima-'+id);
  stages(ctx);
  haraiden(ctx);
  house(ctx,local(f,-.67,-33.54),35.71,20.01,6.81,13.65,10,{big:true,overhang:2.86});
  if(has('heiden'))canopy(ctx,local(f,.18,-44,0,1),2,11.15,6.8,6.34,oldRed);
  house(ctx,local(f,.094,-53.99),32.12,18.82,5.87,12.31,8,{hip:false,big:true,overhang:2.67});
  if(has('east')){
    gallery(ctx,[[-52.95,20.22],[-48.84,-44.95],[-25.07,-44.65],[-25.07,-19.24],[-5.61,-19.24]],
      [[4,1,3.42,12.71],[1,1,22.4,37.7]],'east');
    gateRamp(ctx,-52.95,20.22,-57.06,30.75);
  }
  if(has('west')){
    gallery(ctx,[[6.68,-19.21],[24.42,-19.21],[24.42,-45.62],[67.86,-45.62],[67.86,-21.53],[112.96,-22.24]],
      [[1,1,7.12,15.89],[3,-1,38.4,43.5]],'west');
    gateRamp(ctx,112.96,-22.24,118.25,-22.24);
  }
  sideStructures(ctx,has);
  neighbouringHalls(ctx,has);
  surface.maritime={x:site.x,z:site.z,deck:deckY,water:level,parts:[...members],axis:m.facing};
  const waypoint=(id,name,names,height,view,path,target)=>{
    (surface.viewpoints||=[]).push({owner:m.id,id,name,names,x:site.x,z:site.z,
      height,facing:m.facing,view,marine:true,approachPath:path,target});
  };
  waypoint('itsukushima-pier','火焼前から大鳥居',['厳島神社 大鳥居','宮島 大鳥居','Hitasaki · Great Torii'],16.6,[0,17.32,0,181],5.6,'itsukushima-torii');
  if(has('east'))waypoint('itsukushima-east-walk','東廻廊',['厳島神社 東廻廊','East corridor'],3.6,[-25.07,-35.28,-25.07,-19.64],6);
  const clear=surface.landmarkWalk;
  surface.landmarkWalk=(x,z)=>surface.decks[surface.deck.at(x,z)-1]?.kind==='gallery'||!!clear?.(x,z);
  (scene.quiet ||= []).push({x:site.x,z:site.z,r:63});
});
