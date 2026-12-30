// Reusable timber joints and tile roofs. Construction axes are local metres
// (u along the facade, v outwards, y from the building datum).
import {templeRoof,roofRib,greatLantern,bronzeLantern} from './pavilion.js';
export const paint='v|#ad5035';
export const dark='w|#532e26';
export const red='v|#89432c';
export const old='v|#964933';
export const gilt='au|#c09a4b';
export const metal='u|#434640';
export const copper='u|#597062';
export const black='c|#242321';
export const plaster='c|#e7ddc8';
export const white='c|#f3e4c7';
export const stone='course|pearl';
export const tile='r|kawara|#464e56';
export const hip='c|#454a4d';
export const shade='c|#251b17';
export const wood='w|#683e26';
export const pair=[-1,1];

// Keep all construction local, including side walls and galleries. Turning by
// a quarter circle interchanges width and depth, never the vertical axis.
export function local(f,u,v,dy=0,turn=0){
  const c=Math.round(Math.cos(turn*Math.PI*.5)),s=Math.round(Math.sin(turn*Math.PI*.5));
  const xy=(x,z)=>[u+c*x-s*z,v+s*x+c*z];
  const p=([x,z,y])=>[...xy(x,z),y+dy];
  return {detailed:f.detailed,base:f.base+dy,
    xy:(x,z)=>f.xy(...xy(x,z)),pt:(...a)=>f.pt(...p(a)),
    grade:(x,z)=>f.grade(...xy(x,z)),solid:(x,z,...args)=>f.solid(...xy(x,z),...args),
    pole:(k,x,z,lo,hi,...a)=>f.pole(k,...xy(x,z),lo+dy,hi+dy,...a),
    block:(k,x,z,y,w,d,...a)=>f.block(k,...p([x,z,y]),c?w:d,c?d:w,...a),
    rod:(k,a,b,t)=>f.rod(k,p(a),p(b),t),tri:(k,a,b,c)=>f.tri(k,p(a),p(b),p(c)),
    face:(k,a,b,c,d,...args)=>f.face(k,p(a),p(b),p(c),p(d),...args)};
}

export function lantern(f,batch,u,v,y,config,bronze=false){
  const [x,top,z]=f.pt(u,v,y),[a,,b]=f.pt(u,v+1,y);
  (bronze?bronzeLantern:greatLantern)(batch,{...config,x,z,top,nx:a-x,nz:b-z});
}

export function column(f,x,z,lo,hi,r,finish=paint,ornate=true,n=16){
  const {pole}=f;
  pole(stone,x,z,lo-.14*r,lo+.41*r,1.42*r,1.37*r,n);
  pole(metal,x,z,lo+.4*r,lo+.65*r,1.19*r,1.14*r,n,0,false);
  pole(finish,x,z,lo+.64*r,hi,r,.926*r,n,0,false);
  pole(metal,x,z,lo+.64*r,lo+1.61*r,1.055*r,1.018*r,n,0,false,false);
  pole(finish===old?metal:dark,x,z,lo+1.6*r,lo+1.73*r,1.09*r,1.09*r,n);
  if(ornate){
    pole(gilt,x,z,hi-1.63*r,hi-1.17*r,.974*r,.974*r,n);
    pole(gilt,x,z,lo+1.71*r,lo+1.79*r,1.08*r,1.07*r,n);
  }
}

// To-kyo: staggered bearing blocks, transverse arms and stacked outriggers.
// Each local positive v points towards the eave.
export function brackets(f,u,v,y,s,painted=true,tiers=3){
  const b=(k,x,z,a,w,d,h)=>f.block(k,u+x*s,v+z*s,y+a*s,w*s,d*s,h*s);
  const k=painted?paint:old;
  b(dark,0,0,0,1.16,1.08,.34);
  for(let i=0;i<tiers;i++){
    const j=i*.88+.34,z=i*.96,w=2.02+i*.38;
    b(k,0,z,j,w,.54,.34);
    b(k,0,z+.43,j+.05,.49,1.87,.34);
    b(painted?white:dark,0,z+1.376,j+.07,.44,.033,.275);
    for(const a of pair){
      b(dark,a*(w*.5-.24),z,j+.33,.47,.47,.22);
      b(k,a*(w*.5-.24),z,j+.54,.6,.54,.34);
    }
    b(k,0,z+.96,j+.39,.64,.72,.49);
    if(painted&&i<2)b(gilt,0,z+1.335,j+.53,.18,.025,.19);
  }
  b(red,0,tiers*.96,.34+tiers*.88,2.42,.62,.3);
}

