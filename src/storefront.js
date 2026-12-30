import * as THREE from 'three';

// The room's furniture starts behind the shop window. Leave a clear strip
// along its centreline for the door, and keep the whole recess on the lot.
export function entryDepth(edge, trade, seed, g) {
  const room = edge.open;
  if (!room?.glazed || room.office || !trade || trade.face === 'brush' ||
      edge.len < 4.9 || g < 2.85 || room.d < 2.2) return 0;
  return Math.min(room.d * .24, .4 + ((seed >>> 8) % 4)*.09);
}

export function entrance(e, fl, depth, P, at, panes, fine, wood) {
  const middle=e.len/2, half=.92, top=e.open.yo, rear=-depth;
  const header=Math.min(fl+2.19,top-.08);
  if(header<=fl) return;
  const metal=wood?'c|#594435':'c|#414443', steel='c|#a8a7a1';
  const box=(key,u,out,y,w,h,d)=>at(key,middle+u,out,y,w/2,h/2,d/2);
  const p=(u,out,y)=>P(middle+u,out,y);
  const glass=(a,b,c,d,n)=>panes.quad(a,b,c,d,[0,0,1,1],n);
  const front=[e.nx,0,e.nz];
  // A flush stone threshold with a recessed ribbed mat and two sliding leaves.
  box('c|#797975',0,rear/2+.02,fl+.014,1.88,.028,depth+.12);
  box('c|#302e2c',0,rear/2,fl+.031,1.48,.009,depth*.72);
  for(let i=-4;i<=4;i++)box('c|#575551',0,rear/2+i*depth*.07,fl+.037,1.46,.003,.009);
  box(steel,0,rear,fl+.043,1.86,.028,.09);
  for (const s of [-1,1]) {
    const u=half*s, mid=u/2;
    // Return jamb, folded kick plate and overhead runner. Keep the clear
    // opening, rear leaf position and the two sight lines into the shop.
    box(metal,u,.021,(header+fl)/2,.069,header-fl,.091);
    box(steel,u-s*.034,rear/2,fl+.119,.016,.174,depth);
    box(metal,u,rear/2,header-.048,.078,.095,depth);
    box(steel,u-s*.032,.066,(header+fl)/2,.013,header-fl,.012);
    glass(p(u,rear,fl),p(u,.035,fl),p(u,.035,top),p(u,rear,top),[-s*e.dx,0,-s*e.dz]);
    glass(p(mid-half/2,rear,fl),p(mid+half/2,rear,fl),p(mid+half/2,rear,header),p(mid-half/2,rear,header),front);
    box(metal,u,rear/2,fl+.085,.056,.16,depth+.06);
    box(metal,u,rear,(header+fl)/2,.066,header-fl,.084);
    box(metal,mid,rear,fl+.115,half,.118,.054);
    box(metal,s*.019,rear,(fl+header)/2,.036,header-fl,.046);
    box(steel,s*.122,rear+.075,fl+1.08,.026,.45,.03);
    for(const y of [.88,1.28])box(steel,s*.122,rear+.04,fl+y,.025,.023,.075);
    // Glass safety markings.
    for(let j=0;j<6;j++)box('c|#d5d7cf',s*(.23+j*.11),rear+.007,fl+1.37,.041,.035,.005);
  }
  box(steel,0,rear+.048,fl+.055,1.81,.016,.022);
  box(metal,0,.288,header+.09,2.14,.145,.036);
  box(metal,0,rear,header,1.92,.112,.104);
  box('c|#181d21',0,rear+.065,header,.24,.051,.04);
  if(top-header>.12) glass(p(-half,rear,header),p(half,rear,header),p(half,rear,top),p(-half,rear,top),front);
  // Close the strip above the canopy with a bronze fascia.
  if(top-header>.17) box(metal,0,.012,(top+header+.16)/2,1.9,top-header-.16,.047);
  const reach=depth+.29;
  box(metal,0,.29-reach/2,header+.102,2.13,.125,reach);
  for(let i=0;i<9;i++)box(wood?'c|#9b7150':'c|#aa9e8a',0,.29-(i+.5)*reach/9,header+.034,2.02,.014,reach/10);
  for(const u of [-.56,.56]){
    const [x,,z]=p(u,.09,header);
    fine.prism(metal,x,header+.009,header+.032,z,.088,10);
    fine.prism('entryLamp',x,header+.004,header+.011,z,.066,10);
  }
}

