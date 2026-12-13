import {rng} from './geo.js';

// A repeating facade system, with deeper fins on the sides exposed to
// low-angle east/west light. Keep that choice stable through the day.
export function sunFins(seed,nx,left,right,top,bottom,ledge){
  const width=right-left;
  if(width<1.04 || ((seed>>>10)%5===0))return 0;
  const dark=['#464d50','#777d7d','#856e52','#95918a'][(seed>>>14)%4];
  const count=1+Math.min(3,Math.floor(width/1.6));
  const reach=.082+.13*Math.abs(nx)+.026*((seed>>>16)%3);
  const mid=(top+bottom)/2,hh=(top-bottom)/2;
  for(let i=1;i<=count;i++){
    const x=left+width*i/(count+1);
    ledge(mid,hh,reach,'c|'+dark,x-.019,x+.019);
  }
  if(((seed>>>17)&1) && width>1.4){
    for(let i=1;i<=3;i++)ledge(top-.083*i,.011,.123,'c|'+dark,left,right);
  }
  return count;
}

// The planters rest on one continuous tray. Leaf pairs share a stem,
// with different lengths and inclinations for each pot.
export function flowerRail(P,box,fine,start,length,out,y,seed){
  const random=rng(seed^0x7091),count=Math.max(2,Math.floor(length/.72));
  const at=(t,z,h)=>P(t,out-.135+z,y+h);
  box('c|#464640',start+length/2,out-.135,y+.025,length/2,.018,.121);
  let placed=0;
  for(let i=0;i<count;i++){
    if(i && random()<.25)continue;
    const t=start+length*(i+.34+.32*random())/count;
    const p=at(t,0,0),r=.079+random()*.034,h=.133+random()*.101;
    const soil=y+.044+h;
    const key='c|'+['#945f49','#d2c0a5','#545754','#b5845c'][Math.floor(random()*4)];
    fine.prism(key,p[0],y+.043,soil,p[2],r*.72,9,r);
    fine.prism(key,p[0],soil-.022,soil+.008,p[2],r+.01,9);
    fine.prism('c|#3b2e22',p[0],soil+.008,soil+.011,p[2],r*.92,9);
    const size=.11+random()*.25;
    fine.prism('c|#526136',p[0],soil,soil+size,p[2],.006,4);
    for(let j=0;j<16;j++){
      const a=2.4*j+seed%17,side=Math.cos(a),z=Math.sin(a);
      const rise=.044+h+size*(.18+.8*j/16);
      const l=.077+.135*random(),w=l*.28;
      const root=at(t,0,rise),tip=at(t+side*l,z*l*.62,rise+l*(random()-.22));
      const a1=at(t+side*l*.54-z*w,z*l*.35+side*w,rise+l*.28);
      const a2=at(t+side*l*.54+z*w,z*l*.35-side*w,rise+l*.24);
      const tint='c|'+['#425730','#678142','#859554','#335033'][Math.floor(random()*4)];
      const leaf=fine.target(tint,p[0],p[2]);
      leaf.tri('fine',root,a1,tip);leaf.tri('fine',tip,a2,root);
    }
    placed++;
  }
  return placed;
}

