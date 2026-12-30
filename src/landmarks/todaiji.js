// Nara. The outer seven-bay mokoshi surrounds a five-bay core. Each wing
// is registered separately so a clipped map keeps its original buildings.
import {registerBuilder} from '../landmarks.js';
import {C} from '../surface.js';
import {frame} from './construction.js';
import {templeRoof} from './pavilion.js';
import {red,gilt,metal,black,plaster,white,stone,shade,pair,local,column,lattice,rails,roof} from './temple-joinery.js';

const tim='w|#65402d',sun='w|#87573a',aged='w|#4b3023',recess='c|#1c1611';
const tile='r|kawara|#535454',cap='c|#424446',patina='u|#537260',brass='au|#dfa839';
const lacquer='port|vermilion',pale='g|#b2aa9d',rim='g|#8a8379';
const wall=(f,s,x,z,u,v,r,h)=>s.solids.as('wall').segment(...f.xy(x,z),...f.xy(u,v),r,h+4,f.base-4);

// Built-up outriggers cut through the outer columns. A narrow warm end
// face catches the light at grazing angles under the roof.
function bearing(f,x,z,y,k,n){
  const b=(m,u,v,a,w,d,h)=>f.block(m,x+k*u,z+k*v,y+k*a,w*k,d*k,h*k);
  b(aged,0,0,0,1.24,1.45,.38);
  for(let i=0;i<n;i++){
    const v=i*.92,j=i*.62+.36,w=1.3+.133*i;
    b(tim,0,v*.5+.5,j,.437,v+1.61,.316);
    b(sun,0,v+1.308,j+.016,.358,.061,.252);
    b(aged,0,v+.9,j+.266,w*2,.418,.251);
    b(tim,0,v+.9,j+.502,.566,.495,.219);
    if(!f.detailed)continue;
    for(const s of pair)b(tim,s*(w-.246),v+.9,j+.496,.412,.472,.204);
  }
  b(aged,0,n*.92,n*.62+.31,3.6,.554,.28);
}

function hallWall(f,span,n,depth,height,upper,front){
  const b=f.block,bay=span/n;
  // Leave a real opening in the front wall. A closed superficial door
  // would block the view through the central bay to the bronze.
  for(let i=0;i<n;i++){
    const x=(i-(n-1)*.5)*bay,mid=i===(n-1)/2,opening=!upper&&front&&mid;
    const gate=!upper&&Math.abs(i-(n-1)/2)<=1;
    const h=upper?height*.497:height*.647,w=bay-1;
    if(!opening){
      b(aged,x,depth-.31,.04,bay,.419,h);
      if(gate){
        for(const side of pair){
          const u=x+side*w*.25;
          b(tim,u,depth-.076,.28,w*.493,.17,h-.36,2.2);
          for(let j=-2;j<=2;j++){
            const q=u+j*w*.095;
            b(j===0?sun:aged,q,depth+.023,.28,.037,.035,h-.35);
          }
          for(const j of [.11,.29,.77,.94]){
            b(aged,u,depth+.042,h*j,w*.493,.12,.15);
            if(front&&f.detailed)for(const g of [-1,0,1])
              b(metal,u+w*g*.151,depth+.127,h*j+.025,.105,.075,.109);
          }
          if(front){
            b(metal,x+side*.454,depth+.158,2.26,.454,.102,.72);
            b(brass,x+side*.454,depth+.228,2.61,.129,.113,.153);
          }
        }
      }else{
        const y=upper?.18:1.061;
        if(!upper)b(tim,x,depth-.04,.05,w,.171,1.07);
        lattice(f,x,depth+.024,y,w,h-y,{bars:f.detailed?(front?24:14):7,rows:upper?2:4,stock:.125,k:tim,back:recess});
      }
    }else{
      for(const a of pair){
        b(sun,a*(w/2-.12),depth-w*.244,.16,.36,w*.514,h-.331);
        for(let j=0;j<5;j++)b(metal,a*(w/2-.3),depth-w*.211,1.12+j*1.63,.087,w*.438,.17);
      }
    }
    b(plaster,x,depth-.4,h,bay+.02,.397,height-h+.24);
    if(upper&&front&&mid)lattice(f,x,depth,h+.46,w,3.41,{bars:17,rows:2,stock:.13,k:aged});
    for(const a of pair){
      b(aged,x+a*bay*.374,depth-.066,h+.215,.257,.514,height-h-.26);
      b(tim,x+a*bay*.384,depth+.271,h+.076,.529,.326,.622);
    }
    if(!upper||!mid)b(tim,x,depth+.046,h+1.44,.48,.574,height-h-1.44);
  }
  for(const y of [.12,height*(upper?.493:.643),height*.791,height*.945]){
    if(y<1&&front&&!upper)continue;
    b(tim,0,depth+.14,y,span+1.14,.56,.415);
    b(aged,0,depth+.179,y-.136,span+1.2,.553,.121);
  }
  for(let i=0;i<=n;i++){
    const x=-span*.5+i*bay;
    if(i<n)column(f,x,depth,0,height,.672,tim,false,f.detailed?(front?16:10):8);
    if(i>0&&i<n){
      // through-tenons and outriggers
      const k=upper?1.41:1.42;
      bearing(f,x,depth,height-(upper?3.58:3.04),k,upper?5:4);
      if(f.detailed)for(const j of [.66,.798,.939]){
        b(aged,x,depth+.682,height*j,.702,.71,.393);
        b(sun,x,depth+1.041,height*j+.037,.513,.037,.286);
      }
    }
  }
  // Long backing plate fills the shadow between rafters and wall.
  for(let j=0;j<3;j++){
    b(j===2?aged:tim,0,depth+2.71+j*1.422,height-.468+.421*j,span+4.62+j*3.54,.44,.456);
  }
}

