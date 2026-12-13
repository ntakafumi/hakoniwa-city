import * as THREE from 'three';
import { scans } from './scans.js';

// Shared between towns. Decode only when the finish first needs this surface.
const library = new Map(), finishes = new WeakMap();
function maps(name) {
  if (!library.has(name)) {
    let pending = 2;
    const ready = { value: 0 };
    function load(suffix) {
      const tex = new THREE.TextureLoader().load(scans[name + suffix], () => {
        if (--pending === 0) ready.value = 1;
      }, undefined, () => { ready.value = 0; });
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 4;
      return { value: tex };
    }
    library.set(name, { scanReady: ready, scanColor: load('_diff'), scanNormal: load('_nor_gl') });
  }
  return library.get(name);
}

const fields=new WeakMap(),streetFields=new WeakMap();
// Low facade spill is evaluated relative to local grade. Bind the same
// lamp atlas as the pavement, and one byte per existing terrain vertex.
export function attachStreetBounce(city,map,surface){
  const {n,heights,step}=surface.terrain;
  let min=Infinity,max=-Infinity;
  for(const h of heights){min=Math.min(min,h);max=Math.max(max,h);}
  const span=Math.max(1,max-min);
  const data=Uint8Array.from(heights,h=>Math.round((h-min)*255/span));
  const grade=new THREE.DataTexture(data,n,n,THREE.RedFormat);
  grade.minFilter=grade.magFilter=THREE.LinearFilter;grade.needsUpdate=true;
  map.addEventListener('dispose',()=>grade.dispose());
  const uniforms={doorLight:{value:map},doorGrade:{value:grade},
    doorParams:{value:new THREE.Vector4(1/surface.size,min,span,1/(step*n))}};
  city.traverse(o=>{if(finishes.has(o.material))streetFields.set(o.material,uniforms);});
}
export function attachSkyAccess(city,field){
  city.traverse(o=>{
    if(finishes.has(o.material))fields.set(o.material,field);
  });
}
export function surfaceFinish(city, enabled) {
  city.traverse(obj => {
    const m = obj.material;
    if (Array.isArray(m)) m.forEach(x => finishes.get(x)?.(enabled));
    else finishes.get(m)?.(enabled);
  });
}

