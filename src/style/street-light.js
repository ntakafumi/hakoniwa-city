import { installAvatarDepth } from './avatar-depth.js';
import {shopLight} from './shop-light.js';
import {C} from '../surface.js';
import { installSparseMorph } from './sparse-morph.js';
import * as THREE from 'three';

// Linear light, in metres. Rasterise once for a town, so that adding a street
// lamp never adds another render pass or a shadow map.
export function streetLight(ground, lots, heads, size, night, surface, sillLights=[]) {
  const canvas=document.createElement('canvas');
  const n=Math.min(2048,Math.ceil(size*4));
  canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#000';ctx.fillRect(0,0,n,n);
  ctx.translate(n/2,n/2);ctx.scale(n/size,n/size);
  ctx.globalCompositeOperation='lighter';
  function pool(x,z,r,s,angle,colour,power){
    ctx.save();ctx.translate(x,z);ctx.rotate(angle);ctx.scale(r,s);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    for(const [d,k] of [[0,1],[.23,.82],[.52,.37],[.8,.07],[1,0]])
      g.addColorStop(d,'rgba('+colour+','+power*k+')');
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  for(const [x,,z,h,angle,kind] of heads) {
    if(kind==='shelter'){
      pool(x,z,4.7,3.75,-angle,'245,231,199',night?.84:.52);
      continue;
    }
    if(h===0) continue;
    const radius=h?6.1:8;
    pool(x,z,radius,radius,0,h?'255,184,103':'255,203,142',night?.85:.63);
    pool(x,z,radius*.65,radius*.65,0,'255,199,117',night?.36:.26);
  }
  for(const {x,z,rot} of surface.stationSquare?.buses||[]){
    const c=Math.cos(rot),s=Math.sin(rot);
    for(const k of [-.9,.9])pool(x+6.7*c+k*s,z-6.7*s+k*c,4.5,1.32,-rot,'255,237,197',night?.74:.38);
  }
  for(const lot of lots){
    const {front:f,seed,approach}=lot;
    if(!f)continue;
    const kind=lot.use||lot.kind;
    const x=approach?.x??f.x,z=approach?.z??f.z;
    // Local coordinates: the light is in front of this entrance, not
    // behind the facade or projected from the building's centroid.
    const home=kind==='house'||kind==='townhouse',flats=kind==='apartment';
    if(home||flats||kind==='shop'||kind==='office'||kind==='public'){
      const r=home?1.42:flats?2.12:2.62;
      const reach=home?2.45:flats?3.2:3.55;
      const lamp=home&&!lot.recessed?Math.min(.82,f.len*.28):0;
      const profile=kind==='shop'?shopLight(lot.trade):null;
      const tint=profile?.tint??(home?'255,167,90':flats?'255,209,152':
        ['pharmacy','estate_agent','bank','clinic'].includes(lot.trade)?'207,225,255':
        kind==='shop'?'255,170,92':'222,232,255');
      const k=(night?1:.74)*(.81+(seed%11)*.021)*(profile?.level??1);
      ctx.save();ctx.transform(f.dx,f.dz,f.nx,f.nz,x,z);
      ctx.beginPath();
      const frontage=!home&&!flats;
      const center=(f.x-x)*f.dx+(f.z-z)*f.dz;
      const span=frontage?f.len*.5+.45:r*1.25;
      const offset=frontage?center:0,steps=Math.min(128,Math.max(12,Math.ceil(span*4)));
      ctx.moveTo(offset-span,0);
      for(let i=0;i<=steps;i++){
        const off=offset+span*(2*i/steps-1);
        let d=.3;
        while(d<reach+1){
          const px=x+off*f.dx+d*f.nx,pz=z+off*f.dz+d*f.nz;
          if(surface.classAt(px,pz)===C.BUILDING||surface.wet.at(px,pz))break;
          d+=.42;
        }
        ctx.lineTo(off,d);
      }
      ctx.lineTo(offset+span,0);ctx.closePath();ctx.clip();
      pool(lamp,.48,r,reach,0,tint,(home?.53:flats?.60:.36)*k);
      pool(lamp,.2,r*.51,reach*.34,0,tint,.3*k);
      if(flats||lot.recessed)for(const u of [-.63,.63])pool(u,1.12,.54,1.65,0,tint,.22*k);
      // Project the doorway onto the existing light field. The lot clip
      // above stops the beam at water and opposing buildings.
      if (kind === 'shop') {
        const half = Math.min(f.len * .36, lot.recessed ? .88 : 1.04);
        const length = Math.min(reach + .75, 3.65 * (profile?.depth ?? 1));
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(center-half, 0); ctx.lineTo(center+half, 0);
        ctx.lineTo(center+half*1.85, length); ctx.lineTo(center-half*1.85, length);
        ctx.closePath(); ctx.clip();
        pool(center, .62, half*1.82, length, 0, tint, .41*k);
        ctx.restore();
        // Glazing either side of the doorway. Keep a gap behind each
        // pier and soften the wash as it reaches the kerb. Bake once.
        if (lot.recessed && f.len>4.2) {
          const wing=Math.min(3.8,f.len*.5-half-.22);
          const bays=Math.max(1,Math.round(wing/1.45));
          const pitch=wing/bays;
          for(const side of [-1,1])for(let i=0;i<bays;i++){
            const at=center+side*(half+.12+(i+.5)*pitch);
            pool(at,.22,.54*pitch,1.28,0,tint,.29*k);
            pool(at,.8,.79*pitch,1.94,0,tint,.105*k);
          }
        }
        if (lot.lanternOffset != null) {
          const u = center + lot.lanternOffset;
          pool(u, .58, 1.22, 1.84, 0, '255,83,28', .53*k);
          pool(u, 1.26, .64, 2.12, 0, '255,116,45', .23*k);
        }
      }
      // Diffuse spill from a glazed room, within the existing obstruction
      // mask. The recess cuts off oblique light at both jambs.
      if(kind==='shop' && lot.displayDepth!=null && f.len>2.6){
        const bays=Math.max(2,Math.min(10,Math.round(f.len/1.8)));
        const pitch=f.len/bays, beam=1/(1+lot.displayDepth*.65);
        for(let i=0;i<bays;i++){
          const u=center+(i-(bays-1)*.5)*pitch;
          // Split the same light budget between the threshold and a
          // softer wash outside. The shared obstruction clip stays active.
          const split=.36*beam;
          pool(u,1.58,Math.min(2.8,pitch*1.14),2.7*beam,0,tint,.24*k*beam*(1.-split));
          pool(u,.39,Math.min(1.24,pitch*.46),1.34*beam,0,tint,.24*k*beam*split);
        }
      }
      if(frontage){
        const count=Math.min(8,Math.max(1,Math.round(f.len/2.6)));
        for(let j=0;j<count;j++){
          const u=center+f.len*((j+.5)/count-.5);
          pool(u,.46,Math.min(3.5,f.len/count*.84),(lot.recessed?3.3:4.1)*(profile?.depth??1),0,tint,night?.59:.37);
        }
      }
      ctx.restore();
    }
  }
  // Only lit ground-floor panes. Bake in facade coordinates so side
  // windows can illuminate a passage independently of the entrance.
  for(const [[x,y,z],[nx,,nz],w,h,cool] of sillLights){
    const sill=y-surface.heightAt(x,z);
    if(sill<-.2 || sill>1.9)continue;
    const width=Math.min(2.6,w*.56+.34), reach=Math.min(3.8,1.65+.76*h);
    const power=(night?.46:.29)*Math.min(1,w*h*.42)/(1+.36*Math.max(0,sill));
    ctx.save();ctx.transform(nz,-nx,nx,nz,x,z);
    ctx.beginPath();ctx.moveTo(-width,0);
    for(let j=-4;j<=4;j++){
      const u=j*width*.25;
      let t=.24;
      for(;t<reach;t+=.3){
        const px=x+u*nz+t*nx,pz=z-u*nx+t*nz;
        if(surface.classAt(px,pz)===C.BUILDING||surface.wet.at(px,pz))break;
      }
      ctx.lineTo(u,t-.18);
    }
    ctx.lineTo(width,0);ctx.closePath();ctx.clip();
    pool(0,.48,width,reach,0,cool?'219,232,255':'255,202,133',power);
    ctx.restore();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.flipY=false;
  const uniforms={ streetLux:{value:map},streetSize:{value:size} };
  ground.traverse(o=>{
    if(!o.name.startsWith('Terrain ')) return;
    const mat=o.material, previous=mat.onBeforeCompile, key=mat.customProgramCacheKey;
    mat.customProgramCacheKey=()=>key()+'-street-field';
    mat.onBeforeCompile=(s,r)=>{
      previous(s,r); Object.assign(s.uniforms,uniforms);
      s.fragmentShader='uniform sampler2D streetLux; uniform float streetSize;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 lux=texture2D(streetLux,vGroundXZ/streetSize+.5).rgb;
        outgoingLight+=lux*(diffuseColor.rgb*1.42+.036)*(1.-.48*groundPuddle);
        #ifdef STREET_MATERIAL
          if(streetWet>.01){
            // World-space approximation to broad streaks from the actual
            // street irradiance. Shift the sample away from the viewer:
            // a lamp's reflection reaches the observer before its foot.
            vec2 away=vGroundXZ-cameraPosition.xz;
            float travel=length(away);
            vec2 ray=away/max(.1,travel);
            vec2 transverse=vec2(ray.y,-ray.x);
            vec2 at=vGroundXZ+transverse*wetGrain*.36;
            vec3 warm=texture2D(streetLux,(at+ray*min(16.,travel*1.64))/streetSize+.5).rgb;
            vec3 nearLight=texture2D(streetLux,(at+ray*min(8.,travel*.77))/streetSize+.5).rgb;
            float speckle=texture2D(uDetail,vGroundXZ*1.9).r;
            vec3 lit=max(warm,nearLight*.84);
            lit=mix(lit,vec3(1.,.69,.43)*lit.r,.38);
            outgoingLight+=lit*lit*lit*(.026+.053*speckle)*streetWet*(.52+.48*groundPuddle);
          }
        #endif
        #include <opaque_fragment>`);
    };
  });
  return map;
}

export function groundContact(ground){
  const contact=ground.contact=[new THREE.Vector4(),new THREE.Vector4(),new THREE.Vector4()];
  ground.traverse(o=>{
    if(!o.name.startsWith('Terrain '))return;
    const mat=o.material, previous=mat.onBeforeCompile, key=mat.customProgramCacheKey;
    mat.customProgramCacheKey=()=>key()+'-contact';
    mat.onBeforeCompile=(s,r)=>{
      previous(s,r);
      s.uniforms.footShade={value:contact};
      s.fragmentShader='uniform vec4 footShade[3];\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 local=(vGroundXZ-footShade[0].xy)*footShade[0].z;
        if(footShade[0].w>0. && dot(local,local)<2.25){
          float shade=.32*exp(-4.8*dot(local,local));
          for(int k=1;k<=2;k++){
            vec2 foot=(vGroundXZ-footShade[k].xy)*footShade[0].z;
            shade+=.56*footShade[k].w*exp(-42.*dot(foot,foot));
          }
          outgoingLight*=1.-min(.8,shade)*footShade[0].w;
        }
        #include <opaque_fragment>`);
    };
  });
}

// Preserve each GLB's maps, metalness and exposure controls. Approximate
// broad reflected light for rough surfaces whose environment is nearly black.
export function characterFill(playerMatrix){
  const active={value:0}, light={value:null}, lamps={value:null}, span={value:1};
  const installed=new WeakSet();
  let scaleFactor=1,tracked=null,feet=[];
  const point=new THREE.Vector3();
  // GLB joints often have numeric names. Pick two separated, low joints
  // in the initial pose. A rigid avatar only needs the wider body shadow.
  function contact(world,player,model,enabled){
    const u=world.ground?.contact;
    if(!u)return;
    u[0].w=0;
    if(!enabled || !player.visible)return;
    const {x,y,z}=player.position, h=world.surface.heightAt(x,z);
    const lift=Math.max(0,y-h)/scaleFactor;
    if(lift>=1.1)return;
    if(tracked!==model){
      tracked=model;feet=[];
      const candidates=[];
      model?.traverse(o=>{
        if(!o.isBone)return;
        const p=new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
        if(Math.abs(p.y-y)<.24*scaleFactor && Math.hypot(p.x-x,p.z-z)<.52*scaleFactor)
          candidates.push({joint:o,p});
      });
      candidates.sort((a,b)=>a.p.y-b.p.y);
      const first=candidates[0],second=candidates.find(c=>c.p.distanceTo(first.p)>.19*scaleFactor);
      if(second)feet=[first.joint,second.joint];
    }
    u[0].set(x,z,1/(scaleFactor*(1+.42*lift)),1-THREE.MathUtils.smoothstep(lift,.025,1.1));
    for(let i=0;i<2;i++){
      const foot=u[i+1];
      foot.w=0;
      if(!feet[i])continue;
      point.setFromMatrixPosition(feet[i].matrixWorld);
      const clearance=(point.y-h)/scaleFactor;
      foot.set(point.x,point.z,0,1-THREE.MathUtils.smoothstep(clearance,.085,.29));
    }
  }
  let releaseMorph=null;
  function install(root, height=1.7,atlas=null){
    const scale={value:Math.max(.01,height/1.7)};
    root.traverse(obj=>{
      if(!obj.isMesh)return;
      for(const mat of [obj.material].flat()){
        if(!mat?.isMeshStandardMaterial || installed.has(mat))continue;
        installed.add(mat);
        const previous=mat.onBeforeCompile, key=mat.customProgramCacheKey();
        // Very dense UV atlases can have islands only a few texels apart.
        // Reduce mip bleed on nearby opaque avatars. Preserve filtering for
        // distance, alpha-cutouts, video maps and low-resolution artwork.
        const atlas=mat.map?.image?.width>=2048 && mat.map.image.height>=2048 &&
          mat.map.generateMipmaps && !mat.transparent && !mat.alphaTest &&
          !mat.map.isVideoTexture && obj.geometry.attributes.position.count>80000;
        mat.customProgramCacheKey=()=>key+'-street-fill-v12-'+atlas;
        mat.onBeforeCompile=function(s,r){
          previous.call(this,s,r);
          if(atlas){
            // A projected triangle may cover MSAA samples without covering
            // the pixel centre. Extrapolating UVs there reads another island.
            // Keep existing mip selection and sample the covered area instead.
            const uv='varying vec2 vMapUv;';
            const vp=THREE.ShaderChunk.uv_pars_vertex, fp=THREE.ShaderChunk.uv_pars_fragment;
            if(vp?.includes(uv) && fp?.includes(uv) &&
               s.vertexShader.includes('#include <uv_pars_vertex>') &&
               s.fragmentShader.includes('#include <uv_pars_fragment>')){
              s.vertexShader=s.vertexShader.replace('#include <uv_pars_vertex>',vp.replace(uv,'centroid '+uv));
              s.fragmentShader=s.fragmentShader.replace('#include <uv_pars_fragment>',fp.replace(uv,'centroid '+uv));
            }
            const chunk=THREE.ShaderChunk.map_fragment.replace(
              'texture2D( map, vMapUv )',
              'texture2D(map,vMapUv, -2.70*(1.-smoothstep(5.,14.,length(vViewPosition)/fillScale))*step(.5,abs(fillOn)))');
            s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',chunk);
          }
          Object.assign(s.uniforms,{fillOn:active,fillLight:light,fillLamps:lamps,fillSize:span, fillPose:{value:playerMatrix}, fillScale:scale});
          // Apply the key in the avatar's own physical lighting pass. No scene
          // light is added, so this cannot brighten the pavement or nearby walls.
          s.fragmentShader=`uniform float fillOn, fillSize, fillScale;
            uniform sampler2D fillLight, fillLamps;
            uniform mat4 fillPose;
          `+s.fragmentShader.replace('#include <lights_fragment_begin>',`
            #include <lights_fragment_begin>
            #if defined(RE_Direct)
              if(fillOn>.5){
                vec3 source=(fillPose*vec4(vec3(-.12,2.30,.20)*fillScale,1.)).xyz;
                vec3 offset=((viewMatrix*vec4(source,1.)).xyz-geometryPosition)/fillScale;
                float distanceToKey=max(.001,length(offset));
                // Limit the added radiance where the base PBR pass is already
                // bright. Use a common RGB scale so highlights keep their hue.
                vec3 baseDirect=reflectedLight.directDiffuse+reflectedLight.directSpecular;
                float peak=max(baseDirect.r,max(baseDirect.g,baseDirect.b));
                float strength=mix(3.6,1.05,smoothstep(.28,1.25,peak));
                IncidentLight keyLight;
                keyLight.direction=offset/distanceToKey;
                keyLight.color=vec3(1.,.82,.65)*strength/pow(max(.55,distanceToKey),1.5);
                keyLight.visible=true;
                RE_Direct(keyLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
              }
            #endif
          `).replace('#include <opaque_fragment>',`
            if(fillOn>.5){
              vec3 p=cameraPosition-inverseTransformDirection(normalize(vViewPosition),viewMatrix)*length(vViewPosition);
              vec3 lux=texture2D(fillLight,p.xz/fillSize+.5).rgb;
              vec3 n=inverseTransformDirection(normal,viewMatrix);
              float wrap=.68+.32*n.y;
              float diffuseWeight=.34+.66*metalnessFactor*smoothstep(.12,.8,roughnessFactor);
              // Reflected light scales linearly with the GLB albedo. A square-root
              // lift gives dark cloth an artificially bright, desaturated sheen.
              vec3 ambient=vec3(.82,.88,1.)+lux*.64;
              outgoingLight+=diffuseColor.rgb*ambient*wrap*diffuseWeight;
            }
            if(fillOn<-.5){
              vec4 sky=texture2D(fillLight,fillPose[3].xz/fillSize+.5);
              vec3 N=inverseTransformDirection(normal,viewMatrix);
              float facing=.58+.42*N.y;
              float shade=1.-smoothstep(.02,.33,dot(reflectedLight.directDiffuse,vec3(.21,.72,.07)));
              // A cool upper hemisphere and a low, warmer bounce at sundown.
              // Fill only diffuse surfaces when direct sunlight is occluded.
              vec3 ambient=vec3(.08,.14,.24)*sky.x*facing+vec3(.29,.205,.13)*sky.y*(1.-.42*N.y);
              // Broad skylight plus the sunlit fraction of nearby facades.
              ambient+=vec3(.09,.123,.162)*(.32+.68*sky.r)*(.68+.32*N.y);
              #if NUM_DIR_LIGHTS > 0
                ambient+=vec3(.10,.089,.077)*sky.a*min(directionalLights[0].color,vec3(4.))*(1.-.45*N.y);
              #endif
              // Second diffuse return from sunlit walls in enclosed streets.
              // Reuse sky visibility and sun exposure, with no extra map read.
              float returnLight=(1.-sky.r)*sky.a*(1.-abs(N.y)*.65);
              ambient+=vec3(.085,.068,.047)*returnLight;
              // Bound the diffuse bounce in bright streets and leave specular,
              // emissive and metallic components to the original material.
              if(fillOn< -1.5) ambient+=vec3(.21,.245,.31)*(.74+.26*N.y);
              float gain=min(1.,(fillOn< -1.5?.63:.44)/max(.001,max(ambient.r,max(ambient.g,ambient.b))));
              outgoingLight+=ambient*(gain*shade*(1.-metalnessFactor))*diffuseColor.rgb;
            }
            // Street lamps and the sky remain visible in rough materials even
            // as their diffuse colour approaches black. Keep this glancing
            // reflection dependent on roughness and the local light field.
            if(fillOn>.5 || fillOn< -1.5){
              float l=dot(outgoingLight,vec3(.2126,.7152,.0722));
              float shade=1.-smoothstep(.015,.1,l);
              vec3 V=normalize(vViewPosition);
              vec3 N=inverseTransformDirection(normal,viewMatrix);
              vec3 R=inverseTransformDirection(reflect(-V,normal),viewMatrix);
              float grazingAngle=1.-clamp(dot(normal,V),.0,1.);
              float edge=grazingAngle*grazingAngle*grazingAngle;
              // Very rough fibres scatter a glancing highlight over a wider
              // angle. Avoid needle-bright rims where tiny facets meet.
              float scatter=smoothstep(.42,.93,roughnessFactor);
              edge=mix(edge,.45*edge+.055,scatter);
              // The existing street irradiance map also describes nearby shop
              // fronts. Sample a broad footprint in the reflected direction,
              // not just the (often unlit) ground directly below the feet.
              vec2 site=fillPose[3].xz/fillSize+.5;
              vec3 lux=texture2D(fillLamps,site).rgb;
              vec2 toward=mix(R.xz,N.xz,.38);
              vec2 probe=site+3.6*toward/fillSize;
              float lod=max(0.,log2(2.6*float(textureSize(fillLamps,0).x)/fillSize));
              vec3 spill=textureLod(fillLamps,clamp(probe,0.,1.),lod).rgb;
              spill*=1.-smoothstep(.495,.5,max(abs(probe.x-.5),abs(probe.y-.5)));
              vec3 daylight=vec3(.32,.406,.564)*(.54+.36*R.y+.1*N.y);
              vec3 warm=vec3(.69,.48,.31)*(.31+.35*abs(R.x)+.24*N.y);
              vec3 incident=daylight*(fillOn>.5?.62:1.)+(.6+lux)*warm;
              vec3 F=mix(vec3(.04),diffuseColor.rgb,metalnessFactor);
              F+=edge*.092*(vec3(1.)-F);
              float rough=smoothstep(.11,.52,roughnessFactor);
              outgoingLight+=shade*rough*F*incident*(.5+.5*max(N.y,0.));
              // Broad coloured reflections in the shade. Respect the material
              // tint and leave polished, sunlit and emissive surfaces alone.
              float upper=smoothstep(-.35,.85,R.y);
              // A low diffuse return from the pavement and a directional
              // glint from the shop on the side the surface faces. Reuse
              // the filtered probe, so skin and fabric need no extra fetch.
              float cloth=rough*(1.-metalnessFactor);
              // A short probe towards the lit side catches shopfronts that
              // fall between the feet and the broader 3.6 m reflected probe.
              vec2 nearUV=site+1.35*N.xz/fillSize;
              vec3 windowLight=textureLod(fillLamps,clamp(nearUV,0.,1.),max(0.,lod-1.)).rgb;
              windowLight*=1.-smoothstep(.495,.5,max(abs(nearUV.x-.5),abs(nearUV.y-.5)));
              vec3 localReturn=spill*(.56+.44*edge)+lux*(.30-.21*N.y)
                +min(windowLight,vec3(.65))*(1.-N.y*N.y)*.85;
              outgoingLight+=shade*cloth*localReturn*(.038+.32*diffuseColor.rgb);
              vec3 bounce=spill*(1.65+.9*edge)+daylight*(.26+.74*upper);
              vec3 grazing=mix(F,vec3(1.),.16*edge);
              outgoingLight+=shade*rough*bounce*(grazing+.28*diffuseColor.rgb*(1.-metalnessFactor));
            }
            #include <opaque_fragment>`);
        };
        mat.needsUpdate=true;
      }
    });
    installAvatarDepth(root,THREE);
    const release=installSparseMorph(root,THREE,atlas);
    releaseMorph?.();
    releaseMorph=release;
    tracked=null;feet=[];
    scaleFactor=scale.value;
  }
  return {install,contact, update(world){
    active.value=world.look==='night' && world.lightField ? 1 : world.skyAccess?.enabled ? (world.lightField ? -2 : -1) : 0;
    lamps.value=world.lightField||null;
    light.value=active.value<0?world.skyAccess.map:world.lightField||null;span.value=world.scene.size;
  }};
}
