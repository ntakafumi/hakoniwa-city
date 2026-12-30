import {C} from './surface.js';

// Look along several outward normals, stopping at the first obstruction.
// A road behind another property must not open up a party wall.
export function facesStreet(e,surface){
  if(e.len<9)return false;
  let exposed=0;
  for(const fraction of [.12,.31,.5,.69,.88]){
    const x=e.a[0]+fraction*e.len*e.dx,z=e.a[1]+fraction*e.len*e.dz;
    for(let d=.85;d<=7.5;d+=.55){
      const u=x+e.nx*d,v=z+e.nz*d;
      if(Math.max(Math.abs(u),Math.abs(v))>=surface.half)break;
      const k=surface.classAt(u,v);
      if(k===C.BUILDING||k===C.WATER||k===C.RAIL)break;
      if((k>=C.ALLEY&&k<=C.ARTERIAL)||k===C.PLAZA){exposed++;break;}
    }
  }
  return exposed>=4;
}

// Local coordinates relative to a service threshold. Keep all low fittings
// inside the existing step depth and the spare wall in the same bay.
export function serviceTrim(e,fine,base,mid,half,height,width,seed,meterSide){
  const trim=['#aeafa6','#90999d','#676b6a','#756c63'][(seed>>>3)%4];
  const dark='#393f42',silver='#c1c5c2';
  const part=(color,x,y,d,w,h,r)=>{
    const t=mid+x;
    fine.box('c|'+color,e.a[0]+t*e.dx+d*e.nx,base+y,e.a[1]+t*e.dz+d*e.nz,e.dx,e.dz,w,h,r,{bottom:true});
  };
  // Folded door frame, kick plate, threshold and rain hood.
  for(const side of [-1,1]){
    part(trim,side*(half+.037),height/2,.047,.031,height/2,.018);
    part(dark,side*(half-.004),height/2,.022,.008,height/2,.004);
  }
  part(trim,0,.124,.027,half-.023,.039,.006);
  part(silver,0,.088,.113,half+.02,.008,.063);
  part(dark,0,.061,.321,half+.21,.011,.004);
  const reach=.34+.07*((seed>>>8)%3);
  const lintel=height+.144;
  if(height>1.98){
    part(trim,0,lintel,reach/2,half+.141,.019,reach/2);
    part(dark,0,lintel-.024,reach-.012,half+.144,.022,.014);
    part(silver,0,lintel+.019,reach,half+.146,.006,.008);
    for(const side of [-1,1]){
      part(trim,side*(half+.04),lintel-.065,.068,.024,.063,.032);
      part(trim,side*(half+.04),lintel-.039,reach*.42,.019,.022,reach*.39);
    }
  }
  // High-use service doors have a closer on the hinge side. The arm
  // touches the closer and a shoe fixed to the top frame.
  if(height>1.98 && half>.34 && (seed&3)!==0){
    const pivot=-half+.18;
    part(dark,pivot,height-.085,.045,.119,.034,.027);
    part(silver,pivot,height-.038,.054,.014,.014,.014);
    part(trim,pivot+.079,height-.016,.054,.092,.009,.012);
    part(dark,pivot+.158,height+.012,.046,.025,.022,.022);
  }
  const side=meterSide?-meterSide:((seed>>>5)&1?1:-1);
  if(width/2-half<.51)return;
  const x=side*(half+.249);
  // A weatherproof intercom with recessed lens and a narrow cable chase.
  part(dark,x,1.335,.039,.086,.142,.039);
  part(trim,x,1.335,.081,.076,.133,.006);
  part('#18222b',x,1.394,.089,.061,.043,.004);
  part(silver,x,1.255,.092,.033,.017,.006);
  part(trim,x,1.49,.061,.097,.01,.06);
  const pipe=side*(half+.43);
  part(trim,pipe,height/2,.038,.017,height/2,.017);
  part(trim,(x+pipe)/2,1.34,.036,Math.abs(x-pipe)/2,.015,.016);
  for(const y of [.28,1.1,height-.19])part(dark,pipe,y,.036,.026,.013,.03);
  part(trim,pipe,height+.022,.039,.06,.054,.038);
}