// A frame with recessed wood or dark openings. The horizontal and vertical
// lattice sit on distinct planes so they keep their depth at oblique angles.
export function lattice(f,u,v,y,w,h,{bars=9,rows=4,stock=.056,k=dark,back=shade}={}){
  const b=f.block;
  if(back)b(back,u,v-.071,y,w,.09,h);
  // Between the two rails the uprights' ends are occluded. Keep
  // capped posts on the outside and overlap each inset stile with the rail.
  for(let i=1;i<bars;i++)b(k,u+w*(i/bars-.5),v,y,stock,stock,h,2.55,false);
  for(let j=0;j<=rows;j++){
    const end=j===0||j===rows;
    b(k,u,v+stock*(end?.19:.44),y+h*j/rows-stock*.51,w,stock*(end?1.5:1),stock*1.16);
  }
  for(const a of pair)b(k,u+a*w*.5,v,y,stock*1.36,stock*1.36,h);
}

export function rails(f,x0,x1,v,y,h,sp=2.05,finish=paint,rich=false){
  const n=Math.max(1,Math.round((x1-x0)/sp)),mid=(x0+x1)*.5;
  f.block(red,mid,v,y+.14*h,x1-x0+.11,.14*h,.11*h);
  f.block(finish,mid,v,y+.57*h,x1-x0+.13,.111*h,.095*h);
  f.block(finish,mid,v,y+.86*h,x1-x0+.22,.156*h,.137*h);
  for(let i=0;i<=n;i++){
    const u=x0+(x1-x0)*i/n,edge=!i||i===n;
    const d=(edge?.225:.146)*h;
    f.block(red,u,v,y,d,d,h*(edge?1.12:1));
    if(edge||rich){
      f.pole(metal,u,v,y+h*1.0,y+h*1.175,d*.88,d*.52,8);
      f.pole(metal,u,v,y+h*1.175,y+h*1.31,d*.53,.01,8);
      if(rich)f.pole(gilt,u,v,y+h*1.02,y+h*1.055,d*.915,d*.915,8);
    }
    if(i<n)for(let j=1;j<4;j++)f.block(finish,u+(x1-x0)/n*j/4,v,y+.23*h,.074*h,.084*h,.343*h);
  }
}

// For projecting eaves the outer white ends follow the swept corner. A
// narrow strip behind them is left dark, giving a real gap between rafters.
function tails(f,w,d,eave,lift,s,spacing,rich){
  const n=Math.max(3,Math.round(w*2/spacing)),k=s*.096;
  const e=(x)=>eave+lift*Math.pow(Math.abs(x/w),2.4);
  const a=d-.18*s;
  for(let j=0;j<n;j++){
    const u=w*((j+.5)*2/n-1),y=e(u)-.296*s;
    f.rod(red,[u,a,y],[u*.965,a-1.08*s,y-.125*s],.146*s);
    f.face(white,[u-k,a+.009,y-k],[u+k,a+.009,y-k],[u+k,a+.009,y+k],[u-k,a+.009,y+k]);
    if(rich){
      const v=a-.66*s,h=y-.31*s,r=k*1.07;
      f.rod(dark,[u*.975,v,h],[u*.93,v-1.17*s,h-.11*s],.175*s);
      f.face(white,[u*.975-r,v+.015,h-r],[u*.975+r,v+.015,h-r],[u*.975+r,v+.015,h+r],[u*.975-r,v+.015,h+r]);
    }
  }
  for(let i=0;i<10;i++){
    const p=w*(i/5-1),q=p+w*.2;
    f.rod(dark,[p,a-.54*s,e(p)-.456*s],[q,a-.54*s,e(q)-.456*s],.18*s);
    f.rod(rich?white:metal,[p,d,e(p)-.162*s],[q,d,e(q)-.162*s],.053*s);
  }
}