// Paired gilded shibi. The contours get thinner and turn in above the ridge.
function fin(f,x,top,dir){
  const sections=[[0,-.12,1.54,.574],[.88,.19,1.25,.52],[1.62,.18,.97,.421],
    [2.37,-.141,.747,.302],[2.886,-.688,.53,.211],[3.27,-1.494,.32,.154],[3.42,-2.34,.023,.046]];
  const at=([h,u,r,d],a,b)=>[x+dir*(u+r*a),b*d,top+h-3.42];
  for(let i=1;i<sections.length;i++){
    const p=sections[i-1],q=sections[i];
    for(const a of pair){
      f.face(brass,at(p,-1,a),at(p,1,a),at(q,1,a),at(q,-1,a));
      f.face(gilt,at(p,a,-1),at(q,a,-1),at(q,a,1),at(p,a,1));
      if(f.detailed)for(const j of [-.77,-.23,.33,.826])f.rod(gilt,at(p,j,a),at(q,j,a),.081);
    }
  }
  f.block(gilt,x,0,top-3.53,3.2,1.64,.251);
}

// A separate copper karahafu sweeping down into two lifted wings, with a
// genuine overhang and a returned underside all the way back to the skirt.
function canopy(f,z,top){
  const curve=[[0,4.72],[.13,4.595],[.24,4.223],[.345,3.618],[.47,2.49],[.58,1.585],
    [.676,1.075],[.79,.812],[.89,.831],[1,.995]];
  const point=([t,h],side,v,dy=0)=>[t*9.416*side,z-v,top+h+dy+v*.244];
  for(const side of pair)for(let i=1;i<curve.length;i++){
    const a=curve[i-1],b=curve[i];
    const p=(j,v,y)=>point(j,side,v,y);
    f.face(patina,p(a,0,0),p(b,0,0),p(b,9.4,0),p(a,9.4,0),[side*a[0]*4,0,side*b[0]*4,4]);
    f.face(aged,p(a,0,-1.26),p(a,9.4,-1.26),p(b,9.4,-1.26),p(b,0,-1.26));
    if(i===curve.length-1)f.face(patina,p(b,0,0),p(b,9.4,0),p(b,9.4,-1.26),p(b,0,-1.26));
    f.face(aged,p(a,.916,-.61),p(b,.916,-.61),[side*9.416*b[0],z-.916,top-.37],[side*9.416*a[0],z-.916,top-.37]);
    for(const [key,u,v] of [[patina,0,-.382],[black,-.382,-.46],[white,-.46,-.924],[patina,-.924,-1.148],[gilt,-1.148,-1.26]]){
      f.face(key,p(a,0,u),p(a,0,v),p(b,0,v),p(b,0,u));
    }
    f.rod(metal,p(a,0,0),p(b,0,0),.171);
    f.rod(gilt,p(a,-.01,-.4),p(b,-.01,-.4),.086);
    f.rod(tim,p(a,.498,-1.18),p(b,.498,-1.18),.354);
    if(f.detailed){
      f.rod(metal,p(b,0,.049),p(b,8.76,.049),.087);
      f.rod(tim,p(a,.702,-1.31),p(a,4,-1.31),.226);
      if(b[0]<.59)f.block(tim,side*b[0]*9.416,z-.762,top-.31,.2,.324,b[1]-.645);
      if(b[0]>.26&&b[0]<.896)f.rod(gilt,p(a,-.067,-.611),p(b,-.067,-.611),.095);
    }
  }
  for(const a of pair){
    f.block(gilt,a*8.934,z+.105,top-.01,.564,.215,.671);
    f.rod(tim,[a*3.853,z-.542,top-.12],[0,z-.542,top+1.55],.54);
    f.rod(gilt,[0,z+.125,top+3.52],[a*.792,z+.1,top+4.127],.166);
  }
  f.block(tim,0,z-.511,top+.09,10.9,1.06,.277);
  f.block(brass,0,z+.069,top+3.41,.696,.225,1.491);
}

