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
  const lamps=Math.max(2,Math.min(5,Math.round((right-left)/2.2)));
  const pitch=(right-left)/lamps;
  const scratch=[0,0,0];
  function target(key,t,z,h,q){
    const bucket=cells.target(key,q[0],q[2]);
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
    box(key,t,z,y,hx,hy,hz,along){
      const q=room(t,z,y);
      target(key,t,z,y,q).box('fine',q[0],y,q[2],along?edge.dx:edge.nx,along?edge.dz:edge.nz,hx,hy,hz,{bottom:true});
      return q;
    },
    prism(key,t,z,y,top,r,n,r2){
      const q=room(t,z,y);
      target(key,t,z,(y+top)*.5,q).prism('fine',q[0],y,top,q[2],r,n,r2);
    }
  };
}

export function litFurnishings(cells){
  const meshes=cells.meshes();
  if(!meshes.length)return meshes;
  const mat=meshes[0].material;
  mat.roughness=.63;
  mat.customProgramCacheKey=()=>'shop-bounce-1';
  mat.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 up=inverseTransformDirection(normal,viewMatrix);
      float pool=.26+.39*max(0.,up.y);
      outgoingLight+=pool*diffuseColor.rgb*vec3(1.,.78,.53);
      #include <opaque_fragment>`);
  };
  return meshes;
}