export function scannedSurface(material, wall, roadMask, cladding = 0) {
  const base = material.onBeforeCompile, key = material.customProgramCacheKey;
  let active = false;
  finishes.set(material, enabled => {
    if (active === enabled) return;
    // Clear the previous program's uniform list. Returning to a cached shader
    // after a finish switch otherwise loses its additional texture bindings.
    if (material.version > 0) material.dispose();
    active = enabled;
    material.needsUpdate = true;
  });
  material.customProgramCacheKey = () => key() + (active ? '-scan' : '');
  material.onBeforeCompile = (shader, renderer) => {
    base(shader, renderer);
    if (!active) return;
    Object.assign(shader.uniforms, maps(wall ? 'rough_plaster_03' : 'asphalt_02'));
    shader.uniforms.cladding = { value: cladding };
    if (!wall) {
      Object.assign(shader.uniforms, roadMask());
      shader.fragmentShader = '#define STREET_MATERIAL\nuniform sampler2D roadClass; uniform float townSpan; uniform vec4 courtBasis;\n' + shader.fragmentShader;
    } else {
      // A blind sits behind the pane. Its height and colour stay fixed as the viewpoint moves.
      shader.fragmentShader = shader.fragmentShader.replace('room * 0.58', 'room * (.29 + .32*h2)').replace('float fres =', `
        vec2 pane = fract(tuv);
        float seed = wallHash(floor(tuv) + floor(vWallP.y * .01));
        // Interior occlusion at the jamb, with a deeper shade below the lintel.
        float rim=min(min(pane.x,1.-pane.x),min(pane.y,1.-pane.y));
        float aperture=smoothstep(.0,.105,rim)*smoothstep(.0,.18,1.-pane.y);
        diffuseColor.rgb*=1.-glassK*.32*(1.-aperture);
        float line = .37 + .59 * fract(seed * 42.1);
        float blind = smoothstep(line-.012, line+.012, pane.y) * step(.61,seed) * glassK;
        float slat = .90 + .10 * cos(pane.y*285.) * (1.-smoothstep(.001,.018,fwidth(pane.y)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.44,.43,.38) * slat, blind*.84);
        skyG *= mix(vec3(.15,.20,.23),vec3(.82,.91,.97),smoothstep(-.25,.35,dot(Rg,upV)));
        float fres =`);
    }
    const spill=wall&&streetFields.get(material);
    if(spill){
      Object.assign(shader.uniforms,spill);
      shader.fragmentShader='uniform sampler2D doorLight, doorGrade; uniform vec4 doorParams;\n'+shader.fragmentShader;
    }
    const field=fields.get(material);
    if(field){
      shader.uniforms.surveyStrength=field.strength;
      shader.uniforms.skyAccessMap={value:field.map};
      shader.uniforms.skyAccessParams={value:field.params};
      shader.fragmentShader='uniform float surveyStrength; uniform sampler2D skyAccessMap; uniform vec3 skyAccessParams;\n'+shader.fragmentShader;
    }
    // Approximate a diffuse bounce from warm paving and cool open sky.
    // Reuse the scene irradiance so the fill follows time and light levels.
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>', `
      #include <lights_fragment_end>
      {
        ${spill ? `
          vec2 streetPoint=vWallP.xz+inverseTransformDirection(normal,viewMatrix).xz*.47;
          float grade=doorParams.y+texture2D(doorGrade,streetPoint*doorParams.w+.5).r*doorParams.z;
          float ht=max(0.,vWallP.y-grade);
          float localFade=(1.-smoothstep(1.3,3.8,ht))*(1.-smoothstep(18.,65.,length(vViewPosition)));
          if(localFade>.002){
            vec3 glow=texture2D(doorLight,streetPoint*doorParams.x+.5).rgb;
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*glow*localFade*.72;
          }
        ` : ''}
        vec3 indirect=reflectedLight.indirectDiffuse;
        float sunlit=dot(reflectedLight.directDiffuse,vec3(.21,.72,.07));
        float sky=dot(indirect,vec3(.21,.72,.07));
        float shaded=1.-smoothstep(.10,.85,sunlit/(sky+.002));
        float bounce=shaded*(1.-smoothstep(20.,64.,length(vViewPosition)));
        ${field ? `
          vec2 atStreet=${wall ? 'vWallP.xz+inverseTransformDirection(normal,viewMatrix).xz*1.8' : 'vGroundXZ'};
          vec4 survey=texture2D(skyAccessMap,atStreet*skyAccessParams.x+.5);
          vec3 exposure=survey.rgb;
          float aboveStreet=${wall ? 'max(0.,vWallP.y-skyAccessParams.y-exposure.b*skyAccessParams.z)' : '0.'};
          float nearStreet=(1.-smoothstep(1.,17.,aboveStreet))*(1.-smoothstep(35.,105.,length(vViewPosition)));
          float soft=nearStreet*shaded;
          // Cool skylight in open shade, warmer paving and masonry in lanes.
          vec3 fill=mix(vec3(-.09,-.105,-.12),vec3(.08,.155,.235),exposure.r);
          fill+=vec3(.11,.09,.065)*exposure.g;
          #if NUM_DIR_LIGHTS > 0
            vec3 sunlight=directionalLights[0].color;
            float visible=survey.a*surveyStrength*nearStreet;
            // First diffuse bounce. Keep the lit pavement less saturated
            // than shaded masonry and let covered streets lose skylight.
            vec3 masonry=vec3(.51,.405,.30);
            vec3 returnLight=sunlight*masonry*(visible*.169);
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*returnLight*(.5+.5*shaded);
            fill-=vec3(.18,.155,.118)*(1.-exposure.r);
          #endif
          reflectedLight.indirectDiffuse+=indirect*soft*fill;
        ` : ''}
        ${wall ? `
          #ifdef USE_ROUGHNESSMAP
            bounce*=smoothstep(.28,.64,texture2D(roughnessMap,vRoughnessMapUv).g);
          #endif
          reflectedLight.indirectDiffuse+=indirect*vec3(.46,.385,.29)*bounce;
        ` : `
          reflectedLight.indirectDiffuse+=indirect*vec3(.38,.34,.29)*bounce*(1.-groundPuddle);
        `}
      }`);
    // Project in metres across mesh seams. Keep window panes smooth and damp down ripples under pooled water.
    shader.fragmentShader = `uniform sampler2D scanColor, scanNormal;
      uniform float scanReady, cladding;
      ` + shader.fragmentShader.replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      {
        vec3 wn = inverseTransformDirection(nonPerturbedNormal, viewMatrix);
        float weight = scanReady * (1.0 - smoothstep(22.0, 85.0, length(vViewPosition)));
        ${wall ? `
        vec3 axis = normalize(cross(vec3(0,1,0), wn) + vec3(.00001,0,0));
        vec2 suv = vec2(dot(vWallP, axis), vWallP.y) / 3.4;
        float scale=1.-smoothstep(.012,.035,fwidth(suv.x));
        #ifdef USE_ROUGHNESSMAP
          weight *= smoothstep(.24,.60,texture2D(roughnessMap, vRoughnessMapUv).g);
        #endif
        ` : `
        vec3 axis = vec3(1,0,0);
        vec2 suv = vGroundXZ * vec2(1,-1) / 5.2;
        vec4 roadMaskSample=texture2D(roadClass,vGroundXZ/townSpan+.5);
        vec3 roadData=roadMaskSample.rgb;
        diffuseColor.rgb*=1.-(1.-roadMaskSample.a)*.73*weight;
        float road=roadData.r, sidewalk=roadData.b;
        float clearPaint=1.-smoothstep(.31,.64,diffuseColor.g);
        float track=roadData.g*road*clearPaint*weight;
        // Suppress the chalky noon cast on bare asphalt. Retain the
        // original response of paint, snow, crossings and stone paving.
        float bitumen=road*clearPaint*(1.-uPuddles)*(1.-uNightDim);
        diffuseColor.rgb*=1.-bitumen*vec3(.235,.207,.18);
        // Use the existing block layout. Fine aggregate on the sidewalk,
        // compacted, slightly smoother strips of asphalt on the road.
        vec2 fineUV=vGroundXZ*vec2(.63,-.63);
        float patches=texture2D(scanColor,vGroundXZ*.036).r;
        diffuseColor.rgb*=1.-track*(.055+.21*patches);
        roughnessFactor=mix(roughnessFactor,.57,.54*track*(1.-uPuddles));
        weight *= mix(.12,.96,road)+.32*sidewalk;
        weight *= smoothstep(.80,.98,wn.y) * (1.0 - .94 * groundPuddle);
        // Keep saturated planting and bright markings close to their mapped colour.
        weight *= 1.0 - .85 * smoothstep(.03,.12,diffuseColor.g - diffuseColor.r);
        weight *= 1.0 - .7 * smoothstep(.36,.72,diffuseColor.g);
        `}
        vec2 bevel=vec2(0.);
        if (weight > .001) {
          vec3 pigment = texture2D(scanColor, suv).rgb;
          ${wall ? '' : 'pigment=mix(pigment,texture2D(scanColor,fineUV).rgb,sidewalk);'}
          ${wall ? '' : 'diffuseColor.rgb*=1.+road*clearPaint*weight*clamp((patches-.346)*.68,-.14,.17);'}
          float grain = dot(pigment,vec3(.3,.55,.15)) - ${wall ? '.503' : '.346'};
          ${wall ? `
          // Weathering varies with wall plane and original finish. Narrow drips
          // below sills fade into the next course. Keep glass and skylights clear.
          float wallWeight=weight;
          if(cladding>.5){
            // Recessed joints at metric spacing fade to the average wall
            // colour as the projected tile pitch approaches a few pixels.
            float tiles=step(1.5,cladding);
            vec2 pitch=mix(vec2(1.44,.86),vec2(.235,.104),tiles);
            vec2 cell=suv*3.4/pitch;
            vec2 px=max(fwidth(cell),vec2(.0001));
            vec2 edge=(.5-abs(fract(cell)-.5));
            vec2 gap=mix(.007,.004,tiles)/pitch;
            vec2 joint=1.-smoothstep(gap-.45*px,gap+.65*px,edge);
            float visible=1.-smoothstep(.075,.25,max(px.x,px.y));
            float seam=max(joint.x,joint.y);
            // Opposing lips of the same recessed joint catch different light.
            vec2 lip=(1.-smoothstep(gap,gap*2.6+px,edge))*(1.-joint*.86);
            bevel=(fract(cell)-.5)*lip*.52*visible*weight;
            float tone=wallHash(floor(cell)+floor(vTint.rg*61.))-.5;
            // Adjacent replacement tiles share a batch colour. Keep repairs
            // aligned to the grout, tapering with the same filter as seams.
            vec2 repairCell=floor((floor(cell)+floor(vTint.rg*43.))/vec2(5.,3.));
            float replacement=wallHash(repairCell+floor(dot(vWallP,wn)*.5+.08));
            float repair=tiles*step(.946,replacement)*visible*weight;
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.415,.37),repair*.14);
            float finishWeight=visible*weight;
            diffuseColor.rgb*=1.+finishWeight*(tone*mix(.092,.21,tiles)-seam*.34);
            roughnessFactor=mix(roughnessFactor,.62+.19*tone+.22*seam,finishWeight*.72);
            weight*=mix(.58,.29,tiles);
          }
          float age=.18+.82*wallNoise(vec2(dot(vWallP,wn)*.35,dot(vTint,vec3(7.,13.,5.))));
          float streak=wallNoise(suv*vec2(23.,1.2))*wallNoise(suv*vec2(8.,.57));
          float drip=wallNoise(suv*vec2(68.,2.3)+3.7);
          float course=fract(vMapUv.y*2.);
          float under=smoothstep(.64,.75,course)*(1.-smoothstep(.76,.98,course));
          float rain=smoothstep(.25,.69,streak)*(.32+.68*drip)+.56*under*scale*smoothstep(.52,.77,drip);
          // Exposed finish bleaches unevenly. Water collects at reveals and
          // follows a few narrow paths, with mineral deposits at their edges.
          float facadePatch=.48*age+.52*streak+.2;
          float chalk=smoothstep(.48,.82,facadePatch+.12*grain)*age*wallWeight;
          float trail=smoothstep(.55,.83,drip+.15*streak)*under*scale;
          float wear=age*wallWeight*(rain+.36*trail)*mix(.39,.96,smoothstep(.26,.84,streak));
          ${field ? `
          // Sample pavement outside the facade, using the terrain elevation
          // rather than a single city-wide waterline.
          float groundLevel=skyAccessParams.y+skyAccessParams.z*
            texture2D(skyAccessMap,(vWallP.xz+wn.xz*.48)*skyAccessParams.x+.5).b;
          float clearance=max(0.,vWallP.y-groundLevel);
          float splash=(1.-smoothstep(.025,.17+.38*streak+.16*grain,clearance))*wallWeight;
          float seamAO=(1.-smoothstep(0.,.135,clearance))*wallWeight;
          diffuseColor.rgb*=1.-splash*vec3(.19,.225,.26)*(.6+.65*drip)-.32*seamAO;
          // A rough mineral base and a narrow dirt line at the joint.
          // Reuse the existing grade and material samples for sunlit walls.
          float baseCourse=.18+.12*age;
          float edgeWidth=clamp(fwidth(clearance),.004,.05);
          float toe=(1.-smoothstep(baseCourse-edgeWidth,baseCourse+edgeWidth,clearance))*wallWeight;
          float mortar=1.-smoothstep(.003,.008+edgeWidth,abs(clearance-baseCourse));
          float scaleBase=mix(.75,1.,step(.5,cladding));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.25,.6,.15)))*vec3(.84,.83,.8),toe*.66*scaleBase);
          diffuseColor.rgb*=1.-(.24*mortar*wallWeight+.14*toe*drip)*scaleBase;
          roughnessFactor=mix(roughnessFactor,.95,max(splash*.7,toe*.65));
          ` : ''}
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.642,.544),.16*chalk);
          diffuseColor.rgb*=1.-vec3(.14,.22,.29)*trail*age*wallWeight;
          diffuseColor.rgb*=1.-vec3(.34,.38,.42)*wear;
          roughnessFactor=mix(roughnessFactor,.91,clamp(wear,0.,1.));
          ` : ''}
          diffuseColor.rgb *= 1.0 + weight * clamp(grain * ${wall ? '1.45' : '2.85'}, -.55, .86);
          vec2 slope = texture2D(scanNormal, suv).rg * 2.0 - 1.0;
          ${wall ? '' : `
          slope=mix(slope,texture2D(scanNormal,fineUV).rg*2.-1.,sidewalk);
          // Match groundPattern's 1.6 m running bond and its 1/96 tile grout.
          vec2 pitch=vec2(.4,.2);
          vec2 pixel=max(fwidth(vGroundXZ),vec2(.0001));
          float nearStone=sidewalk*clearPaint*(1.-groundPuddle)*
            (1.-smoothstep(.012,.045,max(pixel.x,pixel.y)));
          if(nearStone>.001){
            vec2 cell=(vGroundXZ-.0083333)/pitch;
            float plaza=step(.85,roadData.g)*step(.85,sidewalk);
            mat2 local=mat2(courtBasis.z,-courtBasis.w,courtBasis.w,courtBasis.z);
            if(plaza>.5){
              pitch=vec2(.64,.32);
              cell=(local*(vGroundXZ-courtBasis.xy)-.005)/pitch;
              roughnessFactor=mix(roughnessFactor,.72+.12*grain,nearStone);
            }
            cell.x-=.5*mod(floor(cell.y),2.);
            vec2 offset=fract(cell)-.5;
            vec2 edge=(.5-abs(offset))*pitch;
            vec2 lip=1.-smoothstep(vec2(.008),vec2(.019)+pixel,edge);
            vec2 groove=1.-smoothstep(vec2(.003),vec2(.008)+pixel,edge);
            bevel=offset*vec2(1.,-1.)*(lip-.85*groove)*.57*nearStone;
            if(plaza>.5)bevel=local*bevel;
            float recess=max(groove.x,groove.y)*nearStone;
            diffuseColor.rgb*=1.-.16*recess;
            roughnessFactor=mix(roughnessFactor,.94,recess);
          }
          // Raised aggregate wears smoother in wheel paths. Filter the
          // mineral highlights as their footprint falls below two pixels.
          float detail=road*clearPaint*(1.-groundPuddle)*
            (1.-smoothstep(.003,.019,max(pixel.x,pixel.y)));
          vec2 chipUV=mat2(.8,.6,-.6,.8)*fineUV*1.41;
          vec2 chip=texture2D(scanNormal,chipUV).rg*2.-1.;
          float stone=texture2D(uDetail,chipUV*.59).r-.5;
          float reliefWeight=detail*(1.-.56*roadData.g);
          slope+=mat2(.8,-.6,.6,.8)*chip*reliefWeight*.62;
          diffuseColor.rgb*=1.+reliefWeight*(.45*stone-.065*dot(chip,chip));
          roughnessFactor-=detail*(.085+.22*stone+.07*roadData.g);
          // A second scale breaks up the repetition of the base asphalt.
          slope+=.29*road*clearPaint*(texture2D(scanNormal,fineUV.yx*.67).gr*2.-1.)*vec2(-1.,-1.);
          `}
          vec3 delta = axis * slope.x + cross(wn,axis) * slope.y;
          vec3 relief=axis*bevel.x+cross(wn,axis)*bevel.y;
          normal = normalize(normal + mat3(viewMatrix) * (relief+delta * weight * ${wall ? '.42' : '.64'}));
          roughnessFactor = clamp(roughnessFactor + weight * grain * .32, .03, 1.0);
        }
      }`);
  };
}