// Devotional sculpture seen through the doors. All contours, folds and
// colours are interpretations. Only the body and dais heights are sourced.
function bronze(f,{height,dais}){
  const body='u|#594d3b',cowl='u|#443e30',gleam='u|#8c754d',bronze='u|#64583e';
  const profile=(k,levels,n=16)=>{
    const at=([x,z,y,a,b],j)=>[x+a*Math.sin(j*2*Math.PI/n),z+b*Math.cos(j*2*Math.PI/n),y];
    for(let i=1;i<levels.length;i++)for(let j=0;j<n;j++){
      const a=levels[i-1],b=levels[i];f.face(k,at(a,j),at(a,j+1),at(b,j+1),at(b,j));
    }
  };
  const oval=(k,x,z,y,a,b,h,n=12)=>profile(k,[-1,-.78,-.37,.12,.64,.898,1].map(t=>{
    const r=Math.sqrt(Math.max(.0001,1-t*t));return [x,z,y+t*h,a*r,b*r];
  }),n);
  for(const [a,b,r,s] of [[0,.17,7,6.55],[.17,.49,6.55,5.741],[.49,.871,5.74,6.98],[.871,1,7,6.95]])
    f.pole(bronze,0,0,a*dais,b*dais,r,s,24);
  for(let i=-6;i<=6;i++){
    const t=i*Math.PI/13,at=(a,r,y)=>[r*Math.sin(t+a),r*Math.cos(t+a),dais*y];
    f.face(gleam,at(0,6.56,.093),at(.13,6.742,.623),at(0,7.29,.947),at(-.13,6.742,.623));
    f.rod(body,at(0,6.58,.116),at(0,7.3,.935),.11);
  }
  const h=height/14.98,torso=local(f,0,0,dais);
  const hoop=(t,r,z)=>[Math.sin(t)*r,z,dais+8.09+Math.cos(t)*r];
  for(let i=-18;i<18;i++){
    const t=i*Math.PI/24,u=t+Math.PI/24;
    f.face(gleam,hoop(t,7.14,-4.1),hoop(t,8.24,-4.1),hoop(u,8.24,-4.1),hoop(u,7.14,-4.1));
    f.rod(gilt,hoop(t,8.21,-4.03),hoop(u,8.21,-4.03),.127);
    f.tri(bronze,hoop(t,8.24,-4.1),hoop(t+.065,9.04,-4.1),hoop(u,8.24,-4.1));
  }
  const y=a=>dais+h*a;
  oval(cowl,0,0,y(1.73),6.88,4.45,1.94,20);
  oval(gleam,0,2.98,y(1.22),5.06,1.561,.766,20);
  profile(bronze,[[0,3.4,2.462],[2.76,3.74,2.614],[5.11,3.13,2.41],[7.57,3.85,2.051],
    [8.84,4.06,2.03],[9.5,2.97,1.74],[9.91,1.52,1.436],[10.72,1.297,1.272]].map(([a,b,c])=>[0,0,y(a),b,c]),20);
  for(let i=0;i<5;i++){
    const lo=3.181+i*.77;
    for(let j=-6;j<6;j++){
      const q=k=>[Math.sin(k*.2)*3.346,Math.cos(k*.2)*2.604,y(lo+k*k*.052+.08*k)];
      f.rod(i%2?cowl:gleam,q(j),q(j+1),.185);
    }
  }
  oval(body,0,.36,y(12.14),1.925,1.913,2.087,20);
  oval(cowl,0,.084,y(13.526),2.026,1.937,.938,20);
  oval(cowl,0,-.112,y(14.161),1.266,1.323,.819);
  for(const s of pair){
    oval(body,s*1.922,.362,y(11.81),.289,.398,1.157);
    oval(cowl,s*3.68,.356,y(6.13),1.57,1.997,3.544);
    f.rod(aged,[s*.183,2.29,y(12.41)],[s*1.191,1.94,y(12.482)],.101);
    f.rod(cowl,[s*.27,2.245,y(12.109)],[s*1.1,1.962,y(12.184)],.077);
  }
  oval(gleam,0,2.221,y(11.84),.242,.343,.487);
  oval(cowl,0,2.183,y(11.24),.443,.125,.064);
  oval(gilt,0,2.213,y(12.865),.089,.084,.112,8);
  // The right hand is raised, seen on the viewer's left. The left lies
  // palm up in the lap. No animation or runtime character dependency.
  oval(bronze,-4.18,2.351,y(5.88),1.02,1.356,1.95);
  oval(body,-4.02,3.12,y(7.46),.846,.413,1.183);
  for(let j=0;j<4;j++)oval(body,-4.614+j*.389,3.199,y(8.61),.206,.226,.867-Math.abs(j-2)*.116,8);
  oval(body,-3.168,3.315,y(7.637),.302,.26,.603,8);
  oval(gleam,2.856,2.96,y(3.955),2.114,1.113,.81);
  oval(body,1.514,3.78,y(4.062),1.531,.93,.438);
  if(f.detailed)for(let i=-7;i<=7;i++){
    const t=i*.209;
    torso.pole(cowl,Math.sin(t)*1.855,.102+Math.cos(t)*1.858,h*13.11,h*13.66,.152,.221,7);
  }
}

