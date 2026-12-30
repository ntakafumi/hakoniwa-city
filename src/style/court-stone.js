import * as THREE from 'three';

// Small scale mineral noise is in the stone maps. This second, continuous
// scale in building coordinates follows gravity and doesn't repeat at the
// joint between adjacent courses. Only the entrance material uses it.
export function weatherCourt(group,{origin,normal},night){
  const pos=new THREE.Vector3(...origin);
  const axis=new THREE.Vector3(...normal).normalize();
  const materials=new Set();
  group.traverse(obj=>{
    if(obj.userData?.landmarkId!=='ueno-honkan'||!obj.material?.isMeshStandardMaterial||materials.has(obj.material))return;
    if(!/^course\|(limestone|dressed|plinth|terracotta)$/.test(obj.name))return;
    const mat=obj.material;
    materials.add(mat);
    const start=mat.onBeforeCompile;
    mat.customProgramCacheKey=()=> 'course-depth-1';
    mat.onBeforeCompile=(shader,renderer)=>{
      start.call(mat,shader,renderer);
      Object.assign(shader.uniforms,{uEntryP:{value:pos},uEntryN:{value:axis},
        uEntryAtNight:{value:night?1:0}});
      shader.fragmentShader=`
        uniform vec3 uEntryP, uEntryN;
        uniform float uEntryAtNight;
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 local=cameraPosition-inverseTransformDirection(normalize(vViewPosition),viewMatrix)*length(vViewPosition)-uEntryP;
        float front=dot(local,uEntryN);
        float bay=abs(dot(local.xz,uEntryN.zx*vec2(1.,-1.)));
        float height=local.y+4.9;
        vec2 coord=vec2(.83*bay+.41*front,height);
        // Micro relief stays in the normal map. Two independent filtered
        // lookups supply broader tide marks and narrow vertical streaks.
        vec3 noiseA=texture2D(map,coord*vec2(.59,.021)+.412).rgb;
        vec3 noiseB=texture2D(map,coord*vec2(.13,.038)+.18).rgb;
        float damp=clamp((noiseB.r-noiseA.r)*1.94+.21,.0,.74);
        float foot=1.-smoothstep(1.3,3.54,height+noiseB.g*.47);
        float entry=smoothstep(-10.,-6.,front);
        float eave=entry>.5 ?16.47:13.15;
        float below=eave-height;
        float falloff=smoothstep(.0,.24,below)*(1.-smoothstep(.26,3.6,below));
        float wash=max(foot,falloff*.74);
        float band=max(0.,1.-abs(height-12.12)*2.33)*entry;
        float edge=1.-smoothstep(.0,.432,min(abs(bay-8.56),abs(bay-14.61)));
        float portalShade=smoothstep(7.,9.1,bay)*entry*edge*(1.-smoothstep(11.,13.,height));
        float ledge=max(0.,1.-abs(height-1.87)*3.55)*entry;
        outgoingLight*=1.-(.139+.5*damp)*wash-.161*band-.089*portalShade-.127*ledge;
        outgoingLight*=vec3(1.)-vec3(.09,.085,.108)*damp;
        // Local bounce from the pavement and from the lit entrance,
        // strongest on the inside of the reveals, softer toward the roof.
        vec3 lightSum=vec3(0.);
        float warm=0.;
        for(int i=-1;i<=1;i++){
          vec3 toLight=vec3(bay-5.9*float(i),height-6.6,front+5.22);
          warm+=1./(1.+.66*dot(toLight,toLight));
        }
        float steps=1.-smoothstep(.0,5.,abs(height-2.5));
        lightSum=vec3(1.,.77,.49)*steps*entry*(.077+.03*noiseA.b)*(1.-uEntryAtNight);
        lightSum+=vec3(1.,.51,.19)*warm*(.39+.88*uEntryAtNight);
        outgoingLight+=diffuseColor.rgb*lightSum;
        #include <opaque_fragment>`);
    };
  });
}


