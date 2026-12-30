import {slopingBand} from './construction.js';

// The entrance is built in the same site coordinates as the two wings.
// From outside, one sees through the outer sash to a second set of doors,
// under a timber ceiling. No picture plane stands in for the vestibule.
export function museumDoors(f,tools,materials){
  const {stone,granite,trim,bronze,oak,dark,lip,shade}=materials;
  const {block,face,xy,rod,grade,base,detailed}=f;
  const {surface}=tools;
  const brass='c|#dbb766',glass='cg|#86a39e',lamp='gl|#ffc36a';
  const start=grade(0,52.5);
  const floor=1.42+Math.max(0,Math.min(1,start-base));
  // The low entrance is a projecting canopy on the survey, considerably
  // below the gallery eaves. Keep the full-size doors and separate deck.
  const ceil=6.69;
  if(detailed){
    const [x,z]=xy(0,0),[a,b]=xy(0,1);
    surface.courtVista={origin:f.pt(0,49.4,4.9),normal:[a-x,0,b-z],reach:46};
  }
  const solids=surface.solids,previous=solids?.tag;
  const wall=(u,v,x,z,h,r)=>solids?.as('wall').segment(...xy(u,v),...xy(x,z),r,h,base);
  const panel=(k,u,v,y,w,h)=>face(k,[u-w/2,v,y],[u+w/2,v,y],[u+w/2,v,y+h],[u-w/2,v,y+h]);
  function lantern(u,v,top,len,w,h){
    const y=top-len-h;
    block(bronze,u,v,top-len,.045,len>.75?.045:.04,len);
    block(bronze,u,v,top-.072,w*.87,w*.87,.086);
    block(lamp,u,v,y,w*.93,w*.93,h);
    block(bronze,u,v,y+h-.027,w*1.24,w*1.24,.086);
    block(brass,u,v,y+h-.061,w*1.18,w*1.18,.033);
    block(bronze,u,v,y-.063,w*1.07,w*1.07,.079);
    if(!detailed)return;
    for(const a of [-1,1])for(const b of [-1,1])
      block(dark,u+w*a*.477,v+w*b*.477,y,.031,.031,h);
    block(bronze,u,v,y+.23*h,w*1.02,w*1.02,.033);
    block(brass,u,v,y-.112,w*.281,w*.281,.053);
  }

  block(granite,0,43.65,-1.82,17.55,8.48,1.82+floor-.123,3.25);
  block(trim,0,43.66,floor-.14,17.58,8.48,.14,3.48);
  block(oak,0,43.57,ceil-.14,17.21,8.02,.17);
  // Columns are freestanding, with a return path on either side.
  for(const s of [-1,1]){
    const u=s*2.95,v=46.84;
    block(granite,u,v,floor,1.86,1.81,.15);
    block(granite,u,v,floor+.14,1.67,1.72,.73);
    block(trim,u,v,floor+.84,1.72,1.78,.149);
    block(stone,u,v,floor+.97,1.49,1.52,ceil-1.54-floor,4.32);
    block(trim,u,v,ceil-.63,1.63,1.71,.36);
    block(shade,u,v,ceil-.29,1.76,1.79,.085);
    block(stone,u,v,ceil-.21,1.92,1.89,.276);
    wall(u,46.74,u,46.94,ceil,.792);
    for(const a of [-1,1])wall(u+.574*a,46.29,u+.574*a,47.39,ceil,.21);
    // Side cheeks, back of the opening and vertical jambs. The centre
    // passage and the two spaces between the doors and columns stay open.
    wall(s*8.97,42.43,s*8.97,47.26,ceil,.443);
    wall(s*8.98,47.26,s*14.3,47.26,ceil,.44);
    wall(s*14.3,42.46,s*14.3,47.26,ceil,.44);
    block(trim,8.53*s,45.02,floor,.22,5.23,ceil-floor,3.93);
    block(granite,8.53*s,45.09,floor,.36,5.246,.701);
    block(stone,u,41.06,floor,.656,3.23,ceil-floor,3.94);
    if(detailed)for(const t of [-1,1])block(trim,u+.722*t,v+.747,floor+.99,.065,.071,ceil-1.67-floor);
  }
  wall(-8.56,42.51,8.56,42.51,ceil,.065);

  for(const j of [-1,0,1]){
    const u=j*5.9,z=42.578,y=floor;
    // Pale mortar, dark returns, illuminated recesses and a secondary frame.
    block(dark,u,39.68,y,5.25,.29,ceil-y);
    block(oak,u,39.95,y,3.21,.42,3.46);
    block(shade,u,40.03,y+3.25,4.95,.68,.21);
    for(const s of [-1,1]){
      block('c|#885b2d',u+s*1.984,40.19,y,.633,.63,3.22);
      block('gl|#dc8939',u+s*1.985,40.532,y+.67,.268,.077,1.93);
      block(bronze,u+s*.751,40.193,y+.11,1.355,.07,2.81);
      block('c|#574a39',u+s*.75,40.253,y+.41,1.173,.059,2.192);
      if(detailed)for(const x of [-1,1])block(brass,u+s*.751+x*.602,40.302,y+.283,.028,.047,2.465);
    }
    block(oak,u,41.18,y+3.29,5.24,2.805,.26);
    if(detailed)lantern(u,41.55,y+3.29,.213,.233,.354);
    for(const s of [-1,1]){
      const x=u+s*2.493;
      block(bronze,x,z,y,.196,.247,ceil-y-.15);
      block(dark,x+s*.122,z-.071,y,.119,.192,ceil-y-.15);
      if(detailed){
        block(brass,x-s*.076,z+.127,y+.079,.022,.03,ceil-y-.21);
        block(brass,x+s*.076,z+.127,y+.079,.022,.03,ceil-y-.21);
      }
    }
    panel(glass,u,z-.018,y+.09,4.848,ceil-y-.3);
    // Three sets of double doors, sidelights, and recessed kick plates.
    for(const x of [-2.37,-1.24,0,1.24,2.37])
      block(bronze,u+x,z+.08,y,.105,.151,2.96);
    for(const s of [-1,1]){
      for(const t of [.618,1.786]){
        const x=u+s*t;
        block(bronze,x,z+.07,y+.023,1.14,.122,.363);
        block(bronze,x,z+.077,y+2.59,1.14,.132,.375);
        if(!detailed)continue;
        block(shade,x,z+.139,y+.078,.971,.028,.215);
        block(brass,x,z+.144,y+.36,1.136,.032,.021);
        block(brass,x,z+.148,y+2.639,1.144,.033,.021);
        block(dark,x,z+.146,y+2.709,.969,.037,.156);
        for(const a of [-1,1])block(brass,x+a*.509,z+.14,y+.389,.022,.027,2.217);
      }
      const x=u+s*.241;
      block(brass,x,z+.254,y+.838,.046,.067,.853);
      for(const h of [.864,1.611])block(brass,x,z+.194,y+h,.063,.192,.045);
    }
    block(bronze,u,z+.246,y+2.898,5.19,.693,.237);
    block(brass,u,z+.578,y+2.928,5.201,.072,.044);
    block(dark,u,z+.27,y+3.119,5.21,.769,.093);

    // The upper panes catch the reflected sky; the rod lamps are set in
    // front of them, at two distinct depths below the coffered soffit.
    const a=y+3.206,b=ceil-.18;
    f.bay(u,40.278,a,5.166,b-a,1,j+11,32);
    for(let i=-3;i<=3;i++){
      const w=i%2?.049:.1;
      block(bronze,u+.62*i,z+.013,a,w,.123,b-a);
      if(detailed&&i%2===0)block(brass,u+.62*i,z+.081,a,.021,.019,b-a);
    }
    for(let i=0;i<=3;i++){
      const h=i===0?.12:.046;
      block(bronze,u,z+.024,a+(b-a)*i/3-h*.38,4.913,.169,h);
    }
    block(oak,u,45.03,ceil-.393,5.835,.181,.267);
    for(const s of [-1,1])block(oak,u+s*2.47,44.88,ceil-.474,.24,5.53,.39);
    if(detailed)for(let i=-2;i<=2;i++){
      block(oak,u+i*.907,44.944,ceil-.319,.087,4.856,.181);
      block(bronze,u,44.944+i*.951,ceil-.346,4.75,.098,.21);
    }
    lantern(u,45.677,ceil-.374,.41,.395,.474);
    if(detailed)lantern(u,43.367,ceil-.391,.731,.255,.394);
    // Open stone balustrade above the architrave.
    block(trim,u,47.802,ceil-.036,5.27,.669,.19);
    block(trim,u,47.867,ceil+.627,5.017,.625,.138);
    block(lip,u,47.898,ceil+.762,5.121,.663,.069);
    for(let i=-3;i<=3;i++){
      block(stone,u+i*.657,47.879,ceil+.116,.24,.35,.577);
      if(!detailed)continue;
      block(trim,u+i*.657,47.884,ceil+.116,.364,.408,.099);
      block(trim,u+i*.657,47.884,ceil+.594,.32,.39,.085);
      block(bronze,u+i*.657,48.056,ceil+.297,.119,.035,.201);
    }
  }

  // Stair geometry and support share the same rise, including on sloping
  // elevation tiles. The broad approach is also reachable by a side ramp.
  const lo=start-base,steps=10,dz=(52.5-47.902)/steps,dy=(floor-lo)/steps;
  for(let i=0;i<steps;i++){
    const v=52.5-dz*(i+.5),y=lo+dy*(i+1),w=13.78+Math.max(0,4-i)*1.38;
    block(granite,0,v,y-.92,w,dz+.002,.907,3.74);
    block('course|copestone',0,v+.023,y-.062,w+.024,dz+.044,.062,1.347);
    if(detailed){
      block(shade,0,v+dz*.5+.002,y-.093,w,.022,.034);
      for(let n=-6;n<=6;n++){
        const x=1.369*n+.51*(i%2);
        if(Math.abs(x)<w/2-.14)block(shade,x,v,y-.009,.013,dz-.007,.012);
      }
    }
  }
  // Continue the middle flight all the way to the ground. A second,
  // shorter strip supports each flared edge of the bottom four treads.
  surface.addPlatform([[...xy(0,52.51),start],[...xy(0,47.902),base+floor]],13.79,'entrance');
  for(const s of [-1,1]){
    const top=base+floor;
    const y=top+(50.65-47.902)*(start-top)/(52.51-47.902);
    surface.addPlatform([[...xy(s*8.09,52.51),start],[...xy(s*8.09,50.65),y]],2.42,'entrance');
  }
  surface.addPlatform([[...xy(0,48.055),base+floor],[...xy(0,42.52),base+floor]],17.44,'entrance');
  for(const s of [-1,1]){
    const a=8.678*s,b=21.72*s,v=49.11,low=grade(b,v)-base+.029;
    // A solid stone fill below the ramp reaches the ground even when
    // the underlying 2 m elevation grid is lower on one side.
    slopingBand(f,granite,[a,v,floor-1.681],[b,v,low-1.681],2.76,3.32);
    slopingBand(f,trim,[a,v,floor-.043],[b,v,low-.043],2.767,.086);
    for(const t of [-1,1]){
      const z=v+t*1.374;
      slopingBand(f,granite,[a,z,floor-1.258],[b,z,low-1.258],.281,3.08);
      slopingBand(f,trim,[a,z,floor+.311],[b,z,low+.311],.349,.103);
      // A real handrail, with the same sloping top and collision on
      // the two sides. Do not add the generic grid-based bridge railing.
      const h=.876;
      rod(bronze,[a,z,floor+h],[b,z,low+h],.059);
      for(let i=0;i<=8;i++){
        const x=a+(b-a)*i/8,y=floor+(low-floor)*i/8;
        block(bronze,x,z,y+.321,.065,.065,h-.322);
        if(detailed)block(bronze,x,z,y+.35,.12,.12,.042);
        if(i<8)solids?.as('bridge_rail').segment(...xy(x,z),...xy(x+(b-a)/8,z),
          .123,h+.14,base+y-.123);
      }
    }
    // Turn ninety degrees at the head of the ramp on a level landing.
    // The stairs stop short of its inner kerb. Otherwise a walker drops
    // back to stair height just before reaching the door.
    const inside=6.892*s,mid=(inside+a)*.5,z=v+1.374;
    block(granite,mid,v,floor-3.39,1.79,2.76,3.32);
    block(trim,mid,v+.068,floor-.086,1.79,2.634,.086);
    const rail=(x1,v1,x2,v2)=>{
      const cx=(x1+x2)*.5,cz=(v1+v2)*.5;
      const w=Math.abs(x1-x2),d=Math.abs(v1-v2);
      block(granite,cx,cz,floor-2.793,w+.265,d+.265,3.08);
      block(trim,cx,cz,floor+.311,w+.344,d+.344,.103);
      rod(bronze,[x1,v1,floor+.876],[x2,v2,floor+.876],.059);
      block(bronze,x1,v1,floor+.321,.065,.065,.56);
      if(detailed)block(bronze,x1,v1,floor+.35,.12,.12,.042);
      solids?.as('wall').segment(...xy(x1,v1),...xy(x2,v2),.134,floor+1.96,base-.96);
    };
    rail(inside,47.917,inside,z);
    rail(inside,z,a,z);
    surface.addPlatform([[...xy(inside,v),base+floor],[...xy(a,v),base+floor],[...xy(b,v),base+low]],2.75,'guarded-ramp');
  }
  if(solids)solids.as(previous);
}