function plinth(m,f,s){
  const b=f.block,d=m.depth*.5+2.732,w=m.width+5.92,start=d+6.45,end=d-.019;
  const rise=1.585,half=10.617,n=11,lo=f.grade(0,start)-f.base;
  const pitch=(start-end)/n;
  b(stone,0,0,-3.44,w,2*d,3.44+rise-.237,2.86);
  b(pale,0,0,rise-.248,w+.39,2*d+.311,.248);
  b(rim,0,0,rise-.324,w+.09,2*d+.116,.09);
  for(let i=0;i<n;i++){
    const v=start-(i+.5)*pitch,h=lo+(i+1)/n*(rise-lo);
    b(i%2===0?pale:stone,0,v,lo-1.152,half*2,pitch+.017,h-lo+1.152,2.73);
    b(rim,0,v+pitch*.5,h-.113,half*2,.073,.106);
    for(const side of pair){
      b(stone,side*(half+.429),v,h-.86,.869,pitch+.02,1.148);
      if(f.detailed)for(let j=0;j<=4;j++)
        b(rim,side*half*(j+.231+(i%2)*.51)/5,v,h-.017,.019,pitch+.05,.02);
    }
  }
  s.addPlatform([[...f.xy(0,start+.013),f.base+lo],[...f.xy(0,end),f.base+rise],[...f.xy(0,m.depth/2-.34),f.base+rise]],half*2,'entrance');
  for(const a of pair){
    const x=a*(half+.4);
    f.rod(pale,[x,start,lo+.436],[x,end,rise+.389],.3);
    wall(f,s,x,start,x,end,.448,rise+.35);
    wall(f,s,x,d,a*w*.5,d,.146,rise+.11);
    wall(f,s,a*w*.5,d,a*w*.5,-d,.127,rise+.11);
  }
  return rise;
}

registerBuilder('great-buddha-hall',(m,ctx)=>{
  const f=frame(m,ctx),{surface,batch}=ctx,rise=plinth(m,f,surface);
  const w=m.width,d=m.depth,W=w*m.coreBays/m.bays,D=d*m.coreBays/m.bays;
  const low=17.491,high=30.775,ridge=m.height-3.42;
  for(let i=0;i<4;i++){
    hallWall(local(f,0,0,rise,i),i%2?d:w,m.bays,(i%2?w:d)*.5,low-rise-1.6,false,i===0);
    hallWall(local(f,0,0,19.063,i),i%2?D:W,m.coreBays,(i%2?W:D)*.5,high-20.3,true,i===0);
  }
  // The inside is occluded on three sides. Close it above eye level only.
  f.block(recess,0,0,20.423,w+.72,d+.75,.45);
  f.block(recess,0,-2.782,rise-.11,w-2.42,.314,19.39);
  for(let i=-8;i<=8;i++)f.block(aged,2.684*i,-2.56,rise+.03,.373,.463,19.24);
  f.block(aged,0,0,high-1.24,W+1.2,D+1.12,1.399);
  for(const x of [-12.21,12.21])for(const z of [1.82,15.721])
    column(f,x,z,rise,19.13,.817,aged,false);
  const slope=(iw,id,yTop,ow,od,yEave,lift,t)=>{
    templeRoof(batch,f.pt,{iw,id,yTop,ow,od,yEave,roofKey:tile,fascia:aged,soffit:tim,hip:cap,
      lift,thick:t,rafter:f.detailed?sun:null,rafterStep:.713,tiles:f.detailed?'profile':false});
    if(!f.detailed)return;
    for(let j=0;j<4;j++){
      const g=local(f,0,0,0,j),span=j%2?od:ow,v=j%2?ow:od;
      const n=Math.round(span*2/.713);
      const y=x=>yEave-t+lift*Math.pow(Math.abs(x/span),2.4);
      for(let h=0;h<n;h++){
        const x=span*(h*2/n-1),u=x+span*2/n;
        const k=y(x)-.144;
        g.face(pale,[x-.107,v-.321,k-.106],[x+.107,v-.321,k-.106],
          [x+.107,v-.321,k+.11],[x-.107,v-.321,k+.11]);
        if(h%4===0)g.rod(tim,[x,v-.81,y(x)-.31],[Math.min(span,x+4*(u-x)),v-.81,y(Math.min(span,x+4*(u-x)))-.31],.272);
      }
    }
  };
  slope(W/2-.131,D/2-.129,21.899,36.971,32.92,low,1.748,.62);
  slope(13.253,.33,ridge-1.17,32.91,29.35,high,2.14,.855);
  f.block(cap,0,0,ridge-1.252,26.91,1.279,1.174);
  f.block(metal,0,0,ridge-.271,27.43,1.511,.268);
  for(const side of pair)fin(f,side*12.531,m.height,side);
  canopy(f,34.672,low+.06);
  bronze(local(f,0,4.96,rise),m.figure);
  if(f.detailed)edgeRails(f,surface);
});