// Gabled roof above the lower hip. The curved slope and the end wall share
// one section. The crown, underboards and tile noses are separate geometry.
export function roof(f,batch,{w,d,top,eave,hipW=w,hipD=d,join=eave,lift=.43,s=1,
  rich=true,tiles=tile,trim=red,rafterStep=.41,ribs=true}){
  const lower=hipW<w-.05 && hipD<d-.05;
  if(lower)templeRoof(batch,f.pt,{iw:hipW,id:hipD,yTop:join,ow:w,od:d,yEave:eave,
    roofKey:tiles,fascia:trim,soffit:dark,hip,lift,thick:.236*s,tiles:f.detailed&&ribs?'profile':false});
  const a=hipW,b=hipD,start=lower?join:eave,base=top-.46*s;
  const up=lower?.104*s:lift;
  const h=(x,t)=>start+(base-start)*(1-t)*(1-.47*t)+up*Math.pow(Math.abs(x/a),2.4)*(.3+.7*t);
  const rows=[0,.19,.42,.68,.855,1],n=8;
  const tAt=(x,t,i)=>[x,b*t*i,h(x,t)];
  for(const sign of pair){
    for(let j=1;j<rows.length;j++){
      const t=rows[j-1],v=rows[j];
      for(let i=0;i<n;i++){
        const x=a*(2*i/n-1),z=x+2*a/n;
        f.face(tiles,tAt(x,t,sign),tAt(z,t,sign),tAt(z,v,sign),tAt(x,v,sign),
          [x*.5,t*b*.51,z*.5,v*b*.51],[.86,.86,1,1]);
        if(!lower||i===0||i===n-1){
          const under=p=>[p[0],p[1],p[2]-.19*s];
          f.face(dark,under(tAt(x,t,sign)),under(tAt(z,t,sign)),under(tAt(z,v,sign)),under(tAt(x,v,sign)));
        }
      }
      for(const side of pair){
        const x=side*a,u=side*(a-.32*s);
        const p=tAt(x,t,sign),q=tAt(x,v,sign),drop=([x,z,y],h)=>[x,z,y-h*s];
        f.rod(hip,p,q,.22*s);
        f.rod(white,drop(p,.183),drop(q,.183),.13*s);
        f.rod(trim,drop(p,.335),drop(q,.335),.23*s);
        f.face(dark,[u,p[1],start-.18*s],[u,q[1],start-.18*s],[u,q[1],q[2]-.135*s],[u,p[1],p[2]-.135*s]);
      }
    }
    if(f.detailed && ribs) {
      const count=Math.min(112,Math.floor(2*a/Math.max(.255,s*.31)));
      for(let i=1;i<count;i++) {
        const x=a*(i*2/count-1);
        for(let j=1;j<rows.length;j++)roofRib(batch,hip,f.pt(...tAt(x,rows[j-1],sign)),f.pt(...tAt(x,rows[j],sign)),.069*s,j===rows.length-1?hip:null);
      }
    }
    if(!lower)for(let i=0;i<n;i++){
      const x=a*(2*i/n-1),z=x+2*a/n,p=tAt(x,1,sign),q=tAt(z,1,sign);
      f.rod(trim,[x,p[1],p[2]-.12*s],[z,q[1],q[2]-.12*s],.228*s);
    }
    const x=sign*(a-.26*s);
    f.block(trim,x,0,start-.19*s,.21*s,2*b,.3*s);
    f.block(trim,x,0,start,.22*s,.22*s,base-start);
    f.block(white,x,0,start+(base-start)*.32,.18*s,b*.97,.143*s);
    for(const j of pair){
      f.rod(trim,[x,0,start+(base-start)*.64],[x,j*b*.65,start],.173*s);
      f.rod(white,[x,j*b*.46,start],[x,j*b*.46,h(x,.46)-.18*s],.128*s);
    }
    if(f.detailed){
      tails(local(f,0,0,0,sign===1?0:2),w,d,eave,lift,s,rafterStep,rich);
      if(lower)tails(local(f,0,0,0,sign),d,w,eave,lift,s,rafterStep,false);
    }
  }
  f.block(hip,0,0,base-.094*s,a*2+.23*s,.46*s,.448*s);
  f.block(metal,0,0,top-.14*s,a*2+.47*s,.51*s,.14*s);
  for(const side of pair){
    f.block(hip,side*(a-.024*s),0,top-.64*s,.33*s,.81*s,.62*s);
    f.rod(hip,[side*(a-.64*s),0,top-.272*s],[side*(a+.22*s),0,top-.022*s],.199*s);
  }
}