// Projecting structure stays in the same batch as the building. Use
// the original bay and storey grid so ribs never bisect an entrance.
export function facadeFrame(batch,e,kind,finish,seed,bays,levels,first,top,wall,shadow,sign){
  if(e.len<5.2||levels<3||top-first<4.8||e.mode==='blank')return 0;
  const glass=kind==='tower'||finish==='curtain';
  const store=kind==='shop',flats=kind==='apartment';
  if(!glass&&!store&&!flats&&kind!=='office'&&kind!=='public')return 0;
  const floors=levels-1,h=(top-first)/floors,bw=e.len/bays;
  const vertical=finish==='fins'||finish==='piers'||(glass&&finish!=='bands'&&(seed&8));
  const metal=['#68747a','#62615d','#8b9091','#5b646b'][(seed>>>9)%4];
  const edge=glass?metal:wall, dark=glass?'#303b42':shadow;
  const reach=vertical?.37:glass?.24:store?.42:flats?.35:.27;
  const clearance=sign?Math.min(1.08,h*.39):.1;
  const bottom=first+clearance;
  const box=(x,y,out,w,t,d,color)=>batch.box('c|'+color,
    e.a[0]+e.dx*x+e.nx*out,y,e.a[1]+e.dz*x+e.nz*out,e.dx,e.dz,w/2,t/2,d/2,{bottom:true});
  const belt=(y,depth,height,col)=>box(e.len/2,y,depth/2-.012,e.len,height,depth,col);
  // Floor edges with a darker recessed underside and thin weather cap.
  for(let j=0;j<=floors;j++){
    const cap=j===floors,base=j===0;
    if(!cap&&!base&&vertical&&j%3)continue;
    if(base&&sign)continue;
    const y=first+j*h+(cap?-.11:base?.22:0);
    const d=(cap||base?1.35:1)*reach;
    belt(y,d,cap||base?.23:.15,edge);
    belt(y-(cap||base?.145:.10),d*.86,.055,dark);
    if(cap||base)belt(y+.126,d+.048,.032,glass?'#abb5b8':'#c2c1ba');
  }
  if(bays<=34){
    for(let i=0;i<=bays;i++){
      const corner=!i||i===bays;
      if(!corner&&!glass&&!vertical&&i%2)continue;
      if(flats&&!corner&&i%3)continue;
      const w=corner?.21:vertical?.145:glass?.064:.18;
      const u=corner?(i?e.len-w/2:w/2):bw*i;
      const d=corner||vertical?reach+.065:reach*.69;
      box(u,(bottom+top)/2,d/2-.015,w,top-bottom-.14,d,edge);
      if(vertical||corner)box(u,(bottom+top)/2,d-.012,w+.032,top-bottom-.14,.038,glass?'#a5afb1':wall);
    }
  }
  return 1;
}

// Open return flights fit the original stair-core pad. All dimensions
// are local to the side wall, and each landing follows the actual floor.
export function fireStair(put,fine,w,t,half,depth,base,g,floorH,levels){
  const steel='c|#515958',edge='c|#929894',tread='c|#777d7a';
  const run=2*half-1.64,span=depth*.5-.065;
  const left=t-half+.82,right=t+half-.82;
  const high=base+g+(levels-2)*floorH;
  for(const x of [t-half+.05,t+half-.05])for(const o of [.12,depth-.05])
    put(steel,x,o,(base+high+1)/2,.056,(high-base)/2+.76,.056);
  for(let i=0;i<levels;i++){
    const y=i?base+g+(i-1)*floorH:base+.06;
    const lift=(i?floorH:g-.06)/2;
    for(const sign of [1,-1]){
      if(i===levels-1&&sign<0)break;
      const x=sign>0?left-.41:right+.41,h=sign>0?y:y+lift;
      put(tread,x,depth/2,h-.065,.41,.065,depth/2);
      for(const z of [.45,.98]){
        put(edge,x,depth,h+z,.415,.022,.024);
        put(edge,x-sign*.39,depth/2,h+z,.024,.022,depth/2);
      }
      put(steel,x+sign*.37,depth,h+.5,.026,.51,.026);
      if(sign>0){
        put('c|#343a39',x,.19,h+1.02,.39,1.02,.025);
        put('c|#7b8382',x,.22,h+1.01,.34,.98,.018);
        put(steel,x+.22,.265,h+.97,.085,.023,.03);
        put('c|#364247',x,.24,h+1.59,.20,.20,.012);
      }
      if(i===levels-1)break;
      const steps=Math.max(7,Math.ceil(lift/.19)),stride=run/steps;
      const origin=sign>0?left:right,z=sign>0?depth*.27:depth*.75;
      for(let k=0;k<steps;k++){
        const u=origin+sign*(k+.5)*stride,v=h+(k+1)*lift/steps;
        put(tread,u,z,v-.035,stride*.52,.035,span/2);
        if(k%2===0)put(steel,u,z+span/2,v+.46,.019,.5,.019);
      }
      const rail=z+span/2;
      const point=(u,v)=>[w.a[0]+w.dx*u+w.nx*rail,v,w.a[1]+w.dz*u+w.nz*rail];
      for(const off of [-.075,.49,.97]){
        const d=off<0?.105:.025,k=off<0?steel:edge;
        const a=point(origin,h+off-d),b=point(origin+sign*run,h+lift+off-d);
        const c=point(origin+sign*run,h+lift+off+d),q=point(origin,h+off+d);
        const mesh=fine.target(k,a[0],a[2]);
        mesh.quad('fine',a,b,c,q);mesh.quad('fine',q,c,b,a);
      }
    }
  }
}

