import * as THREE from 'three';

// A shallow architectural recess looks out on a garden. Project a single
// view of that actual garden onto a proxy plane several metres beyond it.
// Preserve the unprojected glass and the space visible through the doors.
// No environment photograph, per-window camera or live second view.
export function courtVista({origin,normal,reach=38}){
  const position=new THREE.Vector3(...origin),direction=new THREE.Vector3(...normal).normalize();
  const view=new THREE.PerspectiveCamera(87,2.25,.22,380);
  view.position.copy(position);
  view.lookAt(position.clone().add(direction));view.updateMatrixWorld();
  const uniforms={
    uCourtView:{value:null},uCourtActive:{value:0},uCourtPosition:{value:position},
    uCourtDirection:{value:direction},uCourtDistance:{value:reach},
    uCourtProject:{value:new THREE.Matrix4().multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse)}
  };
  const pane=(material,door=false)=>{
    const apply=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
    material.customProgramCacheKey=()=>key+(door?'-court-v1-door':'-court-v1');
    material.onBeforeCompile=(shader,renderer)=>{
      apply.call(material,shader,renderer);
      Object.assign(shader.uniforms,uniforms);
      shader.fragmentShader='uniform sampler2D uCourtView; uniform float uCourtActive, uCourtDistance; uniform mat4 uCourtProject; uniform vec3 uCourtPosition, uCourtDirection;\n'+
        shader.fragmentShader.replace('#include <opaque_fragment>',`
          if(uCourtActive>.5){
            vec3 vToEye=normalize(vViewPosition);
            vec3 worldP=cameraPosition-inverseTransformDirection(vToEye,viewMatrix)*length(vViewPosition);
            vec3 fromCourt=worldP-uCourtPosition;
            vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
            vec3 reflectedRay=inverseTransformDirection(reflect(-vToEye,normal),viewMatrix);
            float rayCos=dot(reflectedRay,uCourtDirection);
            if(rayCos>.18&&dot(nWorld,uCourtDirection)>.9&&abs(dot(fromCourt,uCourtDirection))<20.&&length(fromCourt)<65.){
              float delta=(uCourtDistance-dot(fromCourt,uCourtDirection))/rayCos;
              vec4 q=uCourtProject*vec4(worldP+delta*reflectedRay,1.);
              vec2 p=q.xy/q.w*.5+.5;
              float coverage=smoothstep(.012,.161,min(min(p.x,1.-p.x),min(p.y,1.-p.y)));
              vec2 bend=sin(vec2(dot(worldP.xz,uCourtDirection.zx*vec2(1.,-1.)),worldP.y)*3.07)*.00094;
              vec3 garden=texture2D(uCourtView,clamp(p+bend,.001,.999)).rgb;
              float grazing=pow(1.-clamp(abs(dot(normal,vToEye)),0.,1.),3.);
              float reflectance=(${door?'.164':'.247'}+.35*grazing)*coverage;
              // Recessed head and reveals cut off some incident skylight.
              float depth=dot(fromCourt,uCourtDirection);
              float x=dot(fromCourt.xz,uCourtDirection.zx*vec2(1.,-1.));
              float span=depth< -11.?2.15:max(.82,-depth);
              float exitHeight=fromCourt.y+span*reflectedRay.y/rayCos;
              float header=depth< -11.?7.94:depth< -4.?7.15:11.35;
              float soffit=smoothstep(header-.67,header+.12,exitHeight);
              reflectance*=1.-.54*smoothstep(.02,.35,reflectedRay.y);
              reflectance*=1.-.89*soffit;
              // Sky is filtered twice through weathered glass; the foliage
              // below the horizon stays legible, even at a grazing angle.
              garden=mix(garden,vec3(dot(garden,vec3(.33,.52,.15))),.241);
              if(depth< -4.&&depth> -11.){
                float lateral=x+dot(reflectedRay.xz,uCourtDirection.zx*vec2(1.,-1.))*
                  (span-2.56)/rayCos;
                float column=1.-smoothstep(.67,.91,abs(abs(lateral)-2.95));
                float cheek=smoothstep(8.22,8.71,abs(lateral));
                vec3 pale=.46*vec3(.61,.49,.344)+garden*.11;
                garden=mix(garden,pale,max(column,cheek));
              }
              float alpha=diffuseColor.a*(1.-reflectance)+reflectance;
              outgoingLight=mix(outgoingLight,garden*vec3(.83,.914,.91),reflectance/max(.001,alpha));
              diffuseColor.a=alpha;
            }
          }
          #include <opaque_fragment>`);
    };
    return material;
  };
  return {view,pane,uniforms};
}

// One target per player. The image is replaced on map, weather, daylight
// or render-style changes. Distant sites stay unallocated.
export function vistaCache(){
  let target=null,active=null;
  function invalidate(release=false){
    if(active){
      active.uniforms.uCourtActive.value=0;
      active.uniforms.uCourtView.value=null;
    }
    if(release){target?.dispose();target=null;}
    active=null;
  }
  function prepare(vista,renderer,scene,eye,player,puffs){
    if(!vista||active===vista)return;
    const {view,uniforms}=vista;
    if(eye.position.distanceToSquared(view.position)>22500)return;
    invalidate();
    if(!target)target=new THREE.WebGLRenderTarget(864,384,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
    const prev=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate;
    const hidden=[player,puffs].filter(o=>o?.visible);
    try{
      for(const obj of hidden)obj.visible=false;
      renderer.shadowMap.autoUpdate=false;
      renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,view);
      uniforms.uCourtView.value=target.texture;
      uniforms.uCourtActive.value=1;active=vista;
    }finally{
      for(const obj of hidden)obj.visible=true;
      renderer.setRenderTarget(prev);
      renderer.shadowMap.autoUpdate=auto;
    }
  }
  return {prepare,invalidate};
}

