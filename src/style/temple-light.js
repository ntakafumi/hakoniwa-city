import * as THREE from 'three';

// A light-coloured court returns diffuse daylight into deep eaves. Use
// face direction and the distance to the outer row of pillars to estimate
// that hemisphere. No screen-space pass, light array or texture downloads.
//                   front    side  eave   lantern v,y  porch floor
const shape={
  'todaiji-daibutsuden':[25.24,28.51,17.49,0,0,1.585],
  'todaiji-chumon':[4.13,12.83,10.78,0,0,0],
  'todaiji-lantern':[.76,.76,4.6,0,0,.927],
  'kiyomizu-hondo':[12.1,15.84,9.92,0,0,0],
  'fushimi-inari-romon':[2.75,5.1,8.38,0,0,.36],
  'fushimi-inari-gehaiden':[4.18,6.11,4.45,0,0,1.16],
  'fushimi-inari-naihaiden':[4.61,8.17,4.73,0,0,.873],
  'sensoji-hozomon':[4.1,10.55,8.89,1.26,4.93,0],
  'sensoji-kaminarimon':[3,5.7,7.77,.65,4.46,0],
  'sensoji-nitenmon':[2.45,4.07,6.11,0,0,0],
  'sensoji-hondo':[22.5,17.25,12.99,21.77,7.86,3.25],
  'sensoji-pagoda':[5,5,7.96,0,0,5],
  'asakusa-jinja':[4.85,7.67,6.82,0,0,1.01]
};
export function templeLight(group,sites,mood) {
  const panels=new Map(),rows=new Set();
  for(const q of sites||[]){
    if(q.rows?.method==='inferred-along-way')rows.add(q.id);
    const size=shape[q.id];
    if(!size||!Number.isFinite(q.facing)||!Number.isFinite(q.datum))continue;
    const angle=q.facing*Math.PI/180;
    panels.set(q.id,{origin:new THREE.Vector3(q.x,q.datum,q.z),axis:new THREE.Vector2(Math.sin(angle),-Math.cos(angle)),
      extent:new THREE.Vector3(...size.slice(0,3)),lantern:new THREE.Vector3(...size.slice(3))});
  }
  if(!panels.size&&!rows.size)return;
  const day=mood.night?0:Math.min(1,Math.max(.22,(mood.sunIntensity||0)*.39));
  const seen=new Set();
  group.traverse(o=>{
    const id=o.userData?.landmarkId,mat=o.material;
    if(!mat?.isMeshStandardMaterial||seen.has(mat)||mat.transparent)return;
    if(rows.has(id)){
      if(day&&(o.name.startsWith('v|')||o.name==='port|vermilion')){
        seen.add(mat);
        rowDaylight(mat,day);
      }
      return;
    }
    const q=panels.get(id);
    if(!q)return;
    seen.add(mat);
    const paint=o.name.startsWith('v|'),paper=o.name.startsWith('lt|'),gold=o.name.startsWith('au|'),
      metal=o.name.startsWith('u|'),wood=o.name.startsWith('w|');
    const type=paint?1:paper?2:gold?3:metal?4:wood?5:0;
    const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-precinct-3-'+type;
    mat.onBeforeCompile=(s,r)=>{
      previous.call(mat,s,r);
      Object.assign(s.uniforms,{uPrecinctOrigin:{value:q.origin},uPrecinctAxis:{value:q.axis},
        uPrecinctExtent:{value:q.extent},uLampSite:{value:q.lantern},uTempleDay:{value:day}});
      s.fragmentShader=`
        uniform vec3 uPrecinctOrigin,uPrecinctExtent,uLampSite;
        uniform vec2 uPrecinctAxis;
        uniform float uTempleDay;
      `+s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 siteP=cameraPosition-inverseTransformDirection(normalize(vViewPosition),viewMatrix)*length(vViewPosition)-uPrecinctOrigin;
        vec3 gnT=inverseTransformDirection(normal,viewMatrix);
        vec2 e=uPrecinctAxis, a=vec2(e.y,-e.x);
        vec3 axisP=vec3(dot(siteP.xz,a),siteP.y,dot(siteP.xz,e));
        float verticalT=1.-abs(gnT.y);
        float ridgeT=uPrecinctExtent.z;
        float porchT=max(0.,axisP.y-uLampSite.z);
        float edgeT=max(abs(axisP.x)-uPrecinctExtent.y,abs(axisP.z)-uPrecinctExtent.x);
        float openT=smoothstep(-4.9,1.7,edgeT);
        float upT=smoothstep(.16,.83,gnT.y);
        float downT=smoothstep(.05,.79,-gnT.y);
        float dripT=1.-smoothstep(.09,1.38,porchT);
        float bottomT=1.-smoothstep(0.,.51,porchT);
        float underT=1.-smoothstep(.74*ridgeT,1.07*ridgeT,axisP.y);
        float closeT=1.-smoothstep(16.,62.,length(vViewPosition));
        float contactT=verticalT*(.166*dripT+.29*bottomT);
        float litT=mix(.38,.96,openT)+.19*downT;
        float returnT=litT*(.82+.24*underT)*(1.-upT*.91);
        vec3 reflectedT=vec3(.371,.393,.39)*uTempleDay*returnT;
        float duskT=1.-uTempleDay;
        // Small shielded fittings on the lower gallery. Attenuate in
        // building space so the pools do not follow the camera.
        float phaseT=fract(axisP.x/4.2+.5)-.5;
        vec3 spotT=vec3(phaseT*4.2,(porchT-1.82)*.64,edgeT-.42);
        float warmT=1./(1.+dot(spotT,spotT)*.45);
        vec3 amberT=vec3(1.,.568,.263);
        reflectedT+=duskT*amberT*(.161*litT+.773*warmT);
        vec3 lampT=vec3(axisP.x,axisP.y-uLampSite.y,axisP.z-uLampSite.x);
        float localT=step(.1,uLampSite.y)/(1.+dot(lampT,lampT)*.244);
        reflectedT+=amberT*localT*(.16+.92*duskT);
        ${paint||wood?`
          vec2 uvT=vec2(dot(siteP.xz,vec2(.79,.671)),axisP.y);
          vec3 broadT=texture2D(map,uvT*vec2(.34,.167)).rgb;
          vec3 grainT=texture2D(map,uvT*vec2(1.782,.281)+.36).rgb;
          float agingT=clamp((broadT.r-grainT.r)*3.12,-.19,.174);
          float rubT=smoothstep(.032,.12,broadT.r-grainT.r)*dripT;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.459,.229,.11),closeT*rubT*.264);
          outgoingLight*=1.+agingT*closeT;
          reflectedT+=vec3(.081,.104,.127)*upT*closeT*uTempleDay;
          float chalkT=closeT*clamp((grainT.g-broadT.g)*15.+.148,.02,.82);
          outgoingLight+=vec3(.042,.039,.034)*chalkT*verticalT*uTempleDay;
          reflectedT+=uTempleDay*chalkT*vec3(-.036,.094,.126);
        `:''}
        ${paper?'reflectedT+=vec3(.391,.398,.357)+duskT*vec3(1.51,.97,.47);':''}
        ${gold||metal?`
          float rimT=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),2.);
          outgoingLight+=vec3(.89,.939,1.)*(.015+.074*rimT)*(.27+.73*uTempleDay);
        `:''}
        outgoingLight=(outgoingLight+diffuseColor.rgb*reflectedT)*(1.-contactT);
        #include <opaque_fragment>`);
    };
  });
}

// A curving row has no single facade axis or floor height. The bright path
// and opposite lacquered posts return warm light to the shadow side. Mask
// it on top surfaces and sunlit paint, retaining the shadows across the path.
function rowDaylight(mat,day){
  const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-torii-row-1';
  mat.onBeforeCompile=(s,r)=>{
    previous.call(mat,s,r);
    s.uniforms.uRowDay={value:day};
    s.fragmentShader='uniform float uRowDay;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float nyRow=inverseTransformDirection(normal,viewMatrix).y;
      float pathRow=1.-smoothstep(.02,.92,nyRow);
      float shadeRow=1.-smoothstep(.09,.55,outgoingLight.r);
      float sideRow=1.-abs(nyRow);
      float rimRow=1.-min(1.,abs(dot(normal,normalize(vViewPosition))));
      vec3 bounceRow=vec3(.265,.226,.186)*pathRow+vec3(.079,.029,.013)*sideRow;
      outgoingLight+=uRowDay*(.23+.77*shadeRow)*(
        diffuseColor.rgb*bounceRow+vec3(.03,.022,.017)*rimRow*rimRow*sideRow);
      #include <opaque_fragment>`);
  };
}