registerBuilder('octagonal-lantern',(m,ctx)=>{
  const {surface:s,site:{x,z},site}=ctx;
  if(!s.landmarkSites?.some(q=>q.id===m.owner)||
    ![C.PLAZA,C.FOOTPATH,C.PROMENADE].includes(s.classAt(x,z))||
    s.wet.at(x,z)||s.deck.at(x,z)||s.solids.hit(x,z,s.heightAt(x,z)+.5,2.64))return false;
  site.entry={facing:m.facing,names:m.names,approachPath:m.approachPath,view:m.view};
  const f=frame(m,ctx),pi=Math.PI;
  const copper='u|#46564c',edge='u|#7f845e',ox='u|#506456';
  const cut=(k,y,h,r,R=r,n=8)=>f.pole(k,0,0,y,h,r,R,n,pi/8);
  // Weathered octagonal kerb and pedestal, separate from the bronze height.
  cut(stone,-1.36,.111,3.332);cut(pale,.11,.152,3.347);
  cut(stone,.149,.45,2.18,2.124);cut(rim,.444,.482,2.196);cut(pale,.477,.561,2.256);
  cut(stone,.55,.82,1.924,1.856);cut(pale,.811,.927,1.893,1.916);
  cut(copper,.926,1.093,.568,.51,16);
  cut(ox,1.088,1.361,.514,.246,16);
  cut(patina,1.359,2.67,.211,.172,16);
  cut(copper,2.636,2.733,.241,.268,16);
  cut(ox,2.723,2.917,.276,.728);
  cut(edge,2.913,2.981,.77,.794);
  cut(copper,2.976,3.07,.826,.841);
  cut('c|#19281f',3.067,4.442,.743);
  cut(patina,4.38,4.516,.83,.857);
  cut(copper,4.51,4.6,.89,1.086);
  cut(ox,4.597,4.792,1.066,.496);
  cut(patina,4.791,5.017,.497,.209);
  cut(copper,5.012,5.138,.279,.148,16);
  cut(edge,5.131,5.231,.208,.2,16);
  cut(patina,5.22,5.313,.125,.176,16);
  cut(ox,5.311,.927+m.height,.176,.01,16);
  const point=(j,r,y)=>[r*Math.sin(j*pi/4+pi/8),r*Math.cos(j*pi/4+pi/8),y];
  for(let i=0;i<8;i++){
    const pt=(a,r,h)=>{
      const [x,z]=point(i,r,h),[u,v]=point(i-1,r,h);
      return [(x+u+a*(x-u))*.5,(z+v+a*(z-v))*.5,h];
    };
    f.rod(edge,point(i,.826,3.04),point(i,.826,4.472),.084);
    f.rod(copper,point(i,.204,5.017),point(i,.493,4.828),.064);
    f.rod(edge,point(i,.493,4.828),point(i,1.161,4.682),.057);
    f.tri(patina,pt(-1,1.161,4.682),pt(0,1.17,4.559),pt(1,1.161,4.682));
    f.rod(edge,pt(-1,1.16,4.682),pt(0,1.183,4.569),.058);
    f.rod(edge,pt(1,1.16,4.682),pt(0,1.183,4.569),.058);
    f.rod(ox,point(i,1.112,4.69),point(i,1.253,4.841),.086);
    for(const y of [3.11,3.22,4.287,4.386])f.rod(copper,pt(-1,.814,y),pt(1,.814,y),.051);
    // Stylised openwork, no photographic texture or copied relief.
    if(f.detailed){
      for(const a of pair){
        f.rod(edge,pt(a*.84,.802,3.136),pt(a*.84,.802,4.34),.036);
        if(a>0)for(let j=-3;j<=3;j++){
          const p=3.735+j*.155;
          f.rod(ox,pt(-.8,.777,Math.max(p-.273,3.206)),pt(.8,.777,Math.min(p+.273,4.283)),.0138);
          f.rod(ox,pt(.8,.777,Math.max(p-.273,3.206)),pt(-.8,.777,Math.min(p+.273,4.283)),.0138);
        }
        const shape=i%2?[[0,3.248],[.687,3.49],[.242,3.86],[.611,4.19],[0,4.238]]:
          [[0,3.278],[.622,3.674],[.366,3.84],[.567,4.024],[0,4.245]];
        for(let j=1;j<shape.length;j++){
          const p=shape[j-1],q=shape[j];
          f.rod(edge,pt(a*p[0],.831,p[1]),pt(a*q[0],.831,q[1]),.043);
        }
      }
      f.rod(patina,pt(-.09,.884,3.523),pt(.12,.874,3.994),.091);
      for(const y of [.151,.561,.926]){
        const r=y<.2?3.342:y<.6?2.244:1.889;
        f.rod(rim,point(i,r*.79,y),point(i,r,y),.015);
      }
    }
  }
  s.solids.as('lamp').circle(x,z,2.195,5.61,f.base-.02);
  s.addPlatform([[...f.xy(0,-3.04),f.base+.152],[...f.xy(0,3.04),f.base+.152]],5.692,'threshold');
});

