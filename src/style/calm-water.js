import {Vector4} from 'three';

// All water still shares one planar pass. Give the pass to the closest
// visible formal pool instead of averaging its altitude with distant ponds.
export function poolLevel(pools,x,z,dx,dz,fallback) {
  let level=fallback,best=Infinity;
  for(const p of pools){
    const a=p.cx-x,b=p.cz-z,r=.5*Math.hypot(p.long,p.short),l=Math.hypot(a,b);
    const forward=dx*a+dz*b;
    if(l>135+r || forward < -r || !Number.isFinite(p.level))continue;
    const score=l-r+.7*Math.abs(a*dz-b*dx);
    if(score<best){best=score;level=p.level;}
  }
  return level;
}

export function reflectingCourt(mesh,formalPools,night){
  const pools=Array.from(formalPools?.values()||[]).filter(p=>Number.isFinite(p.level));
  if(!pools.length)return null;
  mesh.mirrorLevel=(camera)=>{
    const e=camera.matrixWorld.elements;
    return poolLevel(pools,camera.position.x,camera.position.z,-e[8],-e[10],mesh.userData.level);
  };
  const p=pools.find(p=>p.jet===0);
  if(!p)return null;
  return {
    uCourtAxes:{value:new Vector4(p.cx,p.cz,p.ux,p.uz)},
    uCourtSize:{value:new Vector4(p.long*.5+1,p.short*.5+1,night?.127:1,p.level)}
  };
}

export function formalReflection(shader,court){
  if(!court)return;
  Object.assign(shader.uniforms,court);
  // View-dependent Fresnel response. Low amplitudes and three crossing
  // wave trains break up the image without making the building unreadable.
  // Fade subpixel waves instead of letting them shimmer during walks.
  shader.fragmentShader='uniform vec4 uCourtAxes,uCourtSize;\n'+shader.fragmentShader
    .replace('#include <opaque_fragment>', `
      vec2 offsetP = vWetUv - uCourtAxes.xy;
      vec2 poolP = vec2(dot(offsetP,uCourtAxes.zw),dot(offsetP,vec2(-uCourtAxes.w,uCourtAxes.z)));
      float phase1=dot(poolP,vec2(14.28,3.72)) + uLifeTime*2.19;
      float phase2=dot(poolP,vec2(7.4,-1.23)) - uLifeTime*1.3;
      float phase3=dot(poolP,vec2(27.7,-3.82)) + uLifeTime*3.06;
      vec3 aa = vec3(1.) - smoothstep(vec3(1.5),vec3(4.8),fwidth(vec3(phase1,phase2,phase3)));
      if(all(lessThan(abs(poolP),uCourtSize.xy))){
        vec3 viewVector=normalize(vViewPosition);
        float angle=clamp(abs(dot(viewVector,viewMatrix[1].xyz)),.0,1.);
        vec3 wave=sin(vec3(phase1+.39*sin(phase2),phase2,phase3))*aa;
        float r=dot(wave,vec3(.47,.31,.22))+.17*flowColor.g+.88*normal.x;
        vec2 bend=vec2(r*.0022+.00063*wave.z,r*.0066+.0018*wave.x);
        vec3 reflected=vec3(.165,.218,.23)*uCourtSize.z;
        float f=.035+.918*pow(1.-angle,4.7);
        if(uReflStrength>.0 && vReflCoord.w>.001){
          vec2 suv=vReflCoord.xy/vReflCoord.w;
          reflected=texture2D(uRefl,clamp(suv+bend,.002,.998)).rgb;
        }else{
          reflected+=vec3(.049,.084,.102)*r*uCourtSize.z;
        }
        float depthFade=smoothstep(.15,1.8,min(uCourtSize.x-abs(poolP.x),uCourtSize.y-abs(poolP.y)));
        vec3 bed=vec3(.059,.083,.048)*uCourtSize.z*(.87+.13*r)*(.53+.47*depthFade);
        vec3 glaze=reflected*vec3(.94,.946,.84);
        outgoingLight=mix(bed,glaze,clamp(f+.091+.037*r,.055,.949));
        diffuseColor.a=.987*smoothstep(.30,.54,wetK);
      }
      #include <opaque_fragment>`);
}