// Pick one structural vocabulary per building, then fit it to the upper
// storey grid on each exposed face. Keep party walls, doors and shop fascia.
export function elevationType(b,kind,finish,levels){
  if(levels<3||b.minHeight>0||finish==='mirror'||b.style?.hide)return null;
  const pick=choices=>choices[(b.seed>>>16)%choices.length];
  if(kind==='tower'||finish==='curtain'||b.fabric==='glass')return pick(['aluminium','ribbon']);
  if(kind==='shop')return pick(['pier','cornice','cornice','frame']);
  if(kind==='apartment')return pick(['loggia','pier','loggia','frame']);
  if(kind!=='office'&&kind!=='public')return null;
  if(b.builtYear&&b.builtYear<1985||['brick','stone','tiles'].includes(b.fabric))return pick(['pier','cornice']);
  return finish==='ribbon'?'ribbon':pick(['aluminium','pier','ribbon','frame']);
}

export function elevation(batch,e,type,seed,n,floors,first,top,wall,shade,sign){
  if(!type||type==='frame'||e.mode!=='full'||e.len<6||floors<2||top-first<2.25*floors)return false;
  const w=e.len/n,h=(top-first)/floors;
  const metal=['#495259','#505353','#51433a','#66747b','#343b40'][(seed>>>5)%5];
  const cap=['#b9b8b1','#a9a59b','#848d93','#bcb2a4'][(seed>>>11)%4];
  const y0=first+(sign?Math.min(h*.39,1.08):.12),y1=top-.12;
  const box=(u,y,d,width,height,depth,col)=>{
    batch.box('c|'+col,e.a[0]+e.dx*u+e.nx*d,y,e.a[1]+e.dz*u+e.nz*d,e.dx,e.dz,width/2,height/2,depth/2,{bottom:true});
  };
  const stripe=(y,height,depth,col)=>box(e.len*.5,y,depth*.5-.009,e.len,height,depth,col);
  const strip=(x,width,depth,col)=>box(x,(y0+y1)/2,depth/2-.012,width,y1-y0,depth,col);
  const fins=type==='aluminium',piers=type==='pier',flat=type==='loggia',bands=type==='ribbon';
  // Vertical fins cast shadows across pairs of windows. Lighter caps
  // remain visible from above. Concrete piers widen at their returns.
  const stride=fins||piers?1:flat?3:bands?Math.max(3,n):2;
  const depth=fins?.48:piers?.405:flat?.315:bands?.15:.24;
  const pitch=Math.max(stride,Math.ceil(n/24));
  for(let j=0;j<=n;j++){
    const end=j===0||j===n;
    if(!end&&j%pitch)continue;
    const width=Math.min(.22*w,end?.265:fins?.095:piers?.345:flat?.205:.115);
    const u=end?(j?w*n-width/2:width/2):j*w;
    strip(u,width,depth,fins||bands?metal:wall);
    if(fins||end||piers)box(u,(y0+y1)*.5,depth-.005,width+.012,y1-y0,.038,fins?cap:piers?wall:metal);
  }
  for(let j=1;j<floors;j++){
    const y=first+j*h;
    if(fins&&j%4!==0)continue;
    const thickness=Math.min(h*.155,bands?.6:flat?.385:piers?.18:.26);
    stripe(y,thickness,bands?.28:flat?.47:.21,bands?metal:wall);
    if(!piers)stripe(y-thickness*.5-.03,.057,bands?.31:flat?.425:.26,shade);
    if(bands||(!flat&&!fins&&j%3===0))stripe(y+thickness*.5,.065,.36,cap);
  }
  if(!sign)stripe(first+.12,.22,.385,metal);
  stripe(top-.146,.248,.39,flat?wall:metal);
  stripe(top-.018,.044,.49,cap);
  // A recessed ventilation bay at the position reserved in bayKind.
  if(e.serviceBay!=null){
    const u=(e.serviceBay+.5)*w;
    box(u,(y0+y1)/2,.055,.89*w,y1-y0,.126,metal);
    const blades=Math.min(10,Math.max(4,Math.floor(w/.23)));
    for(let k=0;k<blades;k++)
      strip(u+((k+.5)/blades-.5)*w*.83,.067,.299,k%2?cap:wall);
    for(let i=1;i<floors;i++)box(u,first+i*h,.32,.9*w,.095,.076,metal);
  }
  return true;
}