// Five bays with three clear passages. The gates in the 3D reconstruction
// illustrate the structure, not present-day opening times or access rights.
registerBuilder('five-bay-gate',(m,ctx)=>{
  const {surface:s,batch}=ctx,f=frame(m,ctx),b=f.block;
  const bays=[-12.66,-7.66,-2.791,2.791,7.66,12.66],d=4.057;
  for(const z of [-d,0,d]){
    for(const x of bays){
      const lo=f.grade(x,z)-f.base;
      column(f,x,z,lo,6.55,.363,lacquer,false,14);
      f.solid(x,z,.516,7.1);
      b(aged,x,z,5.031,.932,.924,.264);
      b(red,x,z,5.291,1.482,.752,.199);
      if(z===0)continue;
      for(const j of [0,1]){
        b(lacquer,x,z+Math.sign(z)*(.462+j*.813),5.48+j*.389,.331,1.762,.243);
        b(white,x,z+Math.sign(z)*(1.356+j*.81),5.505+j*.389,.284,.041,.194);
        b(red,x,z+Math.sign(z)*(1.108+j*.708),5.737+j*.389,1.85,.477,.168);
        for(const i of pair)b(lacquer,x+i*.679,z+Math.sign(z)*(1.108+j*.708),5.912+j*.389,.327,.446,.192);
      }
    }
    b(red,0,z,4.799,26.16,.414,.518);
    b(lacquer,0,z,5.969,26.12,.536,.242);
  }
  for(const a of pair){
    // Enclosed flanking bays. Only these bays are impassable.
    const x=10.16*a;
    wall(f,s,x,-d,x,d,2.46,6);
    b(stone,x,0,-1.85,4.68,7.809,2.176);
    b(shade,x,0,.321,4.61,6.734,4.586);
    for(const side of pair){
      const g=local(f,0,0,0,side>0?0:2);
      lattice(g,x,d-.181,.493,4.025,3.793,{bars:f.detailed?24:12,rows:3,k:'u|#466452',back:recess,stock:.082});
      g.block(red,x,d-.019,.264,4.59,.454,.273);
      g.block(plaster,x,d-.316,4.24,4.57,.318,.644);
      const r=local(f,0,0,0,side);
      r.block(plaster,1.928*a,12.631,.163,3.67,.214,4.686);
      for(const y of [.278,1.37,3.87])r.block(red,1.914*a,12.703,y,4.223,.38,.178);
    }
    b(lacquer,a*12.66,0,4.707,.533,9.27,.45);
    b(red,a*13.94,0,6.172,.248,11.779,.424);
    b(tim,0,a*5.85,6.179,28.23,.356,.312);
    b(red,0,a*5.881,6.318,28.19,.155,.226);
    for(const side of pair){
      // tall door leaves turned back against the jambs
      const u=a*(side===1?7.266:2.369);
      b(red,u,1.49,.112,.19,2.666,4.614);
      for(let j=0;j<7;j++)b(lacquer,u-.105*a,.411+j*.356,.194,.047,.32,4.482);
      for(const h of [.337,1.139,3.448,4.427])b(metal,u,1.49,h,.237,2.686,.106);
      wall(f,s,u,.269,u,2.71,.117,5.3);
    }
  }
  b(tim,0,0,6.39,28.26,12,.369);
  b(lacquer,0,0,6.612,28.32,12.087,.215);
  b(plaster,0,0,6.78,23.461,7.084,4.798);
  for(const side of pair){
    const g=local(f,0,0,0,side===1?0:2);
    rails(g,-13.982,13.982,5.982,6.752,1.005,2.483,lacquer,false);
    rails(local(f,0,0,0,side),-5.98,5.98,13.982,6.752,1.005,2.399,lacquer,false);
    for(const x of [-11.639,-7.29,-2.72,2.72,7.29,11.639]){
      g.block(lacquer,x,3.658,6.772,.435,.41,4.539);
      g.block(red,x,3.658,10.274,.95,.92,.267);
      for(let i=0;i<3;i++){
        const y=10.52+i*.427,d=4.068+i*.904;
        g.block(lacquer,x,d,y,.351,1.703,.274);
        g.block(white,x,d+.859,y+.031,.302,.036,.207);
        g.block(red,x,d+.707,y+.267,1.656+i*.177,.418,.155);
        for(const o of pair)g.block(lacquer,x+o*.635,d+.698,y+.404,.346,.353,.116);
      }
    }
    for(let i=0;i<5;i++){
      const x=(bays[i]+bays[i+1])*.471;
      lattice(g,x,3.623,7.231,i===2?4.137:3.276,2.624,{bars:f.detailed?11:6,rows:2,k:tim,stock:.081});
      g.block(red,x,3.711,6.802,3.98,.21,.411);
    }
    for(const h of [7.014,9.83,10.288,10.98,11.3]){
      g.block(red,0,3.78,h,24.97,.36,.267);
      g.block(red,side*11.683,0,h,.336,7.746,.251);
    }
    for(const x of [-12.68,-7.66,-2.79,2.79,7.66,12.68]){
      g.block(red,x,0,4.833,.471,9.297,.484);
      g.block(white,x,4.651,4.855,.403,.042,.422);
      g.block(lacquer,x,0,6.074,.415,11.834,.258);
    }
    for(const z of [5.212,6.58,7.34])g.block(red,0,z,10.391+.161*z,26.362,.262,.26);
  }
  roof(f,batch,{w:15.959,d:8.381,top:m.height,eave:12.107,hipW:11.273,hipD:4.272,join:13.927,lift:.745,
    tiles:tile,trim:aged,s:1.38,rich:true,rafterStep:.492});
});