// Analytical ambient occlusion in the space of a deep portico. This is
// additional *indirect* shelter. The directional shadow is still computed
// by the ordinary, time-dependent shadow pass. No render target is needed.
export function weatherRotunda(group,{origin,normal},night) {
  const pos=new THREE.Vector3(...origin),axis=new THREE.Vector3(...normal).normalize();
  const seen=new Set();
  group.traverse(obj=>{
    if(obj.userData?.landmarkId!=='ueno-hyokeikan'||!obj.material?.isMeshStandardMaterial||
      !obj.material.map||!obj.name.startsWith('course|')||seen.has(obj.material))return;
    const m=obj.material,previous=m.onBeforeCompile;
    seen.add(m);
    const kind=obj.name.slice(7);
    const style=kind==='verdigris'?'oxide':kind==='statuary'?'statue':kind==='bronze'?'metal':'ashlar';
    m.customProgramCacheKey=()=> 'rotunda-shelter-2-'+style;
    m.onBeforeCompile=(s,renderer)=>{
      previous.call(m,s,renderer);
      Object.assign(s.uniforms,{uMuseumBase:{value:pos},uMuseumFront:{value:axis},uMuseumDusk:{value:night?1:0}});
      s.fragmentShader='uniform vec3 uMuseumBase,uMuseumFront;\nuniform float uMuseumDusk;\n'+s.fragmentShader
        .replace('#include <opaque_fragment>',rotundaLighting(style)+'\n#include <opaque_fragment>');
    };
  });
}
function rotundaLighting(style){
  const common=`
    vec3 toStone=cameraPosition-inverseTransformDirection(normalize(vViewPosition),viewMatrix)*length(vViewPosition)-uMuseumBase;
    float depthToGate=dot(toStone,uMuseumFront);
    float sideBay=dot(toStone.xz,uMuseumFront.zx*vec2(1.,-1.));
    float u=abs(sideBay),v=depthToGate,h=toStone.y;
    vec3 gn=inverseTransformDirection(normal,viewMatrix);
    vec2 wallUV=vec2(sideBay*.793+.27*v,h);
    vec3 run=texture2D(map,wallUV*vec2(.377,.037)+.133).rgb;
    vec3 largeMark=texture2D(map,wallUV*vec2(.079,.034)+.21).rgb;
    float patina=clamp(.41+2.14*(largeMark.g-run.r),0.,1.);
  `;
  if(style==='oxide')return common+`
    float seam=pow(abs(sin((sideBay+.19*v)*3.47+.18*run.r)),6.);
    float streak=mix(.43,.96,patina)*(.27+.73*seam);
    outgoingLight*=vec3(.89,.94,.975)-vec3(.36,.27,.19)*streak;
    outgoingLight*=.79+.21*smoothstep(-.1,.68,gn.y);
    outgoingLight+=diffuseColor.rgb*vec3(.14,.2,.25)*max(gn.y,0.)*(1.-uMuseumDusk);
  `;
  if(style==='statue')return common+`
    float skylight=smoothstep(-.56,.89,gn.y);
    float gleam=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    outgoingLight*=.69+skylight*.43;
    outgoingLight+=vec3(.04,.053,.055)*gleam*(.35+skylight)+(.024+.081*skylight)*vec3(.86,1.,.98)*(1.-uMuseumDusk);
    outgoingLight*=.44+.56*smoothstep(2.51,2.89,h);
  `;
  return common+`
    float groundStain=1.-smoothstep(.46,1.93,h+run.g*.34);
    float wallEdge=1.-smoothstep(.04,.68,min(abs(u-5.57),min(abs(u-22.2),abs(u-32.))));
    float vault=smoothstep(7.15,8.11,v)*(1.-smoothstep(12.17,13.02,v))*(1.-smoothstep(4.44,5.14,u));
    float indoors=vault*(1.-smoothstep(13.4,13.65,h));
    float fromSun=smoothstep(8.44,12.68,v);
    float soffit=smoothstep(10.,13.64,h);
    float overhang=indoors*clamp(.78-.55*fromSun+.32*soffit,.14,.849);
    float spring=1.-smoothstep(0.,.52,min(abs(h-4.6),abs(h-13.95)));
    float sill=1.-smoothstep(0.,.38,min(abs(h-5.77),abs(h-11.56)));
    float sideWall=smoothstep(5.56,7.56,u);
    float eave=smoothstep(12.3,14.36,h)*(1.-smoothstep(14.43,14.95,h));
    float contacts=1.-smoothstep(.46,.92,length(vec2(min(abs(u-1.56),abs(u-3.87)),v-12.08)));
    float plinth=contacts*(1.-smoothstep(.63,1.31,abs(h-2.624)));
    float vertical=(1.-abs(gn.y));
    float ledges=sideWall*(.22*spring+.145*sill+.21*eave);
    float localOcclusion=clamp((wallEdge*.185+ledges)*vertical+.29*groundStain+.27*plinth,0.,.64);
    vec3 warmth=vec3(1.,.914,.759)*(1.-smoothstep(2.8,6.4,h));
    float nearLamp=1./(1.+.58*dot(vec3(u,h-10.8,v-10.4),vec3(u,h-10.8,v-10.4)));
    outgoingLight*=1.-overhang;
    outgoingLight*=1.-localOcclusion;
    outgoingLight*=vec3(.95,.94,.95)-vec3(.25,.255,.26)*patina*(.36+groundStain*.55+.52*eave+.68*spring);
    outgoingLight*=1.-.32*smoothstep(.05,.92,-gn.y);
    outgoingLight+=diffuseColor.rgb*(warmth*.046*(1.-uMuseumDusk)+
      vec3(1.,.54,.22)*nearLamp*(.057+1.55*uMuseumDusk))*indoors;
  `;
}