// A single shared light map per lamp count instead of one dynamic light
// for every display. UV (0,0) is the lower left corner of the rear wall.
export function displayWall(colour, count) {
  const c=document.createElement('canvas'); c.width=256; c.height=128;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#26201b'; ctx.fillRect(0,0,256,128);
  for(let i=0;i<count;i++){
    ctx.save(); ctx.translate((i+.5)*256/count,35); ctx.scale(170/count,78);
    const falloff=ctx.createRadialGradient(0,0,0,0,0,1);
    falloff.addColorStop(0,'#fff4d9');falloff.addColorStop(.42,'#ad8e62');
    falloff.addColorStop(1,'rgba(70,47,26,0)');
    ctx.fillStyle=falloff;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  // The floor joint and the ceiling reveal absorb light. Break up the
  // plaster with fine aggregate and vertical panel seams at the back.
  const surface=ctx.getImageData(0,0,256,128);
  for(let y=0;y<128;y++)for(let x=0;x<256;x++){
    const u=(x+.5)*count/256;
    const salt=Math.sin(x*17.48+y*16.2)*17433;
    const edge=Math.min(x,255-x,y*1.4,(127-y)*.5);
    const tone=(.64+.36*Math.min(1,edge/11))*(.90+.19*(salt-Math.floor(salt)))*
      (Math.abs(u-Math.round(u))<.009?.76:1);
    for(let j=0;j<3;j++)surface.data[(y*256+x)*4+j]*=tone;
  }
  ctx.putImageData(surface,0,0);
  return new THREE.MeshStandardMaterial({side:THREE.DoubleSide,color:colour,roughness:.87,
    emissive:'#ffd7a2',emissiveIntensity:.43,emissiveMap:new THREE.CanvasTexture(c)});
}

// All dimensions are metres relative to the shop's rear wall and floor.
// Reuse the existing furniture batch and restrict stock to the counter span.
export function kitchen(I, PR, ca, cb, D, fl, yc, hot, seed) {
  const mid=(ca+cb)/2, half=(cb-ca)/2, top=yc-fl;
  const metal='c|#969d9e', rim='c|#404747', wood='c|#69422a';
  const box=(key,x,z,y,w,h,d)=>I(key,x,D-z,fl+y,w,h,d);
  const round=(key,x,z,y,h,r,r2=r)=>PR(key,x,D-z,fl+y,fl+y+h,r,10,r2);
  const plate=hot?'c|#ede7db':'c|#364a55';
  const length=Math.min(half*.83,.87);
  const fanX=ca+length+.03;
  if(hot && half>.85 && top>2.05){
    // Stainless splashback, extraction hood with baffles and task light.
    box(metal,fanX,.045,1.4,length,.45,.025);
    box(metal,fanX,.21,1.93,length,.108,.193);
    box(rim,fanX,.41,1.868,length,.042,.009);
    for(let k=-5;k<=5;k++)box(metal,fanX+length*k/6,.42,1.869,.009,.037,.005);
    box('entryLamp',fanX,.352,1.812,length*.79,.008,.016);
    box(metal,fanX,.19,1.022,length,.069,.17);
    for(const side of [-1,1]){
      const x=fanX+length*.48*side;
      round(metal,x,.214,1.091,side===1?.27:.21,.142);
      round(rim,x,.214,side===1?1.361:1.301,.013,.145);
      box(rim,x,.214,side===1?1.396:1.336,.046,.022,.018);
    }
  }
  const start=hot && half>.85 && top>2.05?fanX+length+.03:ca;
  const n=Math.max(1,Math.floor((cb-start)/.29));
  for(let row=0;row<3;row++){
    const y=1.09+row*.345;
    if(y+.27>top)break;
    box(hot?metal:wood,(start+cb)/2,.164,y,(cb-start)/2,.018,.147);
    for(let j=0;j<n;j++){
      const x=start+(cb-start)*(j+.5)/n;
      const k=(seed+j*7+row*13)>>>0;
      if(k%11===0)continue;
      if(!hot && k%3){
        for(let i=0;i<3+k%2;i++){
          box('c|#a76b3d',x,.17,y+.042+i*.047,.119,.022,.112);
          box(wood,x,.284,y+.04+i*.047,.105,.009,.003);
        }
      } else {
        for(let i=0;i<2+k%4;i++){
          const h=y+.019+i*.032;
          round(plate,x,.165,h,.081,.055,.112);
          round(hot?'c|#a74331':'c|#ede4cd',x,.165,h+.081,.007,.113);
        }
      }
    }
  }
  // Chopstick canisters and condiment pots sit on the customer side.
  for(let x=ca+.24;x<cb-.18;x+=1.27){
    round(wood,x,.685,1.043,.129,.044);
    for(let i=-2;i<=2;i++)round('c|#e3c38b',x+i*.012,.685,1.172,.1+.01*(i%2),.004);
    round(rim,x+.111,.685,1.043,.105,.042);
    round('c|#af3626',x+.111,.685,1.148,.022,.044);
  }
}

// Kept inside the glazed return, off the public pavement and clear of the door.
export function umbrellaRack(at, mid, depth, fl, seed) {
  const side=seed&1?1:-1, x=mid+side*.729, z=-depth*.43;
  const steel='c|#717878';
  at('c|#343839',x,z,fl+.055,.142,.035,.085);
  for(const dx of [-.136,.136])for(const dz of [-.078,.078])
    at(steel,x+dx,z+dz,fl+.25,.007,.207,.007);
  for(const dz of [-.078,.078])at(steel,x,z+dz,fl+.455,.144,.01,.008);
  for(const dx of [-.136,-.045,.045,.136])at(steel,x+dx,z,fl+.455,.007,.01,.08);
  for(let j=0;j<2+(seed>>>3)%2;j++){
    const u=x+(j-1)*.088, h=fl+.78+((seed>>>(j+4))&3)*.027;
    const dark='c|#302c28';
    at(steel,u,z,(fl+.09+h)/2,.007,(h-fl-.09)/2,.007);
    at(['c|#253748','c|#b7b6ae','c|#773637'][j],u,z,fl+.42,.032,.245,.031);
    at(dark,u,z,fl+.52,.034,.014,.033);
    at(dark,u+.026,z,h,.036,.011,.01);
    at(dark,u+.052,z,h-.027,.01,.027,.01);
  }
}

// Use the existing cell buffers for furniture. Bake local light falloff in
// shop coordinates so fixed shelf stock never needs a light per fixture.
export function retailLight(cells,room,edge,left,right,depth,floor,ceiling){
  const shop={};
  const lamps=Math.max(2,Math.min(5,Math.round((right-left)/2.2)));
  const pitch=(right-left)/lamps;
  const scratch=[0,0,0];
  // Record spans only during generation. The packed GPU attribute is one byte.
  function finish(bucket,first,kind){
    if(kind)(bucket.finishRuns??=[]).push([first,bucket.pos.n/3,kind]);
  }
  function target(key,t,z,h,q){
    const bucket=cells.target(key,q[0],q[2]);
    // The triangle stream may cross a cell boundary or return to a cell.
    // Split at primitive boundaries, preserving the existing index order.
    // Large shops can cross the frustum even if the cell has just one shop.
    const starts=bucket.shopStarts;
    if(bucket.lastShop!==shop || bucket.pos.n/3-starts[starts.length-1]>=768){
      (bucket.shopStarts??=[]).push(bucket.pos.n/3);
      bucket.lastShop=shop;
    }
    const rgb=bucket.rgb8;
    const side=Math.min(t-left,right-t);
    const u=((t-left)/pitch%1-.5)*pitch;
    const v=z-(depth-.41);
    const lit=1/(1+2.7*u*u+1.7*v*v);
    const ambient=.68+.19*Math.min(1,Math.max(0,side*2))+.19*Math.exp(-z*.9);
    const low=Math.min(1,Math.max(.44,(h-floor)*.76+.38));
    const pool=lit*Math.max(.2,1-Math.abs(ceiling-h-1)*.42);
    for(let i=0;i<3;i++){
      scratch[i]=Math.round(Math.min(255,rgb[i]*low*(ambient+pool*(.91-.23*i))));
    }
    bucket.rgb8=scratch;
    return bucket;
  }
  return {
    bottle(t,z,y,height,r,body,neck,label){
      // One continuous seven-sided profile. Only the lip needs a cap:
      // the base sits on wood and the shoulder meets the neck exactly.
      const q=room(t,z,y);
      const ring=(radius,f)=>Array.from({length:7},(_,i)=>{
        const a=i*Math.PI*2/7;
        return room(t+radius*Math.sin(a),z-radius*Math.cos(a),y+height*f);
      });
      // Vary the shoulder and neck with the actual bottle proportions.
      // Short preserving jars have a wider mouth than long-neck bottles.
      const slim=Math.min(1,Math.max(0,(height/r-5.9)/3.4));
      const mouth=r*(.59-.27*slim);
      // The base is inset slightly. The paper follows this taper to
      // avoid a floating label on the smaller stock.
      const base=ring(r*.935,0),belly=ring(r,.69-.13*slim),
        shoulder=ring(mouth,.84-.10*slim),top=ring(mouth,1);
      const join=(batch,a,b)=>{
        for(let i=0;i<7;i++){
          const j=(i+1)%7;
          batch.quad('fine',a[i],a[j],b[j],b[i]);
        }
      };
      const glass=target(body,t,z,y+height*.4,q);
      const start=glass.pos.n/3;
      join(glass,base,belly);join(glass,belly,shoulder);
      finish(glass,start,3);
      const foil=target(neck,t,z,y+height*.9,q);
      const lip=foil.pos.n/3;
      join(foil,shoulder,top);
      for(let i=1;i<6;i++)foil.tri('fine',top[0],top[i],top[i+1]);
      finish(foil,lip,2);
      const paper=target(label,t,z,y+height*.32,q);
      // Fit labels to the cylindrical section, below the taper.
      const low=.10+.085*slim;
      const paperRing=f=>ring(r*(.935+.065*f/(.69-.13*slim))+.001,f);
      const a=paperRing(low),b=paperRing(.58-.105*slim);
      for(const i of [6,0]){
        const j=(i+1)%7;
        paper.quad('fine',a[i],a[j],b[j],b[i]);
      }
    },
    box(key,t,z,y,hx,hy,hz,along,kind=0){
      const q=room(t,z,y);
      const b=target(key,t,z,y,q),start=b.pos.n/3;
      b.box('fine',q[0],y,q[2],along?edge.dx:edge.nx,along?edge.dz:edge.nz,hx,hy,hz,{bottom:true});
      finish(b,start,kind);
      return q;
    },
    prism(key,t,z,y,top,r,n,r2,kind=0){
      const q=room(t,z,y);
      const b=target(key,t,z,(y+top)*.5,q),start=b.pos.n/3;
      b.prism('fine',q[0],y,top,q[2],r,n,r2);
      finish(b,start,kind);
    }
  };
}

export function litFurnishings(cells,light={value:0}){
  const meshes=cells.meshes();
  if(!meshes.length)return meshes;
  const mat=meshes[0].material;
  mat.roughness=.63;
  mat.customProgramCacheKey=()=>'shop-bounce-4';
  mat.onBeforeCompile=s=>{
    s.uniforms.shopDusk=light;
    s.vertexShader='attribute float shopFinish; varying vec4 stock;\n'+s.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n stock=vec4(position,shopFinish);');
    s.fragmentShader='uniform float shopDusk; varying vec4 stock;\n'+s.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      // 1 oak boarding, 2 metal, 3 glass. Preserve the room's baked light.
      float kind=floor(stock.w+.5);
      float rangeFade=1.-smoothstep(5.,16.,length(vViewPosition));
      vec3 shopDx=dFdx(stock.xyz),shopDy=dFdy(stock.xyz);
      if(kind==1. && rangeFade>0.){
        vec3 face=abs(cross(shopDx,shopDy));
        // Fine horizontal laminations on shelf edges; broad grain on top.
        float across=face.y>max(face.x,face.z)?stock.z:stock.y;
        float drift=sin(stock.y*2.7+across*15.)*.65+sin(across*51.+stock.y*.9)*2.3;
        float grain=across*202.+drift+sin(across*32.+stock.y*1.5)*1.8;
        float coarse=sin(grain)*.072+sin(grain*.37)*.054;
        coarse*=1.-smoothstep(.007,.026,max(length(shopDx),length(shopDy)));
        float fine=sin(grain*3.07)*.052*(1.-smoothstep(.001,.005,max(length(shopDx),length(shopDy))));
        diffuseColor.rgb*=1.+rangeFade*(coarse+fine);
        roughnessFactor=.49+.06*coarse;
      }else if(kind==2.){
        metalnessFactor=.75;roughnessFactor=.32;
      }else if(kind==3.){
        roughnessFactor=.19;
      }
    `);
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 up=inverseTransformDirection(normal,viewMatrix);
      float pool=.26+.39*max(0.,up.y);
      vec3 bounce=vec3(1.,.78,.53);
      if(kind==1.)pool+=.14*shopDusk;
      if(kind==3.){
        // Darker glass at grazing angles and a warm spot through the body.
        float through=abs(dot(normal,normalize(vViewPosition)));
        outgoingLight*=1.-.27*rangeFade*(1.-through);
        pool+=rangeFade*shopDusk*.34*through*through;
      }
      // At and beyond 16 m this additive term is exactly zero.
      // Keep roughness, metalness, and ambient bounce at every distance.
      if((kind==2.||kind==3.) && rangeFade>0.){
        vec3 eyeDir=normalize(vViewPosition);
        // Broad ceiling strip and warm highlights in polished edges.
        vec3 ray=inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
        float band=1.-smoothstep(.024,.16,abs(ray.y-.41));
        // A ceiling strip illuminates only part of a curved bottle or post.
        float stripMask=smoothstep(.09,.53,abs(dot(ray.xz,vec2(.81,.586))));
        band*=.15+.85*stripMask;
        float edge=pow(max(0.,1.-abs(dot(normal,eyeDir))),4.);
        vec3 tint=kind==2.?mix(vec3(1.),diffuseColor.rgb,.52):vec3(.95,1.,1.);
        // A broad daylight reflection below the ceiling highlight.
        float streetSky=smoothstep(-.09,.14,ray.y)*(1.-smoothstep(.19,.39,ray.y));
        outgoingLight+=rangeFade*tint*vec3(.052,.073,.094)*streetSky*(1.-shopDusk)
          *(.24+.76*edge)*(kind==2.?1.:.72);
        outgoingLight+=rangeFade*tint*(vec3(.14,.18,.22)*edge+
          bounce*band*(.14+.19*shopDusk))*(kind==2. ? .73 : .32)*(1.-.83*abs(up.y));
      }
      // A horizontal shelf shades its underside. Cool skylight fills upward
      // faces during the day; leave the original evening warmth in place.
      float underside=rangeFade*max(0.,-up.y);
      float skylight=rangeFade*(1.-shopDusk)*max(0.,up.y);
      vec3 fillTint=mix(bounce,vec3(.81,.88,1.),.38*skylight);
      outgoingLight+=pool*(1.-.39*underside)*diffuseColor.rgb*fillTint;
      #include <opaque_fragment>`);
  };
  return meshes;
}