// The long faces are constructed in short sections so the foot of each
// column meets local terrain. The horizontal ridge is a continuous mitre
// at the elbow instead of two independent boxes with intersecting gables.
registerBuilder('temple-cloister',(m,ctx)=>{
  const {surface:s}=ctx,f=frame(m,ctx),[x,z]=m.elbow;
  const a=Math.sign(m.across),b=Math.sign(m.along);
  const elbow=local(f,x,z),h=m.height,half=5.211,eave=h-2.827;
  // Leave both covered arms open to walking and keep generated trees
  // out of the roof. The open quadrant remains ordinary garden.
  const [x0,z0]=elbow.xy(0,0),was=s.landmarkWalk;
  s.landmarkWalk=(px,pz)=>{
    const u=a*(px-x0),v=b*(pz-z0);
    return (Math.abs(u)<half&&v>=-half&&v<=Math.abs(m.along))||
      (Math.abs(v)<half&&u>=-half&&u<=Math.abs(m.across))||!!was?.(px,pz);
  };
  function run(horizontal,length,count){
    const sign=horizontal?a:b,inside=horizontal?b:a;
    const p=(d,v,y)=>horizontal?[sign*d,inside*v,y]:[inside*v,sign*d,y];
    const span=Math.abs(length),at=(d,v)=>p(d,v,0).slice(0,2);
    const block=(k,d,v,lo,w,t,high)=>elbow.block(k,...p(d,v,lo),horizontal?w:t,horizontal?t:w,high);
    const post=(d,v)=>{
      const [u,r]=at(d,v),lo=elbow.grade(u,r)-elbow.base;
      block(stone,d,v,lo-.125,.538,.532,.361);
      block(lacquer,d,v,lo+.196,.328,.344,h-2.49-lo);
      block(red,d,v,eave-.726,.484,.493,.212);
      block(lacquer,d,v,eave-.528,1.13,.47,.214);
      if(f.detailed){
        block(red,d,v,eave-.32,.395,1.346,.144);
        block(white,d,v+Math.sign(v)*.681,eave-.286,.28,.034,.089);
      }
      s.solids.as('post').circle(...elbow.xy(u,r),.223,4.83,lo+elbow.base);
    };
    // Each cross section terminates at the shared diagonal at the corner.
    const outer=-2.438,inner=2.438;
    for(const side of pair){
      const r=Math.sign(side),shape=[[0,h-.275],[half*.551,h-2.054],[half,eave]];
      for(let j=1;j<shape.length;j++){
        const [l,y]=shape[j-1],[u,Y]=shape[j],v=l*r,w=u*r;
        elbow.face(tile,p(v,v,y),p(span,v,y),p(span,w,Y),p(w,w,Y),[0,l*.527,span*.5,u*.527]);
        elbow.face(tim,p(v,v,y-.219),p(w,w,Y-.219),p(span,w,Y-.219),p(span,v,y-.219));
        elbow.rod(cap,p(v,v,y+.065),p(w,w,Y+.065),.285);
      }
      const rafter=r*half;
      block(aged,(span+rafter)/2,rafter,eave-.278,span-rafter,.158,.295);
      block(tim,(span+rafter)/2,rafter*.92,eave-.331,span-rafter,.124,.092);
      if(f.detailed)for(let i=0,n=Math.round((span-rafter)/.587);i<n;i++){
        const d=rafter+(i+.5)*(span-rafter)/n;
        // A tapered visible rafter end, avoiding a solid box per member.
        elbow.face(pale,p(d-.066,rafter*.941,eave-.362),p(d+.066,rafter*.941,eave-.362),
          p(d+.066,rafter*.941,eave-.222),p(d-.066,rafter*.941,eave-.222));
      }
      for(const y of [eave-.685,eave-.218])block(red,(span+side*2.44)*.5,side*2.44,y,span-side*2.44,.323,.207);
    }
    block(cap,span*.5,0,h-.31,span+.11,.441,.312);
    const p0=at(outer,outer),p1=at(span,outer);
    wall(elbow,s,...p0,...p1,.143,4.216);
    for(let j=0;j<count;j++){
      const d=outer+j*(span-outer)/count,u=outer+(j+1)*(span-outer)/count;
      const c=(d+u)/2,w=u-d;
      if(j||horizontal){post(d,outer);post(inner+(span-inner)*j/count,inner);}
      const tie=inner+(span-inner)*j/count;
      if(j||horizontal){
        block(aged,tie,0,eave-.54,.298,7.319,.234);
        block(red,tie,0,eave-.311,.371,7.67,.231);
        block(tim,tie,0,eave, .221,.304,h-eave-.38);
        for(const side of pair)
          elbow.rod(red,p(tie,0,h-.59),p(tie,side*3.71,eave-.211),.222);
      }
      const lo=Math.min(...[d,u].map(p=>elbow.grade(...at(p,outer))))-elbow.base-.229;
      block(stone,c,outer,lo,w,.372,.528);
      block(plaster,c,outer,lo+.498,w,.224,1.082-lo);
      block(plaster,c,outer,2.853,w,.244,eave-2.813);
      block(shade,c,outer,1.465,w,.119,1.421);
      const bars=f.detailed?9:5;
      for(let i=1;i<bars;i++)block(tim,d+i*w/bars,outer+.079,1.532,.083,.123,1.295);
      for(const y of [1.419,2.728])block(red,c,outer,y,w,.324,.195);
    }
    post(span-.178,outer);post(span-.178,inner);
  }
  run(true,m.across,m.bays[0]);
  run(false,m.along,m.bays[1]);
});

registerBuilder('cloister-gate',(m,ctx)=>{
  const f=frame(m,ctx),{surface:s,batch}=ctx,[width,depth]=m.footprint;
  const w=width*.5-.053,d=depth*.5,h=m.height;
  for(const a of pair){
    const g=local(f,0,0,0,a===1?0:2),v=d-2.216;
    for(const u of [1.98,-1.98,w-1.873,1.873-w]){
      const lo=g.grade(u,v)-f.base;
      column(g,u,v,lo,h-3.749,.243,lacquer,false,10);g.solid(u,v,.348,5.97);
      g.block(red,u,v,h-4.51,1.33,.631,.224);
      g.block(lacquer,u,v+.441,h-4.264,.357,1.88,.283);
      g.block(white,u,v+1.39,h-4.236,.287,.04,.172);
    }
    for(const y of [4.003,4.851,5.181])g.block(red,0,v,y,w*2-2.716,.381,.231);
    const c=(w+.186)*.5;
    g.block(plaster,c,0,-1.15,w-3.794,d*2-4.27,5.95);
    lattice(g,c,v+.112,.768,w-4.196,2.64,{bars:9,rows:3,k:aged});
    wall(g,s,c,-v,c,v,(w-3.794)*.5,5.5);
    g.block(aged,1.91,0,.042,.211,3.936,3.883);
    for(const y of [.29,1.1,3.34])g.block(metal,1.928,0,y,.253,3.896,.12);
  }
  roof(f,batch,{w,d,top:h,eave:h-3.13,hipW:w-1.868,hipD:d-1.833,join:h-2.121,lift:.37,
    tiles:tile,trim:aged,s:.83,rich:false,rafterStep:.47,ribs:false});
});

// Trace the actual interface of the stone court and the two grass polygons.
// These are low, inferred edging ropes. Stop at side paths and discontinuities.
function edgeRails(f,s){
  for(const sign of pair){
    let last=null;
    for(let i=0;i<29;i++){
      const v=36.91+i*2.76;
      let at=null;
      for(let j=0;j<=36;j++){
        const u=(6.35+.25*j)*sign;
        const inside=f.xy(u-.46*sign,v),outside=f.xy(u+.416*sign,v);
        if(s.classAt(...inside)!==C.PLAZA||s.classAt(...outside)!==C.GRASS)continue;
        const x=u+.364*sign,y=f.grade(x,v)-f.base;
        if(s.wet.at(...outside)||s.deck.at(...outside)||s.solids.hit(...outside,y+f.base,.338))break;
        at=[x,v,y+.441];
        f.pole(tim,x,v,y-.114,y+.496,.062,.054,7);
        f.pole(metal,x,v,y+.449,y+.509,.059,.057,7);
        f.block(rim,x,v,y-.107,.202,.194,.171);
        break;
      }
      if(last&&at&&Math.abs(at[0]-last[0])<.86 && Math.abs(at[2]-last[2])<.36){
        const p=last.map((x,j)=>(x+at[j])*.5-(j===2?.074:0));
        f.rod(aged,last,p,.032);f.rod(aged,p,at,.032);
      }
      last=at;
    }
  }
}
