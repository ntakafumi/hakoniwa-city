import {cityScreen} from './landmarks/city-screen.js';
import {redundantTowers} from './style/tower-shells.js';
import {stockItem} from './style/shelf-stock.js';
import './landmarks/heritage.js';
import './landmarks/honkan.js';
import './landmarks/hyokeikan.js';
import './landmarks/kagura.js';
import './landmarks/kanazawa.js';
import {drawShelter} from './landmarks/shelter.js';
import { bayOffsets } from './style/occupied-rooms.js';
import { batchSigns } from './style/sign-atlas.js';
import {facesStreet,serviceTrim} from './street-front.js';
import {chilledCase} from './chilled-case.js';
import {paneLight} from './style/pane-light.js';
import {streetFinish} from './style/street-finish.js';
import { planApproaches, dressApproaches } from './approach.js';
import {buildingInfo,visitorEntrance} from './tower-court.js';
import {splashHeight} from './style/weathering.js';
import { elevation, elevationType, sunFins, flowerRail, facadeFrame, fireStair } from './facade-detail.js';
import { shopPrints, printSheet } from './shop-print.js';
import {shopFloors} from './shop-floor.js';
import { stationSheet, fanDeck, stairDetail } from './roof-detail.js';
import { retailLight, litFurnishings, entrance, entryDepth, displayWall, kitchen, umbrellaRack } from './storefront.js';
import { localHousing, japaneseDetails } from './local-details.js';
import { signPanel, shopName, sampleCase } from './shop-signs.js';
import { drawRoofPlanes } from './roof-planes.js';
// Builds the buildings. The map supplies only an outline and (sometimes) a height,
// so roofs, windows, entrances, signs, balconies and the rest are filled in plausibly by rules for each building kind.
import {weatherCourt,weatherRotunda} from './style/court-stone.js';
import {courtVista} from './style/court-vista.js';
import { architecturalBatches, courtyard } from './architectural.js';
import { scannedSurface } from './style/surfaces.js';
import * as THREE from 'three';
import {dressedStone} from './style/dressed-stone.js';
import { buildLandmarks, registerLandmarks } from './landmarks.js';
import { drawLatticeTower, towerNest } from './landmark-builders.js';
import './landmarks/castle.js';
import './landmarks/station.js';
import './landmarks/palace.js';
import './landmarks/skyscraper.js';
import './landmarks/pavilion.js';
import './landmarks/island.js';
import './landmarks/kiyomizu.js';
import './landmarks/kiyomizu-front.js';
import './landmarks/inari.js';
import './landmarks/todaiji.js';
import './landmarks/horyuji.js';
import './landmarks/asakusa.js';
import {harbourFinish} from './style/harbour.js';
import {templeLight} from './style/temple-light.js';
import {hallSection,timberSide,timberRoof} from './landmarks/ordinary-hall.js';
import {buildMappedTorii} from './landmarks/torii.js';
import './landmarks/skyring.js';
import './landmarks/parliament.js';
import './landmarks/bridge.js';
import { JAPAN } from './landmarks/japan.js';
registerLandmarks(JAPAN);
import { ringArea, centroid, orientedBox, pointInRing, pointInPolygon, distToSegment, rng, hash2 } from './geo.js';
import { marketTray, addProduce } from './market-tray.js';
import { Batch, FineBatch, CellQuads, addRoomDepth, cityBlocks } from './mesh.js';
import { mappedTrade, TRADES, OLD_TRADES, OFFICE_TRADES, FACES } from './trades.js';
import { facadeTexture, roofTexture, signTexture, awningTexture, norenTexture, acUnitTexture, standBoardTexture, windowAtlasTexture, shopAtlasTexture, shade, HOUSE_WINDOWS, rockTexture, castleStoneTexture, brickTexture, ashlarTexture, patinaTexture, plasterTexture, grimeTexture, goldLeafTexture, timberTexture, lanternTexture, paintTexture, dragonTexture, tabletTexture, ruinTexture, mirrorGlassTexture, castConcreteTexture } from './textures.js';
import { C } from './surface.js';

const pick = (list, random) => list[Math.floor(random() * list.length)];

// Makes a material from a material key. Key shapes: "f|facade style|colour|part" "r|roof style|colour" "c|colour" "s|text|background|text colour|v" "a|colour"
// Makes it look as if there is a room behind each window. For glass pixels only, the view ray is carried on into a "box" behind the wall, and the pixel takes the colour of the face it hits (back wall, floor, ceiling, side walls).
// Depth without extra geometry (move the camera and the room shifts by parallax).
function addRooms(material, facade, finish, dusk) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vWallP;\nattribute vec3 tint;\nvarying vec3 vTint;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vWallP = (modelMatrix * vec4(transformed, 1.0)).xyz;\n  vTint = tint;');
    shader.uniforms.windowDusk=dusk;
    // The room mask and the surface pass both need Three's green channel.
    // Move its standard sample ahead of map_fragment, once per facade pixel.
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','');
    shader.fragmentShader = `uniform float windowDusk; varying vec3 vWallP;
      varying vec3 vTint;
      float wallHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float wallNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wallHash(i), wallHash(i + vec2(1.0, 0.0)), f.x), mix(wallHash(i + vec2(0.0, 1.0)), wallHash(i + vec2(1.0, 1.0)), f.x), f.y); }
      ` + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <roughnessmap_fragment>
      #ifdef USE_MAP
      {                                                                                         // the wall picture is shared by walls of every colour: what does not change is in rgb, and how much wall colour shows is in alpha
        vec4 ft = texture2D(map, vMapUv);
        vec3 fs = clamp(ft.rgb + ft.a * vTint, 0.0, 1.0);
        diffuseColor.rgb *= mix(fs / 12.92, pow((fs + 0.055) / 1.055, vec3(2.4)), step(0.04045, fs));
      }
      #endif
      {                                                                                         // a hand-painted unevenness: broad, soft patches of lighter and darker, slightly warmer and cooler, as on a painted background
        vec2 wp = vec2(vWallP.x + vWallP.z * 0.83, vWallP.y * 1.3);
        float broad = wallNoise(wp * 0.33) * 0.65 + wallNoise(wp * 0.9 + 7.3) * 0.35;
        diffuseColor.rgb *= (0.93 + 0.14 * broad) * mix(vec3(1.02, 1.0, 0.965), vec3(0.975, 0.995, 1.03), wallNoise(wp * 0.21 + 3.1));
      }
      #ifdef USE_ROUGHNESSMAP
      {
        float glassK = 1.0 - smoothstep(0.25, 0.55, texelRoughness.g);
        float glass0 = glassK;
        vec3 roomGlow=vec3(0.);
        vec2 tuv = vMapUv * 2.0;
        glassK *= 1.0 - smoothstep(0.06, 0.2, max(fwidth(tuv.x), fwidth(tuv.y)));          // no rooms far away (several windows fall into one pixel and it flickers)
        if (glassK > 0.01) {
          vec3 dp1 = dFdx(vViewPosition), dp2 = dFdy(vViewPosition);
          vec2 du1 = dFdx(tuv), du2 = dFdy(tuv);
          vec3 T = dp1 * du2.y - dp2 * du1.y, B = dp2 * du1.x - dp1 * du2.x;
          if (du1.x * du2.y - du2.x * du1.y < 0.0) { T = -T; B = -B; }
          T = normalize(T); B = normalize(B);
          vec3 V = normalize(vViewPosition);
          vec3 Nf = normalize(cross(dp1, dp2)); if (dot(Nf, V) < 0.0) Nf = -Nf;
          vec3 d = vec3(dot(-V, T) / 3.2, dot(-V, B) / 2.9, max(dot(V, Nf), 0.06) / 1.25);
          d.x = abs(d.x) < 1e-4 ? 1e-4 : d.x; d.y = abs(d.y) < 1e-4 ? 1e-4 : d.y;
          vec2 cell = fract(tuv), id = floor(tuv);
          float tx = d.x > 0.0 ? (1.0 - cell.x) / d.x : -cell.x / d.x, ty = d.y > 0.0 ? (1.0 - cell.y) / d.y : -cell.y / d.y, tz = 1.0 / d.z;
          float t = min(tx, min(ty, tz));
          vec3 hit = vec3(cell, 0.0) + d * t;
          float h1 = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h1 * 7.31);
          vec3 room = mix(vec3(0.66, 0.58, 0.47), vec3(0.50, 0.57, 0.62), h1);
          float face = t == tz ? 1.0 : (t == ty ? (d.y > 0.0 ? 0.5 : 0.92) : 0.72);
          room *= face * (1.0 - 0.5 * hit.z);
          if (t == tz) room *= 1.0 - 0.32 * step(0.5, hit.y) * step(fract(hit.x * 2.0 + h2), 0.62);        // furniture against the back wall
          if (t == ty && d.y > 0.0) room *= 0.85 + 0.15 * step(0.5, fract(hit.x * 3.0)) ;                   // floorboards
          diffuseColor.rgb = mix(diffuseColor.rgb, room * 0.58, glassK * 0.7);
          // A recessed pool of light on the rear wall. The sill and
          // furniture stay darker. The lamp belongs to a fixed bay.
          float lit=smoothstep(.59,.78,h2)*windowDusk;
          vec2 offset=hit.xy-vec2(.32+.36*h1,.29);
          float lamp=max(0.,1.-dot(offset*vec2(1.6,1.15),offset));
          roomGlow=room*mix(vec3(.81,.93,1.),vec3(1.48,.94,.51),h1)
                     *lit*glassK*(.06+.48*lamp*lamp);
        }
        {                                                                                       // The sky reflects in the glass: head-on you see the room, at a slant the sky colour takes over, and reflections that point upward are a deeper blue
          vec3 Vg = normalize(vViewPosition), Ng = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); if (dot(Ng, Vg) < 0.0) Ng = -Ng;
          vec3 Rg = reflect(-Vg, Ng), upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          vec3 skyG = mix(vec3(0.86, 0.93, 0.98), vec3(0.34, 0.58, 0.92), clamp(dot(Rg, upV) * 1.6 + 0.25, 0.0, 1.0));
          float fres = 0.16 + 0.62 * pow(1.0 - max(dot(Vg, Ng), 0.0), 2.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, skyG, glass0 * fres);
          totalEmissiveRadiance+=roomGlow*(1.-fres);
        }
      }
      #endif`);
  };
  material.customProgramCacheKey = () => 'facade-rooms-6';
  const tile = finish === 'masonry' || facade === 'apartment';
  const slab = facade === 'office' || ['stone','granite','bands'].includes(finish);
  scannedSurface(material, true, null, tile ? 2 : slab ? 1 : 0);
}

// Walls that share one picture become one mesh, whatever their colours: the wall colour is written on each vertex and the shader mixes it into the
// picture. (They were one mesh per colour: several hundred extra orders to the graphics card every frame in a dense town.)
function mergeFacades(meshes) {
  const groups = new Map(), out = [];
  for (const m of meshes) { if (m.material.name?.startsWith('f|') && m.material.map) { const k = m.material.map.uuid; (groups.get(k) || groups.set(k, []).get(k)).push(m); } else out.push(m); }
  for (const list of groups.values()) {
    let n = 0; for (const m of list) n += m.geometry.getAttribute('position').count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), tint = new Float32Array(n * 3), shaded = list.some(m => m.geometry.getAttribute('color')), col = shaded ? new Float32Array(n * 3).fill(1) : null; let at = 0;
    for (const m of list) { const g = m.geometry, c = g.getAttribute('position').count, t = m.material.userData.tint;
      pos.set(g.getAttribute('position').array, at * 3); nor.set(g.getAttribute('normal').array, at * 3); uv.set(g.getAttribute('uv').array, at * 2);
      if (g.getAttribute('color')) col.set(g.getAttribute('color').array, at * 3);
      for (let i = 0; i < c; i++) { tint[(at + i) * 3] = t[0]; tint[(at + i) * 3 + 1] = t[1]; tint[(at + i) * 3 + 2] = t[2]; }
      at += c; g.dispose(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
    const first = list[0], mat = first.material; if (col) { g.setAttribute('color', new THREE.BufferAttribute(col, 3)); mat.vertexColors = true; mat.needsUpdate = true; }
    const mesh = new THREE.Mesh(g, mat); mesh.name = first.name; mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow; out.push(mesh);
  }
  return out;
}

// One baked light field per surface class. No point lights per building.
function recessedMaterial(type,part,tint) {
  const room=type==='alcove', door=part==='door', n=256;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d'), pixels=ctx.createImageData(n,n);
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){
    const u=x/n,v=1-y/n;
    const pool=(a,b,w,h)=>Math.exp(-(((u-a)/w)**2+((v-b)/h)**2));
    const value=room ? .16+.83*pool(.5,.28,.29,.52) :
      door ? .16+.39*pool(.98,.26,.31,.44)+.26*pool(.4,.1,.66,.71) :
      .06+.84*pool(.704,.33,.084,.245)+.42*(pool(.24,.17,.12,.44)+pool(.76,.17,.12,.44));
    const k=(y*n+x)*4;
    pixels.data.set([255*value,221*value,185*value,255],k);
  }
  ctx.putImageData(pixels,0,0);
  const light=new THREE.CanvasTexture(canvas);
  const mat=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,color:room?'#a69887':'#ffffff',
    roughness:room?.86:.63,emissive:'#ffb77c',emissiveMap:light,emissiveIntensity:0});
  if(!room){
    mat.map=timberTexture(tint).clone(); mat.map.repeat.set(door?.86:2.8,1.5);
    mat.map.needsUpdate=true;
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        float grainUV=vMapUv.x*14.+.014*sin(vMapUv.y*14.);
        float gap=min(.12,max(.009,fwidth(grainUV)));
        float join=1.-smoothstep(0.,gap,abs(fract(grainUV)-.5));
        diffuseColor.rgb*=1.-.42*join*min(1.,.065/gap)+.065*sin(31.*floor(grainUV+.5));
      `);
    };
  }
  return mat;
}

export function materialFactory(night=false, dusk={value:night?1:0}) {
  const cache = new Map();
  return key => {
    if (cache.has(key)) return cache.get(key);
    const [type, a, b, c, d, f, aspect, category] = key.split('|');
    const base = { roughness: 0.9, metalness: 0, side: THREE.DoubleSide };
    let m;
    if (type === 'cityScreen') m=cityScreen(a);
    else if (type === 'f') {
      const map = facadeTexture(a, b, c, key.length * 7 + b.charCodeAt(2), d);
      m = new THREE.MeshStandardMaterial({ ...base, roughness: 1, map, normalMap: map.userData.normal, roughnessMap: map.userData.rough, normalScale: new THREE.Vector2(1, 1) });
      { const hex = new THREE.Color(b).getHexString(); m.userData.tint = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255); addRooms(m,a,d,dusk); }   // the wall colour, as the picture's own (sRGB) numbers; mergeFacades() writes it on every vertex
    }
    else if (type === 'r') { const map = roofTexture(a, b); m = new THREE.MeshStandardMaterial({ ...base, roughness: a === 'metal' ? 0.55 : a.startsWith('kawara') ? 0.7 : 0.9, map, normalMap: map.userData.normal }); }
    else if (type === 'b') { const map = brickTexture(a); m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.9, map, normalMap: map.userData.normal }); }   // brick
    else if (type === 'port') m=harbourFinish(a,night);
    else if (type === 'course') m=dressedStone(a,night);
    else if (type === 'g') { const map = ashlarTexture(a); m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.82, map, normalMap: map.userData.normal }); }   // dressed stone
    else if (type === 'u') { const map = patinaTexture(a); m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.6, metalness: 0.25, map, normalMap: map.userData.normal }); }   // weathered copper
    else if (type === 'w') m = new THREE.MeshStandardMaterial({ ...base, map: timberTexture(a), roughness: 0.86 });                                                 // weathered timber (bare, or painted)
    else if (type === 'au') m = new THREE.MeshStandardMaterial({ ...base, map: goldLeafTexture(a), roughness: 0.3, metalness: 0.62, envMapIntensity: 2.4, emissive: new THREE.Color(a), emissiveIntensity: 0.1 });   // gold leaf: it takes its light from the sky and the water
    else if (type === 'v') m = new THREE.MeshStandardMaterial({ ...base, map: paintTexture(a), roughness: 0.62 });                                                // paint (vermilion on a shrine gate)
    else if (type === 'cn') m = new THREE.MeshStandardMaterial({ ...base, map: castConcreteTexture(a), roughness: 0.95 });                                              // cast concrete (piers, anchorages)
    else if (type === 'litwood' || type === 'alcove') m=recessedMaterial(type,a,b);
    else if (type === 'nl') m = new THREE.MeshStandardMaterial({ ...base, color: c || a, roughness: 0.6 });                                                           // a lamp, or steel that is floodlit: plain by day, lit after dark (world.js). nl|<lit colour>|<strength>|<day colour>
    else if (type === 'cg') {
      m=new THREE.MeshStandardMaterial({...base,color:a,metalness:.33,roughness:.24,
        transparent:true,opacity:.29,depthWrite:false,envMapIntensity:1.6});
      m.forceSinglePass=true;
    }
    else if (type === 'mg') { const map = mirrorGlassTexture(a); m = new THREE.MeshStandardMaterial({ ...base, map, roughness: 0.12, metalness: 0.7, envMapIntensity: 2.6, emissive: new THREE.Color('#7f9fb6'), emissiveIntensity: 0.3 }); m.userData.lights = map.userData.lights; }         // mirror glass: it shows the sky
    else if (type === 'gl') m = new THREE.MeshStandardMaterial({ ...base, color: a, emissive: new THREE.Color(a), emissiveIntensity: 1.5, roughness: 0.9 });       // a flame or a lit lamp, seen in the dark of a hall
    else if (type === 'ru') m = new THREE.MeshStandardMaterial({ ...base, map: ruinTexture(a), roughness: 0.97 });                                               // the wall of a ruin
    else if (type === 'tb') m = new THREE.MeshStandardMaterial({ ...base, map: tabletTexture(a), roughness: 0.5, metalness: 0.25 });                               // the tablet of a shrine gate
    else if (type === 'dr') m = new THREE.MeshStandardMaterial({ ...base, map: dragonTexture(), roughness: 0.7 });                                                   // the carved board under a great lantern
    else if (type === 'lt') m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.8, map: lanternTexture(a, b, c) });                                       // the paper of a great lantern, with its lettering
    else if (type === 'p') m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.95, map: plasterTexture(a) });                                              // plaster
    else if (type === 'l') m = new THREE.MeshStandardMaterial({ ...base, color: a, roughness: 0.95 });   // paper with a lamp behind it: glows after dark (world.js)
    else if (type === 'x') m = new THREE.MeshStandardMaterial({ ...base, color: a, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide });   // a sheet of glass you can see through
    else if (type === 'd') m = new THREE.MeshStandardMaterial({ ...base, roughness: 1, map: grimeTexture(a), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });   // dirt laid over a wall
    else if (type === 'k' && (b==='damp'||b==='rock')) {
      const map=rockTexture(b==='damp');
      const stoneTone=new THREE.Color(a).lerp(new THREE.Color('#a09e9b'),.55).multiplyScalar(2.46);
      m=new THREE.MeshStandardMaterial({...base,color:stoneTone,roughness:b==='damp'?.8:.94,
        map,normalMap:map.userData.normal,normalScale:new THREE.Vector2(.92,.92)});
    }
    else if (type === 'k') { const map = castleStoneTexture(a); m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.95, map, normalMap: map.userData.normal, normalScale: new THREE.Vector2(1.4, 1.4) }); }   // castle stone wall
    else if (type === 'displayWall') m = displayWall(a, Number(b));
    else if (type === 'shopPrint') m=shopPrints();
    else if(type==='paperGlow'){
      m=new THREE.MeshStandardMaterial({...base,color:a,emissive:a,emissiveIntensity:.74});
      m.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
          float rim=abs(dot(normal,normalize(vViewPosition)));
          outgoingLight*=.5+.67*rim;
          outgoingLight+=vec3(.48,.115,.026)*pow(rim,3.);
          #include <opaque_fragment>`);
      };
    }
    else if (type === 'caseLight') m = new THREE.MeshStandardMaterial({ ...base, color:a, emissive:a, emissiveIntensity:Number(b), roughness:.64 });
    else if (type === 'entryLamp') m = new THREE.MeshStandardMaterial({ ...base, color:'#fff2cb',emissive:'#ffdab2',emissiveIntensity:2.1 });
    else if (type === 's') m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.7, map: signTexture(a, b, c, d === 'v', f || '', Number(aspect), category) });
    else if (type === 'a') m = new THREE.MeshStandardMaterial({ ...base, map: awningTexture(a) });
    else if (type === 'ac') m = new THREE.MeshStandardMaterial({ ...base, map: acUnitTexture(), roughness: 0.55 });
    else if (type === 'sb') m = new THREE.MeshStandardMaterial({ ...base, map: standBoardTexture(a, b, c, d || ''), roughness: 0.85 });
    else if (type === 'no') m = new THREE.MeshStandardMaterial({ ...base, map: norenTexture(a, b, c, d || undefined), roughness: 0.96, side: THREE.DoubleSide, alphaTest: 0.5 });   // a noren (the gaps between its panels are cut out)
    else m = new THREE.MeshStandardMaterial({ ...base, color: a });
    m.name = key;
    cache.set(key, m);
    return m;
  };
}

// Window position on a front bay (as fractions of the bay: left, right, top, bottom), sill colour, hood depth (m; 0 for none)
const FRONT_WINDOWS = {
  house: [0.27, 0.73, 0.23, 0.63, '#e4e2dc', 0.14], townhouse: [0.11, 0.89, 0.34, 0.70, '#4a3d33', 0.32],
  shop: [0.17, 0.83, 0.27, 0.69, '#4a4d50', 0.1], apartment: [0.17, 0.83, 0.20, 0.81, '#d9dbdb', 0], public: [0.09, 0.91, 0.27, 0.70, '#e4e2dc', 0.1],
};
const OFFICE_RECTS = { ribbon: [[0.03, 0.97, 0.25, 0.7]], punched: [[0.1, 0.43, 0.24, 0.7], [0.57, 0.9, 0.24, 0.7]], piers: [[0.07, 0.29, 0.12, 0.88], [0.38, 0.61, 0.12, 0.88], [0.69, 0.92, 0.12, 0.88]], curtain: [[0.02, 0.48, 0.02, 0.75], [0.52, 0.98, 0.02, 0.75]], deep: [[0.09, 0.48, 0.18, 0.77], [0.5, 0.91, 0.18, 0.77]] };   // where the glass is in an office bay, by kind of front (fractions of the bay)
const DOOR_CANOPY = { house: 0.9, apartment: 0.93, public: 0.9, office: 0.95, tower: 0.95 };   // Height of the entrance canopy (as a fraction of the ground-floor height)

export function buildBuildings(scene, preset, surface, info=buildingInfo(scene)) {
  const produce=[];
  const batch = new Batch(), fine = new FineBatch(batch,preset.architecturalDetail?{cell:32}:{}), vending = [], roofTowers = [], torii = [], planters = [], bikes = [], lots = [], random0 = rng(scene.buildings.length + 11);
  const floors=shopFloors();
  const shopDusk={value:preset.mood?.night ? 1 : preset.conditions?.time==='evening' ? .65 : 0};
  const shopRooms = new CellQuads({ range: 170 });
  const lmDark = new CellQuads({ cell: 96, range: 520 }), lmLit = new CellQuads({ cell: 96, range: 520 }), lmPanes = new CellQuads({ cell: 96, range: 320 });   // the windows of landmarks: seen from much further off
  const sillLights=[];
  const roomsDark = new CellQuads({ range: 150 }), roomsLit = new CellQuads({ range: 150 }), panes = new CellQuads({ range: 150 }), shopPanes = new CellQuads({ range: 150 });   // what is seen through each window, and the glass in front of it (shopPanes: the plate glass of a shop whose room is built behind it — clearer, or nothing would be seen of the room)
  // Things standing by the walls must not stand in one another: each one claims its patch of ground, and a later one that would overlap is left out.
  // Raised slabs at the wall feet (door steps, porches): nothing that stands on the ground may be put where one lies, or it would sink into the concrete.
  const pads = [], pad = (cx, cz, dx, dz, hAlong, hOut) => pads.push([cx, cz, dx, dz, hAlong, hOut]);
  const onPad = (x, z, margin) => pads.some(([cx, cz, dx, dz, ha, ho]) => { const u = (x - cx) * dx + (z - cz) * dz, v = -(x - cx) * dz + (z - cz) * dx; return Math.abs(u) < ha + margin && Math.abs(v) < ho + margin; });
  // Where a thing may stand by a wall: on a plot, a garden, a square or a pavement. Never in water, in a building, on the rails, out in the road, or blocking a footpath.
  // (Hard against a wall on a lane is fine: that is where pots and drink machines do stand. `narrow` things may also sit at the edge of a footpath.)
  const standable = (x, z, narrow = false) => { const v = surface.classAt(x, z); return v !== C.BUILDING && v !== C.WATER && v !== C.RAIL && (narrow || (v !== C.FOOTPATH && v !== C.STEPS && v !== C.PROMENADE)) && v !== C.ARTERIAL && !surface.wet.at(x, z) && !surface.deck.at(x, z) && !surface.railAt(x, z); };
  // An air conditioner's outdoor unit, as it stands by a wall: on two plastic blocks, the body with its lid, the fan behind a round wire guard on the front,
  // the fins of the heat exchanger on the left side and the back, the cover of the valves on the right with the two pipes and the drain hose coming out of it.
  // (cx, cz: the middle of the unit on the ground; y: the ground; ox, oz: the way the fan faces)
  const acUnit = (cx, y, cz, ox, oz, { W = 0.78, Hh = 0.54, D = 0.28 } = {}) => {
    const rx = oz, rz = -ox, y0 = y + 0.075, at = (r, o, yy) => [cx + rx * r + ox * o, yy, cz + rz * r + oz * o];
    for (const r of [-W * 0.33, W * 0.33]) { const q = at(r, 0, y + 0.0375); fine.box('c|#3a3d40', q[0], q[1], q[2], ox, oz, D / 2 + 0.05, 0.0375, 0.045, { bottom: true }); }
    fine.box('c|#e3e2dc', cx, y0 + Hh / 2, cz, rx, rz, W / 2, Hh / 2, D / 2, { bottom: true }); fine.box('c|#efeee9', cx, y0 + Hh + 0.008, cz, rx, rz, W / 2 + 0.008, 0.01, D / 2 + 0.008);
    batch.quad('ac|f', at(-W / 2, D / 2 + 0.003, y0 + Hh), at(W / 2, D / 2 + 0.003, y0 + Hh), at(W / 2, D / 2 + 0.003, y0), at(-W / 2, D / 2 + 0.003, y0), [0, 0, 0.75, 1]);
    batch.quad('ac|f', at(-W / 2 - 0.003, -D / 2, y0 + Hh - 0.02), at(-W / 2 - 0.003, D / 2 - 0.03, y0 + Hh - 0.02), at(-W / 2 - 0.003, D / 2 - 0.03, y0 + 0.03), at(-W / 2 - 0.003, -D / 2, y0 + 0.03), [0.76, 0, 1, 1]);
    batch.quad('ac|f', at(W / 2 - 0.03, -D / 2 - 0.003, y0 + Hh - 0.02), at(-W / 2 + 0.03, -D / 2 - 0.003, y0 + Hh - 0.02), at(-W / 2 + 0.03, -D / 2 - 0.003, y0 + 0.03), at(W / 2 - 0.03, -D / 2 - 0.003, y0 + 0.03), [0.76, 0, 1, 1]);
    { const q = at(W / 2 + 0.022, -0.02, y0 + 0.17); fine.box('c|#dad9d2', q[0], q[1], q[2], rx, rz, 0.022, 0.11, 0.075); }                                             // the valve cover
    for (const [o, col, r2] of [[-0.05, '#e9e6dc', 0.016], [0.0, '#e9e6dc', 0.012]]) { const q = at(W / 2 + 0.06, o - 0.02, y0 + 0.12); fine.box(`c|${col}`, q[0], q[1], q[2], rx, rz, 0.03, r2, r2); }
    { const q = at(W / 2 + 0.03, 0.09, y + 0.02); fine.box('c|#c9c5ba', q[0], q[1], q[2], ox, oz, 0.09, 0.011, 0.011); }                                                 // the drain hose on the ground
  };
  // Washing on a pole, as it really hangs: shirts on their hangers (body, the two sleeves, the collar), towels folded over the pole with a stripe near the
  // hem, trousers pegged by the waist, the round hanger with its ring of pegs and the socks on it. Which, how many, what colours: from the seed.
  // (put: a box along a wall; t0..t1: the stretch of pole; out: how far out the pole is; yPole: its height)
  const hangWashing = (put, t0, t1, out, yPole, seed) => { const cols = ['#f4f2ec', '#e9e6de', '#7fa3c7', '#d98f8f', '#e6d27a', '#8fb89a', '#5d6f8a', '#f1efe9', '#c9b8d8', '#2f3a52', '#b8433a', '#f0d9c8']; let t = t0 + 0.1, i = 0;
    while (t < t1 - 0.25 && i < 10) { const r = (seed >>> (i * 3)) & 7, col = cols[(seed + i * 5 + r) % cols.length], dk = `c|${shade(col, -0.2)}`, key = `c|${col}`; i++;
      if (r < 3) { put('c|#3a3d40', t + 0.22, out, yPole - 0.045, 0.004, 0.045, 0.004); put('c|#3a3d40', t + 0.22, out, yPole - 0.1, 0.17, 0.006, 0.006);
        put(key, t + 0.22, out, yPole - 0.38, 0.15, 0.27, 0.012); for (const sd of [-1, 1]) put(key, t + 0.22 + sd * 0.175, out, yPole - 0.19, 0.055, 0.075, 0.012); put(dk, t + 0.22, out + 0.013, yPole - 0.125, 0.05, 0.02, 0.002); t += 0.5; }
      else if (r < 5) { const w = 0.15 + (r & 1) * 0.05, len = 0.3 + ((seed >>> i) & 3) * 0.05; put(key, t + w, out + 0.012, yPole - len / 2, w, len / 2, 0.006); put(key, t + w, out - 0.012, yPole - len * 0.38, w, len * 0.38, 0.006); put(key, t + w, out, yPole + 0.006, w, 0.008, 0.02); put(dk, t + w, out + 0.019, yPole - len + 0.05, w, 0.012, 0.001); t += w * 2 + 0.07; }
      else if (r < 6) { put(key, t + 0.16, out, yPole - 0.1, 0.16, 0.06, 0.012); for (const sd of [-1, 1]) { put(key, t + 0.16 + sd * 0.085, out, yPole - 0.48, 0.07, 0.32, 0.012); put('c|#d9d9d6', t + 0.16 + sd * 0.12, out, yPole - 0.025, 0.012, 0.03, 0.01); } t += 0.4; }
      else if (r < 7) { put('c|#7fb0d9', t + 0.16, out, yPole - 0.1, 0.16, 0.008, 0.1); put('c|#3a3d40', t + 0.16, out, yPole - 0.05, 0.004, 0.05, 0.004); for (let k = 0; k < 6; k++) put(`c|${cols[(seed + k * 3) % cols.length]}`, t + 0.03 + k * 0.052, out + ((k % 2) - 0.5) * 0.14, yPole - 0.2 - (k % 3) * 0.03, 0.02, 0.07 + (k % 2) * 0.03, 0.006); t += 0.4; }
      else t += 0.28; } };
  // A board stood on the pavement: two framed boards hinged at the top and leaning against each other, feet apart, a stay between them; it faces the people walking along the street.
  // (x, z: where it stands; y: the ground; ux, uz: the way one board faces, along the street)
  const standBoard = (x, y, z, ux, uz, key, { w = 0.5, hgt = 0.86, spread = 0.2 } = {}) => {
    const frame = 'c|#4a3628';
    for (const sd of [-1, 1]) { const nx2 = ux * sd, nz2 = uz * sd, rx = nz2, rz = -nx2, top = [x + nx2 * 0.012, y + hgt, z + nz2 * 0.012], bot = [x + nx2 * spread, y + 0.06, z + nz2 * spread], pt = (q, r, back = 0) => [q[0] + rx * r - nx2 * back, q[1], q[2] + rz * r - nz2 * back];
      batch.quad(key, pt(top, -w / 2), pt(top, w / 2), pt(bot, w / 2), pt(bot, -w / 2), [0, 0, 1, 1]);                                                                // the face
      batch.quad(frame, pt(top, w / 2, 0.022), pt(top, -w / 2, 0.022), pt(bot, -w / 2, 0.022), pt(bot, w / 2, 0.022));                                              // its back
      for (const r of [-w / 2, w / 2]) batch.quad(frame, pt(top, r), pt(top, r, 0.022), pt(bot, r, 0.022), pt(bot, r));                                                // its edges
      for (const r of [-w / 2 + 0.03, w / 2 - 0.03]) { const f = [bot[0] + nx2 * 0.014, y, bot[2] + nz2 * 0.014]; batch.quad(frame, pt(bot, r - 0.02), pt(bot, r + 0.02), pt(f, r + 0.02), pt(f, r - 0.02)); batch.quad(frame, pt(bot, r - 0.02, 0.022), pt(bot, r + 0.02, 0.022), pt(f, r + 0.02, 0.022), pt(f, r - 0.02, 0.022)); } }   // its feet
    { const a2 = [x - ux * spread * 0.5, y + hgt * 0.45, z - uz * spread * 0.5], b2 = [x + ux * spread * 0.5, y + hgt * 0.45, z + uz * spread * 0.5], rx = uz * (w / 2 + 0.004), rz = -ux * (w / 2 + 0.004);
      batch.quad('c|#2b2d2f', [a2[0] + rx, a2[1] + 0.006, a2[2] + rz], [b2[0] + rx, b2[1] + 0.006, b2[2] + rz], [b2[0] + rx, b2[1] - 0.006, b2[2] + rz], [a2[0] + rx, a2[1] - 0.006, a2[2] + rz]); }   // the stay
    fine.box(frame, x, y + hgt + 0.012, z, uz, -ux, w / 2, 0.014, 0.022);                                                                                               // the hinge rail
  };
  const claims = new Map(), claimKey = (x, z) => `${Math.floor(x / 2)},${Math.floor(z / 2)}`;
  const claimed = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const c of claims.get(claimKey(x + i * 2, z + j * 2)) || []) if (Math.hypot(c[0] - x, c[1] - z) < c[2] + r) return true; return false; };
  const claim = (x, z, r, force = false) => { if (!force && claimed(x, z, r)) return false; const k = claimKey(x, z); if (!claims.has(k)) claims.set(k, []); claims.get(k).push([x, z, r]); return true; };
  const localHome=localHousing(scene,preset);
  const signs = preset.signs, localJapanese=japaneseDetails(scene,preset);
  // Sign lettering. By default it is drawn in "the script of this world" (unreadable). For readable text set signs.script to "text" in the preset. A sign given by hand (style.sign) is always drawn readable
  const word = text => (signs.script === 'text' ? text : '~' + text);

  // Landmarks, and towers. First the landmarks that are built by hand (landmarks.js): each replaces the few map buildings that are the landmark.
  // Then any other tapering steel tower in the map: a radio or observation tower is mapped as a nest of squares on one centre, each narrower and
  // taller than the last. Drawn as buildings they made a stepped office block with windows; they are drawn as steel lattice towers, to the height
  // the map gives.
  // A landmark's windows are made like the town's: the room behind (lit at night in some), and a pane of glass in front that catches the sky.
  // a, b = bottom left, bottom right; c, d = top right, top left (seen from outside); n = the way the wall faces.
  const glaze = (a, b, c, d, n, { sort = 'office', seed = 0, lit = null, cells = null, share = 38 } = {}) => { const h = hash2(Math.round(a[0] * 7 + seed * 13), Math.round(a[2] * 7 + a[1] * 31)), w = Math.hypot(b[0] - a[0], b[2] - a[2]), hh = d[1] - a[1];
    const cellNo = cells ? cells[(h >>> 8) % cells.length] : sort === 'office' ? [8, 8, 9, 9, 10, 10, 11, 15][(h >>> 8) % 8] : [0, 0, 1, 1, 2, 2, 3, 4, 5, 6, 7, 14, 15, 3, 1, 0][(h >>> 8) % 16], aspect = w / hh, cu = aspect < 1 ? Math.max(0.24, aspect / 2) : 0.5, cv = aspect > 1 ? Math.max(0.45, 1 / aspect) : 1, col = cellNo % 4, row = cellNo >> 2, mg = 0.004;
    const out = (p, o) => [p[0] + n[0] * o, p[1], p[2] + n[2] * o], on = lit ?? ((h >>> 16) % 100 < share);
    (on ? lmLit : lmDark).quad(out(a, 0.012), out(b, 0.012), out(c, 0.012), out(d, 0.012), [(col + 0.5 - cu) / 4 + mg, (row + cv) / 4 - mg, (col + 0.5 + cu) / 4 - mg, row / 4 + mg], n);
    lmPanes.quad(out(a, 0.04), out(b, 0.04), out(c, 0.04), out(d, 0.04), [0, 0, 1, 1], n); };
  const furnishings=preset.architecturalDetail?new FineBatch(batch,{cell:32,range:100}):null;
  const detail = preset.architecturalDetail ? architecturalBatches(()=>materialFactory(!!preset.mood?.night,shopDusk), mergeFacades) : null;
  const inTower = buildLandmarks({ scene, surface, batch, info, glaze, night:!!preset.mood?.night, finishFor:detail?.forLandmark });
  const mappedGates=buildMappedTorii(scene,surface,detail?.get('timber')||batch);
  const stats = { streetSides:0,sillPlants:0,doorTrim:0,utilityBoxes:0, stairs:0, entries:0, garages:0, frames:0, forecourt:surface.forecourtArea||0, stationSheets:0, roofFans:0, stairHeads:0, balconyShades:0, courtyard:0, recessedShops:0, kitchens:0, umbrellaRacks:0, sunFins:0,railPots:0,officeShades:0 };

  for (const a of info) { if (inTower.has(a.i) || !a.square || a.b.minHeight) continue;
    const found = towerNest(info, a, inTower); if (!found) continue;
    for (const q of [...found.nest, ...found.decks, ...found.slivers]) inTower.add(q.i);
    drawLatticeTower({ batch, surface }, { x: a.x, z: a.z, ux: a.o.ux, uz: a.o.uz, nodes: found.nodes, decks: found.decks.map(q => [q.b.minHeight, Math.max(q.b.minHeight + 3, q.b.height), q.o.long]) });
  }

  // Covered shopping streets. The map draws the roof of an arcade as one long, narrow building with the pedestrian street running through it.
  // Built as an ordinary building that was a dark box one walked inside. It is a glazed roof on a row of portal frames instead, open below, with
  // a lamp under every frame (lit at night) and a banner on every other one.
  const arcades = new Map();
  { const inRing = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const p = r[i], q = r[j]; if ((p[1] > z) !== (q[1] > z) && x < (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1]) + p[0]) c = !c; } return c; };
    for (const r of scene.roads) { if (r.kind !== 'promenade' || r.bridge) continue;
      const pts = []; for (let i = 1; i < r.points.length; i++) { const p = r.points[i - 1], q = r.points[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.max(1, Math.round(L / 2)); for (let k = 0; k < m; k++) pts.push([p[0] + (q[0] - p[0]) * k / m, p[1] + (q[1] - p[1]) * k / m, (q[0] - p[0]) / (L || 1), (q[1] - p[1]) / (L || 1)]); }
      scene.buildings.forEach((b, i) => { if (b.style?.hide || surface.publicRoofs?.has(b) || arcades.has(i)) return; const ring = b.rings[0], inside = pts.filter(p => inRing(p[0], p[1], ring)); if (inside.length < 12) return;
        let area = 0; for (let k = 0; k < ring.length; k++) { const p = ring[k], q = ring[(k + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1]; } area = Math.abs(area) / 2;
        if (area / (inside.length * 2) < 16) arcades.set(i, { road: r, pts: inside }); }); } }
  const drawArcade = (b, { road, pts }) => { const ring = b.rings[0], H = 6.4, frame = 'c|#e9e6de', hw = Math.min(road.width / 2 + 1.4, 4.2);
    const top = Math.max(...pts.map(p => surface.heightAt(p[0], p[1]))) + H;
    const shape = ring.length > 3 && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1] ? ring.slice(0, -1) : ring;
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(shape.map(p => new THREE.Vector2(p[0], p[1])), [])) { const A = [shape[i][0], top, shape[i][1]], B = [shape[j][0], top, shape[j][1]], Cc = [shape[k][0], top, shape[k][1]]; batch.tri('x|#dfeaec', A, B, Cc); batch.tri('x|#dfeaec', A, Cc, B); }
    for (let k = 0; k < shape.length; k++) { const p = shape[k], q = shape[(k + 1) % shape.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L > 0.3) batch.box(frame, (p[0] + q[0]) / 2, top - 0.12, (p[1] + q[1]) / 2, (q[0] - p[0]) / L, (q[1] - p[1]) / L, L / 2, 0.14, 0.09); }   // the eaves beam
    pts.forEach(([x, z, dx, dz], n) => { if (n % 4 !== 1) return; const g = surface.heightAt(x, z), nx = -dz, nz = dx;
      for (const side of [-1, 1]) batch.box(frame, x + nx * hw * side, (g + top) / 2, z + nz * hw * side, dx, dz, 0.08, (top - g) / 2, 0.08);                      // posts
      batch.box(frame, x, top - 0.45, z, nx, nz, hw, 0.09, 0.07); batch.box(frame, x, top - 0.12, z, nx, nz, hw, 0.05, 0.05);                                           // the tie beam
      batch.box('c|#4a4d50', x, top - 0.75, z, dx, dz, 0.02, 0.22, 0.02); batch.box('l|#fff0c8', x, top - 1.12, z, dx, dz, 0.22, 0.16, 0.22);                           // a lamp hanging under it
      if (n % 8 === 1) { const col = ['c|#c8452f', 'c|#2f6fb0', 'c|#e0b030', 'c|#3d8a56'][(n >> 3) % 4]; batch.box(col, x + nx * (hw - 0.9), top - 1.5, z + nz * (hw - 0.9), dx, dz, 0.02, 0.8, 0.3); } });
  };
  // Station halls over the tracks (spec.js keeps them apart). A deck on columns, clear of the trains; a low one is the roof over the platforms,
  // a tall one carries the storeys of the station building above the deck, with the town's own windows.
  { const railPts = []; for (const r of [...scene.roads.filter(r => r.kind === 'rail' && !r.tram), ...(scene.viaducts || [])]) for (let i = 1; i < r.points.length; i++) { const p = r.points[i - 1], q = r.points[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.max(1, Math.round(L / 3)); for (let k = 0; k <= m; k++) railPts.push([p[0] + (q[0] - p[0]) * k / m, p[1] + (q[1] - p[1]) * k / m]); }
    const inRing = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const p = r[i], q = r[j]; if ((p[1] > z) !== (q[1] > z) && x < (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1]) + p[0]) c = !c; } return c; };
    for (const hall of scene.trackHalls || []) { let ring = hall.rings[0]; if (ring.length > 3 && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1]) ring = ring.slice(0, -1); if (ring.length < 3) continue;
      // (where the tracks under it run on a viaduct, the hall stands that much higher: the deck would otherwise cut through the trains up there)
      const raised = (scene.viaducts || []).some(v => v.points.some((p, i) => { if (inRing(p[0], p[1], ring)) return true; const q = v.points[i + 1]; if (!q) return false; const m = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 4); for (let k = 1; k < m; k++) if (inRing(p[0] + (q[0] - p[0]) * k / m, p[1] + (q[1] - p[1]) * k / m, ring)) return true; return false; })) ? (preset.rails?.viaductHeight || 6.4) : 0;
      const g = Math.max(...ring.map(([x, z]) => surface.heightAt(x, z))), deck = g + 6.6 + raised, tall = hall.height > deck - g + 7, top = tall ? g + hall.height : g + raised + Math.max(7.4, Math.min(hall.height || 8, 11));
      const tris = THREE.ShapeUtils.triangulateShape(ring.map(p => new THREE.Vector2(p[0], p[1])), []);
      const sheet = (key, y) => { for (const [i, j, k] of tris) { const A = [ring[i][0], y, ring[i][1]], B = [ring[j][0], y, ring[j][1]], Cc = [ring[k][0], y, ring[k][1]]; const uv=P=>[P[0]/7,P[2]/7];
        batch.tri(key,A,B,Cc,uv(A),uv(B),uv(Cc));
        batch.tri(key,A,Cc,B,uv(A),uv(Cc),uv(B)); } };
      if(detail){stationSheet(batch,hall.rings,top);stats.stationSheets++;}
      sheet(detail?'r|flat|#8f9498':'c|#8f9498', top); sheet('c|#a3a6a8', tall ? deck : top - 0.55);
      let cw = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; cw += (q[0] - p[0]) * (q[1] + p[1]); }
      for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.4) continue;
        const dx = (q[0] - p[0]) / L, dz = (q[1] - p[1]) / L, s = cw > 0 ? 1 : -1, n = [-dz * s, 0, dx * s], wall = 'c|#b7babd';
        const Q = (t, y) => [p[0] + dx * t, y, p[1] + dz * t], face = (key, t0, t1, ya, yb) => { batch.quad(key, Q(t0, yb), Q(t1, yb), Q(t1, ya), Q(t0, ya)); batch.quad(key, Q(t0, ya), Q(t1, ya), Q(t1, yb), Q(t0, yb)); };
        if(detail && L>1){
          const beam=(key,offset,y,h,d)=>batch.box(key,p[0]+dx*L*.5+n[0]*offset,y,p[1]+dz*L*.5+n[2]*offset,dx,dz,L*.5,h,d,{bottom:true});
          beam('c|#525f64',.055,top+.092,.054,.092);
          beam('c|#aab2b4',.07,top+.165,.031,.11);
          if(!tall){
            beam('c|#485259',.038,top-.47,.048,.055);
            for(let j=1;j<L;j+=2.5)fine.box('c|#69757b',p[0]+dx*j+n[0]*.044,top-.18,p[1]+dz*j+n[2]*.044,dx,dz,.022,.26,.05);
          }
        }
        if (!tall) { face('c|#7f8589', 0, L, top - 0.6, top + 0.12); continue; }                                   // the edge of a platform roof
        face(wall, 0, L, deck - 0.5, top + 0.9); face('c|#8d9296', 0, L, deck - 0.5, deck);                                   // the wall of the storeys above, and the edge of the deck
        const bays = Math.floor(L / 3.4), floors = Math.floor((top - deck - 1) / 3.8);
        for (let f = 0; f < floors; f++) for (let k = 0; k < bays; k++) { const t0 = (L - bays * 3.4) / 2 + k * 3.4 + 0.45, y0 = deck + 1.1 + f * 3.8; glaze(Q(t0, y0), Q(t0 + 2.5, y0), Q(t0 + 2.5, y0 + 2.1), Q(t0, y0 + 2.1), n, { sort: 'office', seed: hall.seed + f * 7 + k }); } }
      // columns, on a grid, kept clear of the tracks
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      for (let x = x0 + 3; x < x1; x += 13) for (let z = z0 + 3; z < z1; z += 13) { if (!inRing(x, z, ring) || railPts.some(p => Math.abs(p[0] - x) < 3.6 && Math.abs(p[1] - z) < 3.6 && Math.hypot(p[0] - x, p[1] - z) < 3.6)) continue;
        const y = surface.heightAt(x, z), up = tall ? deck : top - 0.55; batch.box('c|#a9acae', x, (y + up) / 2, z, 1, 0, 0.32, (up - y) / 2, 0.32); surface.solids.as('pillar').circle(x, z, 0.45, up - y, y); } } }
  const repeated=redundantTowers(info,(i,b)=>inTower.has(i)||arcades.has(i)||
    surface.rideShells?.has(b)||surface.publicRoofs?.has(b)||surface.courtBuildings?.has(b));
  scene.buildings.forEach((b, index) => {
    if(repeated.hidden.has(index))return;
    const tenant=repeated.frontages.get(index);
    if(tenant)b={...b,trade:tenant.trade,businesses:tenant.businesses,
      tradeSource:tenant.tradeSource,tradeDistance:tenant.tradeDistance};
    const hall=surface.courtBuildings?.get(b)?.hall;
    const style = b.style || {};
    if (style.hide || inTower.has(index) || surface.rideShells?.has(b)) return;
    const shelter=surface.publicRoofs?.get(b);
    if(shelter){drawShelter(info[index],shelter,batch,surface);return;}
    if (arcades.has(index)) { drawArcade(b, arcades.get(index)); return; }
    const kind = style.kind || b.kind, random = rng(b.seed + 1);
    const annex=localJapanese&&b.precinctOffice&&kind==='office'&&!style.kind&&
      !b.fabric&&!b.roofPlanes&&!style.height&&b.levels<=2&&b.height<9.5&&preset.kinds.public;
    const regional=localHome && (kind==='house'||kind==='townhouse') && !b.inPark &&
      !style.kind && !style.roofShape && !style.wall && !style.roof && !b.roofPlanes && !b.fabric && !b.roofSample;
    // Unmeasured walk-up blocks inherit the regional roof and masonry,
    // but retain their apartment circulation and floor plan.
    const walkup=localHome && kind==='apartment' && b.levels>=2 && b.levels<=5 &&
      !b.known && b.height<=17 && !b.minHeight && !b.inPark && !b.fabric &&
      !style.kind && !style.roofShape && !style.wall && !style.roof && !style.height &&
      !b.roofPlanes && !b.roofSample && preset.kinds.apartment;
    const spec=walkup?{...walkup,walls:localHome.walls,roofs:localHome.roofs,
      roof:localHome.roof,roofTexture:localHome.roofTexture,
      pitch:localHome.pitch,eave:Math.min(.25,localHome.eave)}:regional?localHome:annex?{...preset.kinds.public,roof:['hip'],roofTexture:'kawara',
      walls:['#d8cbb5','#cec2ab'],roofs:['#555658','#505150']}:(preset.kinds[kind]||preset.kinds.house);
    const outer = b.rings[0], [cx, cz] = centroid(outer), box = orientedBox(outer);
    const baseWall = style.wall || pick(spec.walls, random), roofColor = style.roof || b.roofSample || pick(spec.roofs, random);
    const hs = outer.map(([x, z]) => surface.heightAt(x, z)).sort((p, q) => p - q);
    const low = hs[0], podium = spec.podium || 0;
    const base = hs[Math.floor(hs.length / 2)] + podium;
    const planes = !style.height && !style.roofShape && b.roofPlanes?.length ? b.roofPlanes : null;
    const timber = !!(detail && localJapanese && !hall && !b.minHeight && !style.kind &&
      (kind==='temple'||kind==='shrine') && (b.hallUse||b.tags?.includes('worship')) &&
      (!b.levels || b.levels <= 2 || b.hallUse) && box.short>=2 && box.long<=85);
    // The survey includes the stone plinth. The eaves sit on top of it.
    const ridge = Math.max(2.2,style.height || b.height-(timber && b.known?podium:0));
    const rise = planes ? -planes.reduce((y,face)=>face.reduce((m,p)=>Math.min(m,p[1]),y),0)+.085 : 0;
    const sacred=timber?hallSection(b,box,box.area>0?Math.abs(ringArea(outer))/box.area:0,
      planes,style,kind==='shrine',Math.max(2.2,ridge-rise),podium):null;
    if(sacred)stats.timberHalls=(stats.timberHalls||0)+1;
    const H = sacred?.wallTop??Math.max(2.2,ridge-rise), levels = Math.max(1, b.levels || 1);
    const g = Math.min(spec.ground || spec.floor, H), top = base + H;
    const facade = spec.facade, bay = spec.bay || 3;
    const skin=detail?streetFinish(b,facade,baseWall,!!style.wall):null;
    const wall=skin?.wall??baseWall;
    // The trade of the building: one row of TRADES, and everything at its front follows it (the room behind the glass, the sign, the side sign, the board, the noren).
    const japanese=localJapanese && !b.inPark;
    const visitor=hall && !style.sign && !b.shopName ? {cell:7,words:[hall],face:'heavy',boards:[['#393a3d','#fff6e8']]} : null;
    const mapped = visitor || ['shop', 'office', 'apartment'].includes(facade) && mappedTrade(b.trade);
    // Retain the upper-floor use of mixed buildings.
    const shopFront = facade === 'shop' || Boolean(mapped);
    const OLD = OLD_TRADES.concat(TRADES.filter(t => t.noren)), tradeRow = mapped || (facade === 'shop' ? TRADES[(b.seed >>> 8) % TRADES.length] : facade === 'office' ? OFFICE_TRADES[(b.seed >>> 8) % OFFICE_TRADES.length] : facade === 'townhouse' ? OLD[(b.seed >>> 8) % OLD.length] : null);
    const openFront = facade === 'shop' && !!tradeRow && [0, 1, 5, 16, 17].includes(tradeRow.cell) && (b.seed >>> 27) % 10 < 7;   // a greengrocer, a florist, a toy shop, a fishmonger, a butcher: the front stands open to the street, its shutter rolled up
    const realWords = signs.script === 'text', tradeWord = japanese && tradeRow && realWords ? tradeRow.words[(b.seed >>> 13) % tradeRow.words.length] : null, tradeFace = tradeWord ? FACES[tradeRow.face] : '', tradeBoard = tradeWord ? tradeRow.boards[(b.seed >>> 16) % tradeRow.boards.length] : null;
    const mappedName = realWords && preset.showShopNames !== false && (mapped || shopFront) && !style.sign ? shopName(b.shopName) : '';
    const noodles = ['ramen','noodle','noodles'].includes(b.trade);
    // No two houses are finished alike: plaster, horizontal siding, standing-seam metal, tile, or a different ground floor. Each building also has its own age (how faded its walls are).
    const dark = parseInt(wall.slice(1, 3), 16) + parseInt(wall.slice(3, 5), 16) + parseInt(wall.slice(5, 7), 16) < 330, fh = (b.seed >>> 2) % 100;
    const finish = regional?spec.finish[b.seed%spec.finish.length]:skin?.finish || (facade === 'office' ? ['ribbon', 'punched', 'piers', 'curtain', 'deep', 'punched', 'ribbon', 'deep'][(b.seed >>> 2) % 8] : facade === 'tower' ? ['glass', 'stone', 'bands', 'fins', 'mirror', 'granite', 'glass', 'bands', 'masonry', 'mirror', 'fins', 'granite'][(b.seed >>> 2) % 12] : facade !== 'house' ? '' : dark ? (fh < 55 ? 'panel' : fh < 85 ? 'siding' : 'plaster') : fh < 38 ? 'plaster' : fh < 62 ? 'siding' : fh < 76 ? 'tile' : fh < 92 ? 'two' : 'panel');
    const profile=detail&&!hall?elevationType(b,facade,finish,levels):null;
    const aged = (skin?.fade??1)*(0.87 + ((b.seed >>> 5) % 16) / 15 * 0.15);
    // (A bay with a small, paired, wide or slit window uses the plain wall picture: its window is built in the round, so a second picture per kind of window
    //  — a megabyte and a half each, for every wall colour — would only lie hidden behind it.)
    // (A tower of mirror glass shows the sky, not a picture of windows: its upper walls are one material; its ground floor is the glass tower's.)
    const mirror = finish === 'mirror' ? `mg|${['#b4c8d5', '#a9c0cf', '#9fb6c6', '#bcd0d8', '#aebfc4'][(b.seed >>> 7) % 5]}` : null;
    // One house, two finishes: in three of five houses of two storeys the ground floor is clad differently from the floor above (boards or sheet below, plaster above, and so on).
    const mixLower = !regional && facade === 'house' && !(detail&&b.fabric) && levels >= 2 && !style.wall && (b.seed >>> 20) % 5 < 3, lowerWall = ['#5a4636', '#3f342c', '#7d8588', '#6b5a48', '#8a6a52', '#4a4d50'][(b.seed >>> 23) % 6], lowerFinish = ['siding', 'siding', 'siding', 'tile', 'panel'][(b.seed >>> 26) % 5];
    const key = (part, lower = false) => mirror && part === 'upper' ? mirror : `f|${facade}|${lower && mixLower ? lowerWall : wall}|${part === 'small' || part === 'pair' || part === 'wide' || part === 'slit' ? 'blank' : part}|${mirror ? 'glass' : lower && mixLower ? lowerFinish : finish}`;
    const plain = `c|${shade(wall, -0.22)}`; let roofKey = b.roofSample && !style.roof
      ? `sampleRoof|${spec.roofTexture || 'flat'}|${roofColor}`
      : `r|${spec.roofTexture || 'flat'}|${roofColor}`;

    // Roof shape. Gable and hip roofs go only on buildings that are close to a rectangle
    let shape = style.roofShape || pick(spec.roof, random);
    const rectish = b.rings.length === 1 && box.area > 0 && Math.abs(ringArea(outer)) / box.area > 0.74 && box.short >= 3;
    if (shape !== 'flat' && !rectish) shape = spec.parapet != null || H > 9 ? 'flat' : 'inset';
    if(walkup && (!rectish || box.short>15 || box.long>48))shape='flat';
    if(planes)shape='surveyed';
    if(sacred?.custom)shape='timber';
    const parapet = shape === 'flat' ? (spec.parapet ?? 0.4) : 0;
    if (!style.roof && !b.roofSample && shape === 'flat' && spec.roofTexture === 'kawara') roofKey = `r|flat|${['#8f9291', '#a3a199', '#7d8486'][b.seed % 3]}`;   // a flat-roofed house has a membrane roof, not tiles

    // direction of the road it faces (chooses the face for the entrance and signs)
    let toRoad = null;
    const road = b.road != null ? scene.roads[b.road] : null;
    if (road) {
      let best = Infinity;
      for (let i = 1; i < road.points.length; i++) {
        const [ax, az] = road.points[i - 1], [bx, bz] = road.points[i], dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
        const t = len2 ? Math.max(0, Math.min(1, ((cx - ax) * dx + (cz - az) * dz) / len2)) : 0;
        const qx = ax + t * dx, qz = az + t * dz, d = Math.hypot(qx - cx, qz - cz);
        if (d < best && d > 0.01) { best = d; toRoad = [(qx - cx) / d, (qz - cz) / d]; }
      }
    }

    const mappedEntry=surface.sites?.entries.get(b);
    const garage=surface.sites?.garages.has(b)&&!shopFront;
    if(garage)stats.garages++;
    let front = null, outerEdges = null, builtCourt = false, hasMeter = false;
    b.rings.forEach((ring, ringIndex) => {
      // check this ring's outward direction once
      const [x0, z0] = ring[0], [x1, z1] = ring[1], l0 = Math.hypot(x1 - x0, z1 - z0) || 1;
      const probe = [(x0 + x1) / 2 + (z1 - z0) / l0 * 0.05, (z0 + z1) / 2 - (x1 - x0) / l0 * 0.05];
      const flip = pointInPolygon(probe[0], probe[1], b.rings) ? -1 : 1;
      const edges = ring.map((p, i) => {
        const q = ring[(i + 1) % ring.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        return { a: p, b: q, len, dx: (q[0] - p[0]) / (len || 1), dz: (q[1] - p[1]) / (len || 1), nx: (q[1] - p[1]) / (len || 1) * flip, nz: -(q[0] - p[0]) / (len || 1) * flip };
      }).filter(e => e.len > 0.05);
      if (ringIndex === 0) {
        outerEdges = edges;
        let bestScore = -Infinity;
        for (const e of edges) {
          if (e.len < 2.2) continue;
          const facing = toRoad ? e.nx * toRoad[0] + e.nz * toRoad[1] : 0;
          // a wall that looks straight into the neighbour's wall is not the front: nobody could reach a door there
          const mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2, shut = [1.2, 2.4].filter(d => surface.classAt(mx + e.nx * d, mz + e.nz * d) === C.BUILDING).length;
          const score = (toRoad ? facing * 3 : 0) + Math.min(e.len, 12) / 12 - shut * 3.5;
          if (score > bestScore) { bestScore = score; front = e; }
        }
        if(mappedEntry){
          const target=edges.filter(w=>w.len>2.2).sort((a,b)=>{
            const dist=w=>distToSegment(mappedEntry.x,mappedEntry.z,...w.a,...w.b);
            return dist(a)-dist(b);
          })[0];
          if(target&&distToSegment(mappedEntry.x,mappedEntry.z,...target.a,...target.b)<1.45){
            const t=(mappedEntry.x-target.a[0])*target.dx+(mappedEntry.z-target.a[1])*target.dz;
            if(mappedEntry.use==='service')target.service=t;
            else if(surface.classAt(mappedEntry.x+target.nx,mappedEntry.z+target.nz)!==C.BUILDING){
              front=target;stats.entries++;
            }
          }
        }
        // Explicit style edits, steep sites, malformed footprints and narrow plots
        // always use the original builder. Only a subset of houses is contemporary.
        if (!planes && detail && front && facade === 'house' && levels === 2 && H >= 5.7 && H <= 7.4 &&
            !b.minHeight && !Object.keys(style).length && b.seed % 3 === 1 && edges.length === 4 &&
            b.rings.length === 1 && hs.at(-1)-low < .32 && front.len >= 7.4 && front.len <= 13 &&
            edges.every((a,i)=>Math.abs(a.dx*edges[(i+1)%4].dx+a.dz*edges[(i+1)%4].dz)<.002)) {
          const depth=Math.abs(ringArea(outer))/front.len;
          const {nx,nz,dx,dz,len}=front, mx=(front.a[0]+front.b[0])/2,mz=(front.a[1]+front.b[1])/2;
          const ex=mx+nz*len/4,ez=mz-nx*len/4;
          if(depth>=5 && depth<=16 && standable(ex+nx*.82,ez+nz*.82,true)){
            const entry=courtyard({e:front,depth,H,base,low,b,batch:detail.get('stone'),fine,glaze,panes:shopPanes});
            (scene.simEntrances ||= []).push({building:index,x:ex+nx*.8,z:ez+nz*.8,facing:[nx,nz],main:true,width:1.3});
            lots.push({index,x:cx,z:cz,kind,recessed:true,entry:[entry[0],entry[2]],seed:b.seed,front:{x:mx,z:mz,nx,nz,dx,dz,len,y:base}});
            pad(ex,ez,dx,dz,1.2,.52);
            for(const t of [-.39,-.12,.425]){
              const px=mx+nz*len*t+nx*.62,pz=mz-nx*len*t+nz*.62;
              if(standable(px,pz))planters.push([px,pz,1.15]);
            }
            stats.courtyard++; builtCourt=true;return;
          }
        }
      }
      for (const e of edges) {
        const P = (t, y) => [e.a[0] + e.dx * t, y, e.a[1] + e.dz * t];
        // A house stands on its footing and is trimmed like one, on every side: the concrete footing with the vents of the crawl space and the drip
        // rail over it, the board that runs round at the upper floor, the corner boards; and on the sides and the back what every house has
        // fixed to it: the air conditioner's outdoor unit on its blocks with the pipe up the wall, the water heater with its pipes.
        if (facade === 'house' && e.len > 1.2) {
          const ke = (b.seed ^ (Math.round(e.a[0] * 13 + e.a[1] * 7) & 0xffff)) >>> 0, bx = (key, t, out, y, hx, hy, hz) => { const q = P(t, y); fine.box(key, q[0] + e.nx * out, q[1], q[2] + e.nz * out, e.dx, e.dz, hx, hy, hz, { bottom: true }); };
          bx('c|#a9a69d', e.len / 2, 0.018, base + 0.2, e.len / 2 + 0.018, 0.2, 0.02); bx('c|#7f7c75', e.len / 2, 0.03, base + 0.412, e.len / 2 + 0.03, 0.012, 0.03);
          for (let t = 0.9; t < e.len - 0.6; t += 1.8) { bx('c|#232527', t, 0.039, base + 0.2, 0.2, 0.05, 0.002); for (let k = 0; k < 4; k++) bx('c|#8f8c84', t - 0.15 + k * 0.1, 0.042, base + 0.2, 0.014, 0.05, 0.002); }
          if (levels >= 2 && H - g > 1.5) bx(`c|${shade(wall, -0.2)}`, e.len / 2, 0.02, base + g, e.len / 2 + 0.02, 0.065, 0.022);
          for (const t of [0.045, e.len - 0.045]) bx(`c|${shade(wall, -0.15)}`, t, 0.018, base + 0.42 + (H - 0.42) / 2, 0.045, (H - 0.42) / 2, 0.02);
          if (e !== front && e.len > 2.6) { const t = 0.7 + ((ke >>> 3) % 100) / 100 * (e.len - 1.4), q = P(t, 0), free = surface.classAt(q[0] + e.nx * 0.4, q[2] + e.nz * 0.4) === C.LOT;
            if (ke % 3 === 0 && free) {
              acUnit(q[0] + e.nx * 0.25, base, q[2] + e.nz * 0.25, e.nx, e.nz);
              { const rs = e.nz * e.dx - e.nx * e.dz > 0 ? 1 : -1, tp = t + rs * 0.47, up = Math.min(H - 0.5, g + 1.7); bx('c|#e3e0d6', tp, 0.04, base + 0.2 + (up - 0.2) / 2, 0.034, (up - 0.2) / 2, 0.028); bx('c|#e3e0d6', tp, 0.1, base + 0.2, 0.034, 0.034, 0.08); for (let y2 = 0.7; y2 < up; y2 += 0.8) bx('c|#c9c5ba', tp, 0.045, base + y2, 0.04, 0.012, 0.034); bx('c|#b9b5aa', tp, 0.05, base + up + 0.02, 0.055, 0.055, 0.03); }
              surface.solids.as('post').circle(q[0] + e.nx * 0.27, q[2] + e.nz * 0.27, 0.3, 0.7); }
            else if (ke % 3 === 1 && !b._heater) { b._heater = true;
              bx('c|#e9e7e0', t, 0.12, base + 1.25, 0.2, 0.32, 0.11); bx('c|#c9c7c0', t, 0.232, base + 1.12, 0.17, 0.004, 0.002); bx('c|#3a3d40', t, 0.232, base + 1.47, 0.12, 0.03, 0.002); bx('c|#8a8f92', t + 0.1, 0.232, base + 1.02, 0.05, 0.035, 0.002);
              for (const [o, col] of [[-0.12, '#b98a5a'], [-0.04, '#9a9ea0'], [0.04, '#9a9ea0'], [0.12, '#dcd8cd']]) bx(`c|${col}`, t + o, 0.06, base + 0.42 + 0.26, 0.012, 0.26, 0.012); }
          }
        }
        // A wall band, split so that light and shade can be painted on by height and by distance from the corners:
        // darker near the ground (splash-back and less sky light), lighter higher up, a shadow under the eaves, and a soft shadow in each corner.
        const eaveShade = shape !== 'flat' ? 0.8 : 0.93, toneY = y => { const u = (y - base) / Math.max(0.1, top - base); return (u < 0 ? 0.78 : u < 0.16 ? 0.8 + u / 0.16 * 0.13 : 0.93 + Math.min(1, (u - 0.16) / 0.84) * 0.07) * (y > top - 0.75 && y <= top + 0.01 ? eaveShade + (1 - eaveShade) * Math.min(1, (top - y) / 0.75) : 1); };
        const toneT = t => aged * (0.86 + 0.14 * Math.min(1, Math.min(t, e.len - t) / 0.55));
        const [bayU,bayV] = detail ? bayOffsets(b.seed, hash2(e.a[0],e.a[1])) : [0,0];
        const band = (matKey, t0, t1, y0, y1, u0, u1, v1, v0 = 0) => {
          if (detail && (matKey.startsWith('f|') || matKey.startsWith('mg|'))) {
            // Keep complete texture periods between pieces of the same wall.
            const column=bayU+4*Math.round((t0*bays/e.len-u0)/4);
            const row=bayV+(y1<=base+g+.001 ? 4*Math.ceil(levels/4) : 0);
            u0+=column; u1+=column; v0+=row; v1+=row;
          }
          const ts = [t0, ...[0.55, e.len - 0.55].filter(t => t > t0 + 0.05 && t < t1 - 0.05), t1], ys = [y0, ...[base + (top - base) * 0.16, top - 0.75].filter(y => y > y0 + 0.05 && y < y1 - 0.05), y1];
          for (let i = 0; i + 1 < ts.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
            const ta = ts[i], tb = ts[i + 1], ya = ys[j], yb = ys[j + 1], ua = u0 + (u1 - u0) * (ta - t0) / (t1 - t0), ub = u0 + (u1 - u0) * (tb - t0) / (t1 - t0), va = v0 + (v1 - v0) * (y1 - yb) / (y1 - y0), vb = v0 + (v1 - v0) * (y1 - ya) / (y1 - y0);
            batch.quad(matKey, P(ta, yb), P(tb, yb), P(tb, ya), P(ta, ya), [ua, va, ub, vb], [toneY(yb) * toneT(ta), toneY(yb) * toneT(tb), toneY(ya) * toneT(tb), toneY(ya) * toneT(ta)]);
          }
        };
        const bays = Math.max(1, Math.round(e.len / bay));
        // Not every wall is a grid of windows. The front has them; a wall that faces the building next door has none; other side and back walls
        // have a window here and there, or a column of small ones (a stair or the lavatories). Which it is depends on the wall, so no two buildings repeat.
        { const styled = ['shop', 'office', 'apartment', 'public', 'house', 'townhouse'].includes(facade), hw = hash2(Math.round(e.a[0] * 10) + b.seed % 97, Math.round(e.a[1] * 10)), mid = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
          const crowded = [1.2, 2.4, 3.6].some(d => { const x = mid[0] + e.nx * d, z = mid[1] + e.nz * d; return surface.classAt(x, z) === C.BUILDING && !pointInPolygon(x, z, b.rings); });
          const homely = facade === 'house' || facade === 'townhouse', isFrontWall = e === front && ringIndex === 0;
          // (a long wall of a large building that looks out on open ground — a street, a square, the tracks — is a front in all but name: an office block or
          //  a station building does not turn a blank side forty metres long to the town)
          const open = !crowded && !homely && e.len >= 12 && (b.height || 0) >= 11 && ![6, 12].some(d => surface.classAt(mid[0] + e.nx * d, mid[1] + e.nz * d) === C.BUILDING);
          const streetSide=detail && styled && !isFrontWall && !homely && !crowded && !open &&
            ringIndex===0 && levels>=2 && levels<=10 && facesStreet(e,surface);
          if(streetSide)stats.streetSides++;
          const mode = !styled || isFrontWall || ringIndex !== 0 || open || streetSide ? 'full' : crowded ? 'blank' : homely ? (hw % 10 < 3 ? 'sparse' : 'full') : hw % 10 < 2 ? 'blank' : hw % 10 < 6 ? 'sparse' : 'full';
          e.styled = styled; e.mode = mode;
          // Within a windowed wall the bays are not all alike either. Each wall follows one of several rhythms: a big window every third bay, a pair of narrow
          // ones at each end, big ones in the middle, a column of slit windows where the stair is, or a solid bay. (A column keeps its kind on every floor.)
          const rhythm = homely || ringIndex !== 0 ? 0 : (hw >>> 16) % 7, glassy = facade === 'office' || facade === 'tower';
          const full = (i, n) => {
            if (homely) { if (isFrontWall || ringIndex !== 0) return 'upper'; const hb = hash2(hw % 9973 + i * 37, 11) % 100; return hb < 24 ? 'blank' : hb < 38 ? 'small' : 'upper'; }   // a house: some bays of a side wall have no window, some a small one
            if (n < 3) return 'upper';
            if ((hw >>> 7) % 5 < 2 && n >= 5 && i === (hw >>> 10) % n) return glassy ? 'blank' : 'small';
            if (glassy) return rhythm === 2 && n >= 4 && i === (hw >>> 13) % n ? 'slit' : 'upper';
            if (rhythm === 1) return (i + (hw >>> 13)) % 3 === 0 ? 'wide' : 'upper';
            if (rhythm === 2) return i === 0 || i === n - 1 ? 'pair' : 'upper';
            if (rhythm === 3) return n >= 4 && i > 0 && i < n - 1 ? 'wide' : 'upper';
            if (rhythm === 4) return i === (hw >>> 13) % n ? 'slit' : 'upper';
            if (rhythm === 5) return (i + (hw >>> 13)) % 2 ? 'pair' : 'upper';
            return 'upper'; };
          if(!garage && profile && (profile==='aluminium'||profile==='pier') && !homely && styled &&
             !ringIndex && !crowded && mode==='full' && bays>=5 && bays<=26 && e.len>=12 &&
             (H-g)>=2.25*(levels-1) && (hw&3)!==0 && facade!=='apartment'){
            e.serviceBay=(hw&32)?1:bays-2;
          }
          e.bayKind = (i, n) => e.serviceBay===i?'blank':mode === 'blank' ? 'blank' : mode === 'full' ? full(i, n) : (i === (hw >>> 4) % n || (n >= 6 && i === (hw >>> 13) % n) ? (homely ? 'upper' : ['small', 'pair', 'small', 'slit'][(hw >>> 19) % 4]) : 'blank');
          // A side or back wall often has a plain steel door in it: the back way in, or the emergency exit. It needs open ground in front of it.
          e.doorBay = null;
          if (styled && !homely && !isFrontWall && ringIndex === 0 && bays >= 2 && (e.service!=null||(hw >>> 20) % 100 < 55)) { const d = e.service!=null?Math.min(bays-1,Math.max(0,Math.floor(e.service*bays/e.len))):(hw >>> 22) % bays, t = (d + 0.5) * e.len / bays, x = e.a[0] + e.dx * t + e.nx * 1.1, z = e.a[1] + e.dz * t + e.nz * 1.1, c = surface.classAt(x, z);
            if (c !== C.BUILDING && c !== C.WATER && !surface.railAt(x, z) && !surface.solids.hit(x, z, null, 0.4)){ e.doorBay = d; if(e.service!=null)stats.entries++; } } }
        // Two kinds of front are really cut into the wall, not drawn on it: a shop that stands open to the street (a room is built behind the opening),
        // and the front door of a house (the leaf stands back in a reveal).
        if (e === front && ringIndex === 0) { const fmx = (e.a[0] + e.b[0]) / 2, fmz = (e.a[1] + e.b[1]) / 2, fclear = surface.classAt(fmx + e.nx * 0.9, fmz + e.nz * 0.9) !== C.BUILDING;
          if (shopFront && tradeRow && tradeRow.cell != null && fclear && e.len > 3.6 && g > 2.4) { const d = [3.2, 2.7, 2.2, 1.8, 1.4].find(dd => [0.3, e.len / 2, e.len - 0.3].every(t => pointInPolygon(e.a[0] + e.dx * t - e.nx * (dd + 0.35), e.a[1] + e.dz * t - e.nz * (dd + 0.35), b.rings))); if (d) e.open = { d, a0: 0.14, a1: e.len - 0.14, yo: base + g - 0.46, glazed: !openFront }; }   // (glazed: the same room, seen through plate glass)
          if (detail && shopFront && e.open && e.styled && !podium) {
            const depth=entryDepth(e,tradeRow,b.seed,g);
            if(depth && hs[hs.length-1]-low < .45) e.entryDepth=depth;
          }
          if (!shopFront && facade === 'office' && fclear && e.len > 5 && g > 2.6) { const d = [3.4, 2.8, 2.2].find(dd => [0.5, e.len / 2, e.len - 0.5].every(t => pointInPolygon(e.a[0] + e.dx * t - e.nx * (dd + 0.35), e.a[1] + e.dz * t - e.nz * (dd + 0.35), b.rings))); if (d) e.open = { d, a0: 0.35, a1: e.len - 0.35, yo: base + g - 0.5, glazed: true, office: true }; }   // (an office block's lobby is built the same way)
          if (facade === 'house' && fclear) { const dw0 = Math.min(bay, e.len); e.recess = { hw: dw0 * 0.2, dh: g * 0.83, d: 0.15 }; } }
        band(podium ? 'c|#b1aca0' : plain, 0, e.len, low - 0.5, base, 0, 1, 1);                                      // plinth
        if(sacred){
          band('c|'+wall,0,e.len,base,top+parapet,0,1,1);
          if(!ringIndex)timberSide(sacred,e,base,H,e===front,batch,fine,b.seed);
          continue;
        }
        // Where a wall meets the ground it is never clean: rain splashes earth up it and damp darkens the foot. Every wall gets that band of grime
        // (the landmarks had it; ordinary houses stood on the ground like boxes set down on a table).
        if (e.len > 1.2) { const G2 = (t, y) => [e.a[0] + e.dx * t + e.nx * 0.012, y, e.a[1] + e.dz * t + e.nz * 0.012], hG = detail && !style.kind && !b.minHeight
            ? splashHeight(b,surface,e) : .85+((b.seed>>>5)%5)*.12;
          const u0g = ((b.seed >>> 3) % 7) / 7, cut = e.open ? [e.open.a0, e.open.a1] : e.recess ? [e.len / 2 - e.recess.hw - 0.02, e.len / 2 + e.recess.hw + 0.02] : null;
          // A stone skirting with a sloped cap at paved frontages.
          // Break it on either side of the actual door or shop opening.
          if(detail && !style.kind && !b.minHeight && e===front && ringIndex===0){
            const mid=e.len*.5;
            const [left,right]=cut||[mid-1,mid+1];
            for(const [a,b1] of [[.04,left-.05],[right+.05,e.len-.04]]){
              if(b1-a<.42)continue;
              const point=(t,d,h)=>[e.a[0]+e.dx*t+e.nx*d,base+h,e.a[1]+e.dz*t+e.nz*d];
              const [x,,z]=point((a+b1)/2,.55,0);
              if(![C.SIDEWALK,C.PLAZA,C.PROMENADE,C.FOOTPATH].includes(surface.classAt(x,z)))continue;
              if([a,b1].some(t=>{const [u,,v]=point(t,.06,0);return Math.abs(surface.heightAt(u,v)-base)>.09;}))continue;
              const key='c|#89847a', h=Math.min(.235,hG*.28);
              // Sloped coping with a folded drip, recessed mortar joints.
              const stone=b.fabric==='brick'?'c|#887565':b.fabric==='metal'?'c|#707779':key;
              const n=Math.max(1,Math.round((b1-a)/(b.fabric==='brick'?.62:1.22)));
              const face=(k,l,r,d0,h0,d1,h1,light)=>batch.quad(k,point(l,d0,h0),point(r,d0,h0),
                point(r,d1,h1),point(l,d1,h1),undefined,light);
              face('c|#48443e',a,b1,.041,-.11,.041,h);
              for(let j=0;j<n;j++){
                const l=a+j*(b1-a)/n+.005,r=a+(j+1)*(b1-a)/n-.005;
                const tone=.78+((b.seed+j*17)>>>0)%9*.013;
                face(stone,l,r,.068,-.11,.068,h-.016,[.32,.32,tone,tone]);
              }
              face(stone,a,b1,.086,h-.016,.086,h);
              face(stone,a,b1,.086,h,.008,h+.022);
              for(const t of [a,b1])batch.quad(stone,point(t,.008,-.11),point(t,.086,-.11),point(t,.086,h),point(t,.008,h+.022));
            }
          }
          for (const [ga, gb] of cut ? [[0, cut[0]], [cut[1], e.len]] : [[0, e.len]]) if (gb - ga > 0.05) batch.quad('d|ground', G2(ga, base + hG), G2(gb, base + hG), G2(gb, base - 0.05), G2(ga, base - 0.05), [u0g + ga / 3.1, 0, u0g + gb / 3.1, 1]); }
        // And where water leaves a building it leaves its mark: under the coping of a flat roof, and under every sill, the wall is streaked.
        const stained = !mirror && facade !== 'tower' && (b.seed >>> 7) % 4 !== 0, S3 = (t, y) => [e.a[0] + e.dx * t + e.nx * 0.016, y, e.a[1] + e.dz * t + e.nz * 0.016];
        if (stained && e.len > 1.6 && shape === 'flat' && H > 3.2) { const hR = Math.min(H * 0.4, 1.3 + ((b.seed >>> 10) % 4) * 0.35), uo = ((b.seed >>> 12) % 9) / 9; batch.quad('d|cope', S3(0, top), S3(e.len, top), S3(e.len, top - hR), S3(0, top - hR), [uo, 0, uo + e.len / 3.4, 1]); }
        const sideGround = facade === 'shop' || facade === 'office' ? 'upper' : 'ground';
        if (e === front && ringIndex === 0) {
          const doorWidth = Math.min(bay, e.len), t0 = (e.len - doorWidth) / 2, t1 = t0 + doorWidth, sideBays = Math.max(1, Math.round(t0 / bay));
          const frontKey = facade === 'shop' || facade === 'office' ? 'ground' : facade === 'apartment' ? 'upper' : sideGround;   // (the ground floor of a block of flats is flats too: the same windows as above, not a shop's glass)
          if (e.open) { const wk = `c|${shade(wall, -0.08)}`; band(wk, 0, e.open.a0, base, base + g, 0, 1, 1); band(wk, e.open.a1, e.len, base, base + g, 0, 1, 1); band(wk, e.open.a0, e.open.a1, e.open.yo, base + g, 0, 1, 1); }
          else {
          if (t0 > 0.3) { band(key(frontKey, true), 0, t0, base, base + g, 0, sideBays, 1); band(key(frontKey, true), t1, e.len, base, base + g, 0, sideBays, 1); }
          else if (t0 > 0) { band(plain, 0, t0, base, base + g, 0, 1, 1); band(plain, t1, e.len, base, base + g, 0, 1, 1); }
          if (e.recess) { const dk = key('door', true), c0 = e.len / 2 - e.recess.hw, c1 = e.len / 2 + e.recess.hw, yd = base + e.recess.dh, U = t => (t - t0) / (t1 - t0), vd = (base + g - yd) / g;   // the door bay with the doorway cut out of it
            band(dk, t0, c0, base, base + g, 0, U(c0), 1); band(dk, c1, t1, base, base + g, U(c1), 1, 1); band(dk, c0, c1, yd, base + g, U(c0), U(c1), vd); }
          else band(key('door', true), t0, t1, base, base + g, 0, 1, 1); }
        } else if (e.doorBay == null) band(key(e.mode === 'blank' ? 'blank' : sideGround, true), 0, e.len, base, base + g, 0, bays, 1);
        else { const gk = key(e.mode === 'blank' ? 'blank' : sideGround, true), d = e.doorBay, w = e.len / bays;
          if (d > 0) band(gk, 0, d * w, base, base + g, 0, d, 1); band(key('sdoor', true), d * w, (d + 1) * w, base, base + g, 0, 1, 1); if (d < bays - 1) band(gk, (d + 1) * w, e.len, base, base + g, 0, bays - 1 - d, 1); }
        if (H - g > 0.4) { let i0 = 0; for (let i = 1; i <= bays; i++) if (i === bays || e.bayKind(i, bays) !== e.bayKind(i0, bays)) { band(key(e.bayKind(i0, bays)), i0 * e.len / bays, i * e.len / bays, base + g, top, 0, i - i0, Math.max(1, levels - 1)); i0 = i; } }
        if (parapet) band(plain, 0, e.len, top, top + parapet, 0, 1, 1);
        // Cap joints have a raised lock and a turned-down drip edge.
        // Keep the entire installation within the existing coping depth.
        if(detail && parapet && !ringIndex && !style.kind && !mirror && !b.minHeight &&
           e.mode!=='blank' && e.len>5 && e.len<42 && H<19){
          const y=top+parapet, key='c|'+shade(wall,-.39);
          const pitch=2.35+((b.seed>>>9)%6)*.19;
          for(let t=pitch;t<e.len-.35;t+=pitch){
            const [x,,z]=P(t,y);
            fine.box(key,x+e.nx*.09,y+.068,z+e.nz*.09,e.dx,e.dz,.028,.012,.16);
            fine.box(key,x+e.nx*.241,y-.014,z+e.nz*.241,e.dx,e.dz,.028,.079,.009);
          }
        }
        // --- Solid parts: bands between floors, roof coping, sills and hoods on the front windows ---
        if (ringIndex !== 0 || e.len < 1.6) continue;
        const mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2, trim = `c|${shade(wall, -0.2)}`;
        const ledge = (y, hy, out, key = trim, t0 = 0, t1 = e.len) => fine.box(key, e.a[0] + e.dx * (t0 + t1) / 2 + e.nx * out * 0.5, y, e.a[1] + e.dz * (t0 + t1) / 2 + e.nz * out * 0.5, e.dx, e.dz, (t1 - t0) / 2 + (t0 === 0 && t1 === e.len ? out : 0), hy, out, { bottom: true });
        if(detail && (e===front||e.mode==='full') && !hall && !b.minHeight){
          const sign=e===front&&(shopFront||facade==='shop'||facade==='office');
          e.articulated=!garage&&elevation(batch,e,profile,b.seed,bays,levels-1,base+g,top,shade(wall,-.08),shade(wall,-.44),sign);
          if(e.articulated){
            const tally=surface.frontStats??={};
            tally[profile]=(tally[profile]||0)+1;
            stats.frames++;
          }else stats.frames+=facadeFrame(batch,e,facade,finish,b.seed,bays,levels,base+g,top,shade(wall,-.08),shade(wall,-.44),e===front&&(shopFront||facade==='shop'||facade==='office'));
        }
        if(garage&&detail&&levels>1&&e.len>3){
          const h=(H-g)/(levels-1);
          for(let j=1;j<levels;j++){
            const y=base+g+(j-1)*h;
            ledge(y+h*.53,h*.39,.135,'c|#303336');
            for(let k=0;k<6;k++)ledge(y+h*(.21+.13*k),.05,.195,'c|#838885');
          }
          for(let k=0;k<=bays;k++){
            const t=Math.min(e.len-.12,Math.max(.12,k*e.len/bays));
            ledge((base+g+top)/2,(H-g)/2,.23,'c|#989792',t-.115,t+.115);
          }
        }
        // A building of several floors shows how it stands: its columns come forward of the wall from the ground to the roof, each on a darker foot, and at
        // every floor a beam runs between them, so the wall is a frame with panels in it and not one flat sheet. (A glass curtain wall hides its frame.)
        if (!e.articulated && (facade === 'office' || facade === 'apartment') && levels >= 3 && e.len > 3 && !(facade === 'office' && (finish === 'curtain' || mirror))) {
          const conc = `c|${shade(wall, -0.07)}`, foot = `c|${shade(wall, -0.3)}`, pw = Math.min(0.5, 0.26 + levels * 0.02), po = 0.085, fh = (H - g) / Math.max(1, levels - 1), ts = [];
          if (e === front) { const half = Math.min(bay, e.len) / 2; for (let t = e.len / 2 - half; t > pw; t -= bay) ts.push(t); for (let t = e.len / 2 + half; t < e.len - pw; t += bay) ts.push(t); ts.push(pw / 2, e.len - pw / 2); }
          else for (let k = 0; k <= bays; k++) ts.push(Math.min(e.len - pw / 2, Math.max(pw / 2, k * e.len / bays)));
          for (const t of ts) { ledge((base + top) / 2, (top - base) / 2, po, conc, t - pw / 2, t + pw / 2); ledge(base + 0.3, 0.3, po + 0.025, foot, t - pw / 2 - 0.025, t + pw / 2 + 0.025); }
          for (let lv = 1; lv < levels; lv++) ledge(base + g + (lv - 1) * fh - 0.02, 0.17, po * 0.62, conc); ledge(top - 0.16, 0.16, po * 0.8, conc);
        }
        if (e.doorBay != null) {                                                                                  // the steel door, in the round
          const w = e.len / bays, tc = (e.doorBay + 0.5) * w, hw2 = w * 0.1875, dh = g * 0.78, metal = 'c|#c9cccd', frameK = `c|${shade(wall, -0.34)}`;
          ledge(base + dh / 2, dh / 2, 0.03, frameK, tc - hw2 - 0.05, tc - hw2); ledge(base + dh / 2, dh / 2, 0.03, frameK, tc + hw2, tc + hw2 + 0.05); ledge(base + dh + 0.025, 0.025, 0.035, frameK, tc - hw2 - 0.05, tc + hw2 + 0.05);
          ledge(base + 1.02, 0.012, 0.05, metal, tc + hw2 - 0.2, tc + hw2 - 0.07); ledge(base + 1.02, 0.03, 0.02, metal, tc + hw2 - 0.1, tc + hw2 - 0.07);           // lever handle and its plate
          for (const yy of [0.25, dh - 0.25]) ledge(base + yy, 0.05, 0.022, metal, tc - hw2 + 0.005, tc - hw2 + 0.03);                                                // hinges
          ledge(base + 0.04, 0.04, 0.32, 'c|#b3b0a7', tc - hw2 - 0.25, tc + hw2 + 0.25); pad(e.a[0] + e.dx * tc + e.nx * 0.16, e.a[1] + e.dz * tc + e.nz * 0.16, e.dx, e.dz, hw2 + 0.25, 0.18);                                                                              // a concrete step
          ledge(base + dh + 0.3, 0.035, 0.07, 'c|#3a3d40', tc - 0.07, tc + 0.07); ledge(base + dh + 0.255, 0.012, 0.06, 'c|#fff6d8', tc - 0.06, tc + 0.06);             // the lamp over it
          // Keep fittings on the solid strip beside the service door.
          e.serviceDoor={t:tc,half:hw2};
          let meterSide=0;
          if(detail && hw2>.29 && dh>1.65){
            const panel=(y,hy,half,out,k)=>ledge(base+y,hy,out,k,tc-half,tc+half);
            const steel=(b.seed>>>6)%2?'c|#5b6366':'c|#696d6a';
            panel((dh+.08)*.5,(dh-.08)*.5,hw2-.006,.012,steel);
            const lite=Math.min(.19,hw2*.43),cy=dh*.67,ry=Math.min(.29,dh*.113);
            panel(cy,ry,lite,.021,metal);
            panel(cy,ry-.019,lite-.019,.025,'c|#233743');
            panel(cy+ry*.58,.013,lite-.023,.028,'c|#52626b');
            for(let k=0;k<4;k++)panel(.235+.048*k,.012,hw2*.59,.026,'c|#20262a');
            panel(dh+.13,.025,hw2+.12,.225,frameK);
          }
          if(detail && !hasMeter && w*.5-hw2>.58 && !b.minHeight && g>2.25 && ((b.seed>>>4)%3!==0 || e.service!=null)){
            hasMeter=true;
            const sign=tc>e.len*.5?-1:1, pos=tc+sign*(hw2+.29);
            const plate=(y,hh,x,hw,out,key)=>ledge(base+y,hh,out,key,pos+x-hw,pos+x+hw);
            const shell=b.seed%2?'c|#b5b4ab':'c|#929792', dark='c|#464749';
            plate(1.35,.31,0,.19,.093,dark);
            plate(1.355,.298,0,.18,.108,shell);
            plate(1.669,.018,0,.205,.148,metal);
            plate(1.473,.067,0,.095,.114,dark);
            plate(1.476,.045,0,.076,.119,'c|#263136');
            plate(1.474,.016,0,.051,.124,'c|#a1ac95');
            for(let k=0;k<4;k++)plate(1.14+.033*k,.007,0,.117,.119,frameK);
            for(const x of [-.084,.084]){
              plate(.54,.516,x,.021,.052,metal);
              for(const y of [.21,.87,1.029])plate(y,.022,x,.039,.063,dark);
            }
            meterSide=sign;
            stats.utilityBoxes++;
          }
          if(detail && !b.minHeight && hw2>.29 && dh>1.65 && dh<3){
            serviceTrim(e,fine,base,tc,hw2,dh,w,b.seed,meterSide);
            stats.doorTrim++;
          }
          if ((b.seed >>> 3) % 2) { ledge(base + dh + 0.14, 0.055, 0.016, 'c|#2f9a55', tc - 0.17, tc + 0.17); ledge(base + dh + 0.14, 0.035, 0.018, 'c|#f4f4f1', tc - 0.05, tc + 0.03); ledge(base + dh + 0.14, 0.012, 0.019, 'c|#f4f4f1', tc + 0.06, tc + 0.13); }   // the green exit sign
          else if(!detail) { ledge(base + dh * 0.72, 0.05, 0.008, 'c|#f4f4f1', tc - 0.12, tc + 0.12); ledge(base + dh * 0.72, 0.012, 0.009, 'c|#3a3d40', tc - 0.09, tc + 0.09); }   // or a small plate on the door
        }
        // A window as a made thing: the room behind (a sharp picture: curtains, a blind, a lamp, a plant), a pane of real glass in front of it that
        // catches the sky, and an aluminium sash round it with its meeting stile — instead of a blurred patch of paint on the wall.
        const sashKey = `c|${['#d9dcdd', '#3a3d40', '#6b5a48', '#f1f0ea', '#2f3a40'][(b.seed >>> 5) % 5]}`;
        const windowUnit = (t0, t1, yTop, yBot, h, sort) => {
          const w = t1 - t0, hh = yTop - yBot; if (w < 0.25 || hh < 0.25) return;
          const cellNo = sort === 'office' ? [8, 8, 9, 9, 10, 10, 11, 15][(h >>> 8) % 8] : sort === 'small' ? [12, 12, 13, 15, 14][(h >>> 8) % 5] : [0, 0, 1, 1, 2, 2, 3, 4, 5, 6, 7, 14, 15, 3, 1, 0][(h >>> 8) % 16];
          const aspect = w / hh, cu = aspect < 1 ? Math.max(0.24, aspect / 2) : 0.5, cv = aspect > 1 ? Math.max(0.45, 1 / aspect) : 1, col = cellNo % 4, row = cellNo >> 2, m = 0.004;
          const uv = [(col + 0.5 - cu) / 4 + m, (row + cv) / 4 - m, (col + 0.5 + cu) / 4 - m, row / 4 + m];
          const at = (t, out, y) => [e.a[0] + e.dx * t + e.nx * out, y, e.a[1] + e.dz * t + e.nz * out], n = [e.nx, 0, e.nz];
          const lit = (h >>> 16) % 100 < (sort === 'office' ? 34 : sort === 'small' ? 22 : 50);
          if(lit && detail && !b.minHeight && yBot-base<1.65 && hh>.65)
            sillLights.push([at((t0+t1)*.5,0,yBot),n,w,hh,sort==='office']);
          (lit ? roomsLit : roomsDark).quad(at(t0, 0.012, yBot), at(t1, 0.012, yBot), at(t1, 0.012, yTop), at(t0, 0.012, yTop), uv, n);
          panes.quad(at(t0, 0.04, yBot), at(t1, 0.04, yBot), at(t1, 0.04, yTop), at(t0, 0.04, yTop), [0, 0, 1, 1], n);
          const streetWindow=detail && yBot<base+g && !mirror && w>.9 && w<3 && hh>1 && hh<2.8 &&
            (facade==='office'||facade==='apartment'||facade==='shop');
          const o = streetWindow ? .079 : .036, mid = (yTop + yBot) / 2;
          if(streetWindow){
            const casing='c|'+shade(wall,-.18);
            for(const t of [t0-.037,t1+.037])ledge(mid,hh/2,.105,casing,t-.036,t+.036);
            ledge(yTop+.051,.043,.128,casing,t0-.076,t1+.076);
            // Project a metal drip cap beyond the head trim. The folded
            // outer lip stands clear of the reveal and casts a narrow shadow.
            if(!b.minHeight && !e.open && t0>.12 && t1<e.len-.12 && yTop+.13<base+g){
              const k='c|'+shade(wall,facade==='office'?-.42:-.29);
              // The head projects 192 mm. Leave a clear soffit between
              // it and the bent drip edge, with a deeper hood on wide bays.
              const projection=.242+.046*Math.min(1,w-0.9);
              const cap=at((t0+t1)*.5,projection*.5,yTop+.103);
              fine.box(k,...cap,e.dx,e.dz,w*.5+.09,.009,projection*.5,{bottom:true});
              const lip=at((t0+t1)*.5,projection-.009,yTop+.074);
              fine.box(k,...lip,e.dx,e.dz,w*.5+.09,.020,.009,{bottom:true});
            }
            ledge(yBot-.053,.044,.137,trim,t0-.079,t1+.079);
            ledge(yBot-.018,.013,.153,sashKey,t0-.086,t1+.086);
            // A shallow bracket tray on an existing sill. Its outer edge
            // stays within the player clearance and off the ground.
            if((facade==='shop'||facade==='apartment') && !b.minHeight && !e.open &&
               yBot-base>.47 && w>1.3 && (h>>>5)%5===0){
              const length=Math.min(1.38,w-.24),start=t0+.12+(w-.24-length)*((h>>>8)%4)/3;
              const box=(key,t,d,y,rx,ry,rz)=>{
                const q=at(t,d,y);
                fine.box(key,q[0],q[1],q[2],e.dx,e.dz,rx,ry,rz,{bottom:true});
              };
              const outer=.332,sill=yBot-.029;
              for(const t of [start+.14,start+length-.14]){
                box('c|#414747',t,.169,sill-.062,.017,.064,.041);
                box('c|#414747',t,.225,sill-.012,.017,.014,.092);
              }
              stats.sillPlants+=flowerRail(at,box,fine,start,length,outer,sill,h);
            }
          }
          if(detail && yBot>base+g && yBot<base+27 && w>1 && hh>1 && !mirror &&
             (facade==='shop'||facade==='apartment'||facade==='public') && e.mode!=='blank'){
            const lip=.105+.035*((b.seed>>>7)%4);
            const reveal='c|'+shade(wall,-.22);
            for(const t of [t0-.036,t1+.036])ledge(mid,hh*.5,lip,reveal,t-.032,t+.032);
            ledge(yTop+.05,.05,lip+.052,trim,t0-.08,t1+.08);
            ledge(yBot-.04,.034,lip+.02,sashKey,t0-.084,t1+.084);
          }
          if (detail && sort === 'office' && e === front && finish !== 'curtain' && !mirror && hh > 1.05 && yBot > base+g && yBot < base+20 && w > .75) {
            // Shadow line and folded projecting sunshade, sized for each bay.
            const reach = (b.seed >>> 4)%3===0 ? .38 : .225;
            ledge(yTop+.045,.044,reach,trim,t0-.03,t1+.03);
            ledge(yTop-.005,.012,reach+.017,'c|#575955',t0-.03,t1+.03);
            ledge(yBot-.038,.035,.115,sashKey,t0-.035,t1+.035);
            for(const t of [t0,t1]) ledge(mid,hh/2,.108,trim,t-.032,t+.032);
            stats.sunFins+=sunFins(b.seed,e.nx,t0,t1,yTop,yBot,ledge);
            stats.officeShades++;
          }
          if (!streetWindow && sort !== 'office') {   // The window sits in the wall, not on it: a casing stands out round it deeper than the sash, so the glass lies back in a reveal; a sill board runs under it past both jambs, with its drip; a head over it
            const c2 = 0.075, cw = 0.045, ck = facade === 'house' || facade === 'townhouse' ? trim : sashKey;
            ledge(mid, hh / 2 + cw, c2, ck, t0 - cw, t0); ledge(mid, hh / 2 + cw, c2, ck, t1, t1 + cw); ledge(yTop + cw / 2, cw / 2, c2, ck, t0 - cw, t1 + cw); ledge(yTop + cw + 0.012, 0.012, c2 + 0.02, ck, t0 - cw - 0.02, t1 + cw + 0.02);
            ledge(yBot - 0.022, 0.022, c2 + 0.035, ck, t0 - cw - 0.03, t1 + cw + 0.03); ledge(yBot - 0.056, 0.014, c2 + 0.015, `c|${shade(wall, -0.3)}`, t0 - cw, t1 + cw); }
          ledge(yTop - 0.018, 0.018, o, sashKey, t0, t1); ledge(yBot + 0.022, 0.022, o, sashKey, t0, t1); ledge(mid, hh / 2, o, sashKey, t0, t0 + 0.034); ledge(mid, hh / 2, o, sashKey, t1 - 0.034, t1);
          if (sort === 'office' && w > 2.2) { for (let k = 1, nM = Math.round(w / 1.15); k < nM; k++) ledge(mid, hh / 2, o, sashKey, t0 + w * k / nM - 0.02, t0 + w * k / nM + 0.02); }
          else if (w > 0.75) { ledge(mid, hh / 2, o * 0.8, sashKey, t0 + w / 2 - 0.024, t0 + w / 2 + 0.024); if (w > 2.0) for (const f of [0.25, 0.75]) ledge(mid, hh / 2, o * 0.6, sashKey, t0 + w * f - 0.012, t0 + w * f + 0.012); }
          if (hh > 1.75 && sort === 'office') ledge(yBot + hh * 0.3, 0.018, o, sashKey, t0, t1);
        };
        // A shop front: the shop itself seen through the plate glass (shelves, goods, counter, lamps), the glass, and the dark frame with its mullion
        const shopUnit = (t0, t1, yTop, yBot, cellNo, door = false) => {
          const w = t1 - t0, hh = yTop - yBot; if (w < 0.4 || hh < 0.6) return;
          const aspect = w / hh, cu = aspect < 1 ? Math.max(0.3, aspect / 2) : 0.5, cv = aspect > 1 ? Math.max(0.6, 1 / aspect) : 1, col = cellNo % 4, row = cellNo >> 2, m = 0.004;
          const uv = [(col + 0.5 - cu) / 4 + m, (row + 1) / 5 - m, (col + 0.5 + cu) / 4 - m, (row + 1 - cv) / 5 + m];   // (the shop atlas is four pictures across and five down)
          const at = (t, out, y) => [e.a[0] + e.dx * t + e.nx * out, y, e.a[1] + e.dz * t + e.nz * out], n = [e.nx, 0, e.nz];
          if (e.open && !e.open.glazed) return;                                            // (an open front has no glass, no frame and no picture: the room behind it is built)
          if(detail && !b.minHeight && yBot-base<1.65 && !e.open)
            sillLights.push([at((t0+t1)*.5,0,yBot),n,w,hh,facade==='office']);
          if (!e.open) shopRooms.quad(at(t0, 0.012, yBot), at(t1, 0.012, yBot), at(t1, 0.012, yTop), at(t0, 0.012, yTop), uv, n);
          (e.open ? shopPanes : panes).quad(at(t0, 0.035, yBot), at(t1, 0.035, yBot), at(t1, 0.035, yTop), at(t0, 0.035, yTop), [0, 0, 1, 1], n);
          const o = 0.034, mid = (yTop + yBot) / 2, fk = 'c|#2f3336';
          ledge(yTop - 0.03, 0.03, o, fk, t0, t1); ledge(mid, hh / 2, o, fk, t0, t0 + 0.05); ledge(mid, hh / 2, o, fk, t1 - 0.05, t1); ledge(mid, hh / 2, o * 0.9, fk, t0 + w / 2 - 0.028, t0 + w / 2 + 0.028);
          if (!door) { ledge(yBot + 0.035, 0.035, o, fk, t0, t1); if (hh > 2.0) ledge(yTop - hh * 0.2, 0.02, o * 0.8, fk, t0, t1); }
        };
        const shopCell = mapped ? mapped.cell : facade === 'office' ? 7 : tradeRow?.cell ?? ((b.seed >>> 3) % 5 === 0 ? 6 : (b.seed >>> 8) % 6);
        // the glazing of one ground-floor bay (s0 = where the bay starts along the wall, bw = its width, k = which bay of its row)
        const groundBay = (s0, bw, k, storefront) => {
          const y = f => base + g - f * g, hk = hash2(Math.round(e.a[0] * 5) + k * 37 + Math.round(s0 * 3), Math.round(e.a[1] * 5) + b.seed % 97);
          if (storefront) return shopUnit(s0 + bw * 8 / 128, s0 + bw * 120 / 128, y(24 / 128), y(116 / 128), shopCell);
          if (facade === 'house') { const hv = HOUSE_WINDOWS.ground[k % 2]; return windowUnit(s0 + bw * hv.x / 128, s0 + bw * (hv.x + hv.w) / 128, y(hv.y / 128), y((hv.y + hv.h) / 128), hk, hv.w < 40 ? 'small' : 'home'); }
          if (facade === 'apartment') return windowUnit(s0 + bw * 22 / 128, s0 + bw * 106 / 128, y(26 / 128), y(104 / 128), hk, 'home');
          if (facade === 'shop' || facade === 'office') for (const r of facade === 'office' ? OFFICE_RECTS[finish] || [] : [[0.17, 0.83, 0.27, 0.69]]) windowUnit(s0 + bw * r[0], s0 + bw * r[1], y(r[2]), y(r[3]), hk + Math.round(r[0] * 100), 'office');
        };
        if (e.styled) {
          if (e === front && ringIndex === 0 && e.open?.office) { const n = Math.max(3, Math.round((e.open.a1 - e.open.a0) / 1.7)) | 1, pw = (e.open.a1 - e.open.a0) / n;   // the lobby's wall of glass: an odd number of lights, the doors in the middle one, on a low stone kerb
            for (let i = 0; i < n; i++) shopUnit(e.open.a0 + i * pw + 0.01, e.open.a0 + (i + 1) * pw - 0.01, e.open.yo, base + (i === (n - 1) / 2 ? 0.03 : 0.16), 7, i === (n - 1) / 2);
            for (let i = 0; i < n; i++) if (i !== (n - 1) / 2) ledge(base + 0.08, 0.08, 0.05, `c|${shade(wall, -0.3)}`, e.open.a0 + i * pw, e.open.a0 + (i + 1) * pw); }
          else if (e === front && ringIndex === 0 && e.open?.glazed) { const md = e.len / 2, dH = Math.min(0.98, e.len / 2 - 0.5);   // plate glass between the posts: a window each side over its low wall, the glass doors in the middle
            shopUnit(e.open.a0, md - dH - 0.045, e.open.yo, base + 0.58, shopCell); if (!e.entryDepth && tradeRow.face !== 'brush') shopUnit(md - dH + 0.045, md + dH - 0.045, e.open.yo, base + 0.03, shopCell, true); shopUnit(md + dH + 0.045, e.open.a1, e.open.yo, base + 0.58, shopCell); }
          else if (e === front && ringIndex === 0) { const doorWidth = Math.min(bay, e.len), f0 = (e.len - doorWidth) / 2, sideBays = Math.max(1, Math.round(f0 / bay)), store = shopFront || facade === 'office';
            if (f0 > 0.3) for (const start of [0, f0 + doorWidth]) for (let k = 0; k < sideBays; k++) groundBay(start + k * f0 / sideBays, f0 / sideBays, k, store);
            if (store) shopUnit(f0 + doorWidth * 8 / 128, f0 + doorWidth * 120 / 128, base + g - g * 24 / 128, base + 0.02, shopCell, true);
            else if (facade === 'apartment') shopUnit(f0 + doorWidth * 24 / 128, f0 + doorWidth * 104 / 128, base + g - g * 22 / 128, base + 0.02, 7, true); }
          else if (e.mode !== 'blank') for (let i = 0; i < bays; i++) if (i !== e.doorBay && facade !== 'house') groundBay(i * e.len / bays, e.len / bays, i, false);
        }
        // A town house's front is woodwork, so it is built of wood: a lattice of upright bars standing proud of the dark opening behind, tied by rails,
        // on a stone base; at the door a sliding lattice door under a shop curtain hung in panels from a pole.
        if (facade === 'townhouse' && e.styled) {
          const woodK = `c|${shade(wall, 0.1)}`, deepK = `c|${shade(wall, -0.38)}`, y = f => base + g - f * g;
          const lattice = (s0, bw) => { const t0 = s0 + bw * 8 / 128, t1 = s0 + bw * 120 / 128, yT = y(16 / 128), yB = y(100 / 128), n = Math.max(6, Math.round((t1 - t0) / 0.085));
            for (let k = 0; k <= n; k++) { const t = t0 + (t1 - t0) * k / n; ledge((yT + yB) / 2, (yT - yB) / 2, 0.05, woodK, t - 0.014, t + 0.014); }
            ledge(yT + 0.03, 0.035, 0.07, deepK, t0 - 0.04, t1 + 0.04); ledge(yB - 0.03, 0.035, 0.07, deepK, t0 - 0.04, t1 + 0.04); ledge((yT + yB) / 2, 0.02, 0.06, deepK, t0, t1); ledge(yT - (yT - yB) * 0.22, 0.014, 0.058, deepK, t0, t1);
            for (const t of [t0 - 0.03, t1 + 0.03]) ledge((yT + yB) / 2, (yT - yB) / 2 + 0.06, 0.07, deepK, t - 0.03, t + 0.03);
            ledge(base + (yB - 0.065 - base) / 2, (yB - 0.065 - base) / 2, 0.05, 'c|#8f8a80', t0 - 0.06, t1 + 0.06); };                                              // the stone base
          if (e === front && ringIndex === 0) { const doorWidth = Math.min(bay, e.len), f0 = (e.len - doorWidth) / 2, sideBays = Math.max(1, Math.round(f0 / bay));
            if (f0 > 0.3) for (const start of [0, f0 + doorWidth]) for (let k = 0; k < sideBays; k++) lattice(start + k * f0 / sideBays, f0 / sideBays);
            const d0 = f0 + doorWidth * 22 / 128, d1 = f0 + doorWidth * 106 / 128, dT = y(14 / 128), nB = Math.max(5, Math.round((d1 - d0) / 0.1)), cloth = ['#27406b', '#7b2f2a', '#3a5a45', '#e9e2cf', '#1f2a33'][(b.seed >>> 13) % 5], mark = cloth === '#e9e2cf' ? '#27406b' : '#f1eee4';
            for (let k = 0; k <= nB; k++) { const t = d0 + (d1 - d0) * k / nB; ledge((dT + base) / 2, (dT - base) / 2, 0.035, woodK, t - 0.012, t + 0.012); }
            ledge((dT + base) / 2, (dT - base) / 2, 0.045, deepK, (d0 + d1) / 2 - 0.03, (d0 + d1) / 2 + 0.03); ledge(base + 0.9, 0.02, 0.045, deepK, d0, d1); ledge(base + 0.05, 0.05, 0.05, deepK, d0, d1);
            for (const t of [d0 - 0.04, d1 + 0.04]) ledge((dT + base) / 2 + 0.04, (dT - base) / 2 + 0.04, 0.08, deepK, t - 0.04, t + 0.04); ledge(dT + 0.05, 0.05, 0.09, deepK, d0 - 0.08, d1 + 0.08);
            const at = (t, out, yy) => [e.a[0] + e.dx * t + e.nx * out, yy, e.a[1] + e.dz * t + e.nz * out];
            { const q = at((d0 + d1) / 2, 0.13, dT - 0.02); fine.box('c|#5a4636', q[0], q[1], q[2], e.dx, e.dz, (d1 - d0) / 2 + 0.1, 0.014, 0.014); }
            if (tradeWord) {                                                                                                            // the curtain with the trade written across it, in panels that hang a little apart
              const nkey = `no|${tradeWord}|${cloth}|${mark}|${tradeFace}`, n = Math.max(3, Math.min(5, [...tradeWord].length + 1)), flipU = e.nx * e.dz - e.nz * e.dx > 0, U = u => (flipU ? 1 - u : u), W3 = d1 - d0, drop = 0.6, bnd = 0.24, kk = b.seed >>> 4, o3 = 0.13;
              batch.quad(nkey, at(d0, o3, dT - 0.03), at(d1, o3, dT - 0.03), at(d1, o3, dT - 0.03 - drop * bnd), at(d0, o3, dT - 0.03 - drop * bnd), [U(0), 0, U(1), bnd]);
              for (let i = 0; i < n; i++) { const a0 = i / n, a1 = (i + 1) / n, gap = 0.012, sway = (((kk >>> (i * 3)) & 7) - 3.5) * 0.012, lift = ((kk >>> (i * 2 + 5)) & 3) * 0.006;
                batch.quad(nkey, at(d0 + W3 * a0 + (i ? gap : 0), o3, dT - 0.03 - drop * bnd), at(d0 + W3 * a1 - (i < n - 1 ? gap : 0), o3, dT - 0.03 - drop * bnd), at(d0 + W3 * a1 - (i < n - 1 ? gap : 0), o3 + sway, dT - 0.03 - drop + lift), at(d0 + W3 * a0 + (i ? gap : 0), o3 + sway, dT - 0.03 - drop + lift), [U(a0), bnd, U(a1), 1]); }
            } else
            for (let k = 0; k < 3; k++) { const w3 = (d1 - d0) / 3, tc3 = d0 + (k + 0.5) * w3, len = 0.52 + ((b.seed >>> (k + 3)) % 3) * 0.02, q = at(tc3, 0.13, dT - 0.03 - len / 2);
              fine.box(`c|${cloth}`, q[0], q[1], q[2], e.dx, e.dz, w3 / 2 - 0.012, len / 2, 0.005); const m = at(tc3, 0.137, dT - 0.03 - len * 0.55); fine.box(`c|${mark}`, m[0], m[1], m[2], e.dx, e.dz, 0.07, 0.07, 0.002);
              for (const sgn of [-1, 1]) { const l = at(tc3 + sgn * w3 * 0.3, 0.13, dT - 0.018); fine.box(`c|${cloth}`, l[0], l[1], l[2], e.dx, e.dz, 0.02, 0.016, 0.006); } }
          }
        }
        if (H - g > 0.4 && !spec.pent && facade !== 'tower') ledge(base + g, 0.07, 0.09);
        if (parapet) ledge(top + parapet, 0.06, 0.16, `c|${shade(wall, -0.3)}`);
        const win = FRONT_WINDOWS[facade];
        // Every window on every wall stands in a real surround (sill, jambs, head), so that up close it casts a shadow and is not just a picture on a flat wall.
        // The front windows also keep their deeper sills and hoods.
        // A one-storey house has no upper bays but still needs its ground
        // window frames. Only treat exposed sides; never open a party wall.
        const lowSide = detail && facade==='house' && H-g<=.4 && g>=2.35 &&
          e!==front && e.mode!=='blank' && bays<=12 && e.len/bays>=1.65 &&
          !b.minHeight && !b.inPark && !style.kind && !b.roofPlanes;
        if (win && (H - g > 0.4 || lowSide)) {
          const floors = Math.max(1, levels - 1), floorH = (H - g) / floors, bayW = e.len / bays, sillKey = `c|${win[4] || '#e4e2dc'}`, isFront = e === front, surround = `c|${shade(wall, dark ? 0.22 : -0.16)}`;
          const around = (t0, t1, yTop, ySill) => { ledge((yTop + ySill) / 2, (yTop - ySill) / 2, 0.045, surround, t0 - 0.045, t0); ledge((yTop + ySill) / 2, (yTop - ySill) / 2, 0.045, surround, t1, t1 + 0.045); ledge(yTop + 0.022, 0.024, 0.055, surround, t0 - 0.06, t1 + 0.06); };
          if (!lowSide && bays * floors <= (isFront ? 48 : 30)) for (let lv = 0; lv < floors; lv++) for (let i = 0; i < bays; i++) {
            if (e.bayKind(i, bays) !== 'upper') continue;
            const hv = facade === 'house' ? HOUSE_WINDOWS.upper[(i % 2) + 2 * (lv % 2)] : null, wr = hv ? [hv.x / 128, (hv.x + hv.w) / 128, hv.y / 128, (hv.y + hv.h) / 128] : win;   // houses have a different window in each bay
            const t0 = (i + wr[0]) * bayW, t1 = (i + wr[1]) * bayW, yTop = top - lv * floorH - wr[2] * floorH, ySill = top - lv * floorH - wr[3] * floorH;
            ledge(ySill - 0.03, 0.035, isFront ? 0.085 : 0.07, sillKey, t0 - 0.06, t1 + 0.06);
            if (stained && facade !== 'house' && facade !== 'townhouse') { const hS = Math.min(0.85, floorH * 0.3), uo = ((i * 5 + lv * 3 + (b.seed >>> 14)) % 11) / 11; batch.quad('d|sill', S3(t0 - 0.08, ySill - 0.065), S3(t1 + 0.08, ySill - 0.065), S3(t1 + 0.08, ySill - 0.065 - hS), S3(t0 - 0.08, ySill - 0.065 - hS), [uo, 0, uo + (t1 - t0 + 0.16) / 3.4, 1]); }
            if (facade !== 'apartment') around(t0, t1, yTop, ySill);
            if (isFront && win[5]) ledge(yTop + 0.07, 0.03, win[5], win[5] > 0.2 ? `c|${shade(roofColor, -0.1)}` : trim, t0 - 0.1, t1 + 0.1);
            if (facade === 'house') {   // What a house's window carries: a little metal hood on two brackets to throw the rain off; beside a wide one the case its storm shutters slide into; over a small one a grille of bars.
              const kw = (b.seed >>> 3) + i * 7 + lv * 13, metal = `c|${['#4a4d50', '#d5d8d9', '#5a4636', '#3a3d40'][(b.seed >>> 5) % 4]}`, wide = t1 - t0, hgt = yTop - ySill;
              if (false && isFront && wide > 1.15 && hgt > 0.8 && kw % 3 === 0) {   // (switched off: its glass came out as a flat blue panel; to be rebuilt with real panes)   // a bay window: the window built out from the wall on a shelf with brackets, glazed cheeks, its own little roof
                const d = 0.2, fr = `c|${['#f1efe9', '#3a3d40', '#5a4636', '#d5d8d9'][(b.seed >>> 5) % 4]}`, gl = 'c|#2c3a44', front = d * 1.5 + 0.004, ym = (yTop + ySill) / 2, at = (t, o, y, hx, hy, hz, key) => fine.box(key, e.a[0] + e.dx * t + e.nx * o, y, e.a[1] + e.dz * t + e.nz * o, e.dx, e.dz, hx, hy, hz, { bottom: true });
                ledge(ySill - 0.07, 0.05, d + 0.02, fr, t0 - 0.1, t1 + 0.1); ledge(yTop + 0.1, 0.035, d + 0.05, `c|${shade(roofColor, -0.2)}`, t0 - 0.14, t1 + 0.14); ledge(yTop + 0.05, 0.03, d + 0.02, fr, t0 - 0.1, t1 + 0.1);
                for (const t of [t0 - 0.07, t1 + 0.07]) { ledge(ym, hgt / 2 + 0.02, d, gl, t - 0.012, t + 0.012); ledge(ym, hgt / 2 + 0.02, d + 0.006, fr, t - 0.03, t - 0.02 + 0.0); at(t, front, ym, 0.03, hgt / 2 + 0.02, 0.03, fr); at(t, d * 0.75, ySill - 0.19, 0.025, 0.07, d * 0.6, fr); }
                at((t0 + t1) / 2, front, ym, wide / 2 + 0.07, hgt / 2, 0.006, gl); for (const yy of [ySill + 0.02, yTop - 0.02, ym]) at((t0 + t1) / 2, front + 0.008, yy, wide / 2 + 0.07, yy === ym ? 0.012 : 0.025, 0.01, fr); for (let k = 1; k < 3; k++) at(t0 + wide * k / 3, front + 0.008, ym, 0.014, hgt / 2, 0.01, fr);
                at((t0 + t1) / 2, front + 0.008, yTop - hgt * 0.16, wide / 2 + 0.06, hgt * 0.14, 0.001, 'c|#6f8aa0');                                                         // the curtain behind the glass
              } else {
                ledge(yTop + 0.105, 0.012, 0.11, metal, t0 - 0.09, t1 + 0.09); ledge(yTop + 0.085, 0.022, 0.012, metal, t0 - 0.09, t1 + 0.09); for (const t of [t0 - 0.05, t1 + 0.05]) ledge(yTop + 0.075, 0.03, 0.07, metal, t - 0.008, t + 0.008);
                if (wide > 1.25 && hgt > 0.9) { const sd = kw & 1, a0 = sd ? t1 + 0.05 : t0 - 0.05 - Math.min(0.62, wide * 0.42), a1 = sd ? t1 + 0.05 + Math.min(0.62, wide * 0.42) : t0 - 0.05;
                  if (a0 > 0.1 && a1 < e.len - 0.1) { ledge((yTop + ySill) / 2, hgt / 2 + 0.03, 0.045, metal, a0, a1); for (let k = 1; k < 5; k++) ledge((yTop + ySill) / 2, hgt / 2, 0.047, `c|${shade(['#4a4d50', '#d5d8d9', '#5a4636', '#3a3d40'][(b.seed >>> 5) % 4], -0.18)}`, a0 + (a1 - a0) * k / 5 - 0.004, a0 + (a1 - a0) * k / 5 + 0.004); } }
                else if (wide < 1.0) { for (const yy of [ySill + 0.06, yTop - 0.06]) ledge(yy, 0.012, 0.05, metal, t0 - 0.02, t1 + 0.02); for (let k = 0, n = Math.max(3, Math.round(wide / 0.1)); k <= n; k++) { const t = t0 + wide * k / n; fine.box(metal, e.a[0] + e.dx * t + e.nx * 0.085, (yTop + ySill) / 2, e.a[1] + e.dz * t + e.nz * 0.085, e.dx, e.dz, 0.007, hgt / 2 - 0.05, 0.007); } }
              }
            }
          }
          if (facade === 'house' && !isFront && e.mode !== 'blank' && bays <= 12) for (let i = 0; i < bays; i++) {                                   // ground-floor windows on the side and back walls of a house
            const hv = HOUSE_WINDOWS.ground[i % 2], t0 = (i + hv.x / 128) * bayW, t1 = (i + (hv.x + hv.w) / 128) * bayW, yTop = base + g - hv.y / 128 * g, ySill = base + g - (hv.y + hv.h) / 128 * g;
            if(lowSide){
              if(i===e.doorBay || t1-t0<.38 || ySill<base+.12)continue;
              const mid=(t0+t1)/2;
              if([t0,mid,t1].some(t=>surface.classAt(e.a[0]+e.dx*t+.55*e.nx,e.a[1]+e.dz*t+.55*e.nz)===C.BUILDING))continue;
              // Recess the glazing behind a projecting surround and a
              // capped head. The drip edge sits below the outer sill.
              for(const t of [t0-.035,t1+.035])ledge((yTop+ySill)/2,(yTop-ySill)/2,.115,surround,t-.035,t+.035);
              ledge(yTop+.044,.044,.148,surround,t0-.075,t1+.075);
              ledge(ySill-.037,.037,.148,sillKey,t0-.08,t1+.08);
              const q=P(mid,ySill-.078);
              fine.box(trim,q[0]+.135*e.nx,ySill-.078,q[2]+.135*e.nz,e.dx,e.dz,(t1-t0)/2+.08,.012,.012,{bottom:true});
              // Light pressed-metal hood, returned lip and two wall shoes.
              // Only above head clearance. No new supports on the pavement.
              const seed=hash2(i,b.seed),width=t1-t0;
              const at=(t,d,y)=>[e.a[0]+e.dx*t+e.nx*d,y,e.a[1]+e.dz*t+e.nz*d];
              const fit=(key,t,d,y,a,b,c)=>fine.box(key,...at(t,d,y),e.dx,e.dz,a,b,c,{bottom:true});
              const metal=(b.seed&4)?'c|#53585a':'c|#786f63';
              if(yTop-base>2.02 && yTop+.22<top && width>1 && (seed%4)!==0){
                const out=.32+(b.seed%3)*.045,half=width/2+.11;
                const y=yTop+.12;
                fit(metal,mid,.05,y+.035,half,.056,.025);
                const sheet=fine.target(metal,q[0],q[2]);
                const a=at(mid-half,.05,y+.06),c=at(mid+half,out,y);
                const l=at(mid-half,out,y),r=at(mid+half,.05,y+.06);
                sheet.quad('fine',a,r,c,l);sheet.quad('fine',l,c,r,a);
                fit(metal,mid,out,y-.018,half,.021,.012);
                for(const t of [t0+.08,t1-.08]){
                  fit(metal,t,.172,y-.044,.019,.094,.03);
                  fit(metal,t,(out+.17)/2,y-.027,.019,.015,(out-.17)/2);
                }
              }
              if(width>1.05 && ySill-base>.65 && (seed>>>7)%3===0){
                const len=Math.min(1.25,width-.1),y=ySill-.012;
                for(const t of [mid-len*.35,mid+len*.35]){
                  fit(metal,t,.14,y-.064,.015,.061,.076);
                  fit(metal,t,.255,y-.007,.015,.014,.081);
                }
                stats.sillPlants+=flowerRail(at,fit,fine,mid-len/2,len,.338,y,seed);
              }
              windowUnit(t0,t1,yTop,ySill,hash2(i,b.seed),hv.w<40?'small':'home');
              continue;
            }
            around(t0, t1, yTop, ySill); if (hv.h < 70) ledge(ySill - 0.03, 0.035, 0.07, sillKey, t0 - 0.06, t1 + 0.06); if (i !== e.doorBay) windowUnit(t0, t1, yTop, ySill, hash2(Math.round(e.a[0] * 5) + i * 37, Math.round(e.a[1] * 5) + b.seed % 97), hv.w < 40 ? 'small' : 'home');
          }
        }
        // Behind the glass every room is different: a blind drawn part of the way, curtains closed or half open, or nothing.
        // This is what stops a wall reading as one rectangle copied along it.
        if (e.styled && H - g > 0.4) { const floors = Math.max(1, levels - 1), floorH = (H - g) / floors, bayW = e.len / bays;
          const officeRects = OFFICE_RECTS;
          const cloth = ['#e9e4d6', '#d9c9a8', '#c9d3d9', '#e6d2cf', '#b9c7b0', '#f2efe6', '#8f9aa6', '#d8b98a'];
          if (bays * floors <= 420) for (let lv = 0; lv < floors; lv++) for (let i = 0; i < bays; i++) {
            const bk = e.bayKind(i, bays), extra = { wide: [[0.08, 0.92, 0.2, 0.75]], pair: [[0.125, 0.42, 0.235, 0.735], [0.58, 0.875, 0.235, 0.735]], small: [[46 / 128, 82 / 128, 40 / 128, 74 / 128]], slit: [[54 / 128, 74 / 128, 14 / 128, 114 / 128]] }[bk];
            if (bk !== 'upper' && !extra) continue;
            const hv = !extra && facade === 'house' ? HOUSE_WINDOWS.upper[(i % 2) + 2 * (lv % 2)] : null;
            const rects = extra ? extra : hv ? [[hv.x / 128, (hv.x + hv.w) / 128, hv.y / 128, (hv.y + hv.h) / 128]] : facade === 'office' ? officeRects[finish] : win ? [[win[0], win[1], win[2], win[3]]] : null;
            if (!rects) continue;
            rects.forEach((r, j) => { const h = hash2(Math.round(e.a[0] * 7) + i * 31 + j * 131, Math.round(e.a[1] * 7) + lv * 57 + b.seed % 89), u = h % 100;
              const t0 = (i + r[0]) * bayW + 0.03, t1 = (i + r[1]) * bayW - 0.03, yTop = top - lv * floorH - r[2] * floorH - 0.02, yBot = top - lv * floorH - r[3] * floorH + 0.02, hh = yTop - yBot; if (t1 - t0 < 0.2 || hh < 0.2) return;
              windowUnit(t0 - 0.03, t1 + 0.03, yTop + 0.02, yBot - 0.02, h, facade === 'office' || facade === 'public' ? 'office' : (t1 - t0 < 0.95 || bk === 'slit') ? 'small' : 'home');
              if (extra) { const sk2 = `c|${shade(wall, dark ? 0.22 : -0.16)}`; ledge(yBot - 0.05, 0.03, 0.075, 'c|#e4e2dc', t0 - 0.09, t1 + 0.09); ledge(yTop + 0.045, 0.024, 0.055, sk2, t0 - 0.09, t1 + 0.09); for (const t of [t0 - 0.06, t1 + 0.06]) ledge((yTop + yBot) / 2, hh / 2 + 0.03, 0.045, sk2, t - 0.022, t + 0.022); }   // these windows have no painted frame behind them: sill, head and jambs in the round
              if (facade === 'townhouse') { const n = Math.max(5, Math.round((t1 - t0) / 0.11)), sk = `c|${shade(wall, -0.12)}`; for (let k = 0; k <= n; k++) { const t = t0 + (t1 - t0) * k / n; ledge((yTop + yBot) / 2, hh / 2 + 0.02, 0.06, sk, t - 0.016, t + 0.016); } ledge(yTop + 0.04, 0.03, 0.075, sk, t0 - 0.05, t1 + 0.05); ledge(yBot - 0.04, 0.03, 0.075, sk, t0 - 0.05, t1 + 0.05); }   // the slatted window of a town house
            });
          }
        }
      }
      // balconies (apartments)
      if (spec.balcony && facade !== 'apartment' && ringIndex === 0 && levels > 1) {                    // (apartments get proper rows of balconies further down)
        const long = [...edges].sort((p, q) => q.len - p.len).slice(0, 2).filter(e => e.len >= 6);
        const floorH = (H - g) / Math.max(1, levels - 1);
        for (const e of long) for (let lv = 0; lv < levels - 1; lv++) {
          const mx = (e.a[0] + e.b[0]) / 2 + e.nx * 0.55, mz = (e.a[1] + e.b[1]) / 2 + e.nz * 0.55;
          fine.box(`c|${shade(wall, lv % 2 ? -0.06 : 0.1)}`, mx, base + g + lv * floorH + 0.5, mz, e.dx, e.dz, e.len / 2 - 0.5, 0.55, 0.55, { bottom: true });
        }
      }
    });
    if (builtCourt) return;

    // Round the corners: a thin cylinder along each outer corner softens the box's sharp edge
    if (!sacred && outer.length <= 10 && facade !== 'tower' && facade !== 'shed') {
      const cornerKey = `c|${shade(wall, -0.04)}`, r = H > 12 ? 0.2 : 0.14;
      for (let i = 0; i < outer.length; i++) {
        const [x, z] = outer[i], a = outer[(i + outer.length - 1) % outer.length], b2 = outer[(i + 1) % outer.length];
        const ux = x - a[0], uz = z - a[1], vx2 = b2[0] - x, vz2 = b2[1] - z, lu = Math.hypot(ux, uz), lv = Math.hypot(vx2, vz2);
        if (lu < 1 || lv < 1 || Math.abs((ux * vz2 - uz * vx2) / (lu * lv)) < 0.5) continue;      // skip points that are almost in line
        const d = Math.hypot(cx - x, cz - z) || 1;
        fine.prism(cornerKey, x + (cx - x) / d * r * 0.55, low - 0.3, top + parapet, z + (cz - z) / d * r * 0.55, r, 7);
      }
    }

    // --- Roof ---
    const eave = spec.eave ?? (facade === 'house' ? 0.62 : 0.4), pitch = spec.pitch ?? 0.45;   // (a house's eaves reach well out over its walls)
    if (sacred?.custom) {
      timberRoof(batch,box,base,sacred,roofKey);
      stats.timberRoofs=(stats.timberRoofs||0)+1;
    } else if (planes) {
      drawRoofPlanes(batch,planes,base+ridge,top,roofKey,'c|'+wall);
      stats.lod2=(stats.lod2||0)+1;
    } else if (shape === 'flat') {
      const holes = b.rings.slice(1);
      const tris = THREE.ShapeUtils.triangulateShape(outer.map(p => new THREE.Vector2(p[0], p[1])), holes.map(h => h.map(p => new THREE.Vector2(p[0], p[1]))));
      const all = outer.concat(...holes);
      for (const [i, j, k] of tris) batch.tri(roofKey, [all[i][0], top, all[i][1]], [all[j][0], top, all[j][1]], [all[k][0], top, all[k][1]], [all[i][0] / 4, all[i][1] / 4], [all[j][0] / 4, all[j][1] / 4], [all[k][0] / 4, all[k][1] / 4]);
      // a tall building gets a set-back top stage, to vary the skyline
      if (rectish && H > 13 && box.short > 9 && (facade === 'office' || facade === 'tower' || facade === 'apartment' || facade === 'public') && random() < 0.7) {
        const k = 0.62 + random() * 0.16, ch = 2.6 + random() * 1.6, inner = outer.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]), ty = top + ch;
        if(detail&&parapet<.85){
          // Keep the roof silhouette, give the recessed top floor a
          // continuous parapet on the terrace and a shadow under its cap.
          for(const w of outerEdges)if(w.len>1.8){
            const px=(w.a[0]+w.b[0])/2-w.nx*.17,pz=(w.a[1]+w.b[1])/2-w.nz*.17;
            fine.box('c|#5b6367',px,top+parapet+.42,pz,w.dx,w.dz,w.len*.5,.032,.072);
            for(let j=0,n=Math.ceil(w.len/2.2);j<n;j++){
              const u=((j+.5)/n-.5)*w.len;
              fine.box('c|#687076',px+u*w.dx,top+parapet+.2,pz+u*w.dz,w.dx,w.dz,.027,.22,.027);
            }
          }
        }
        b.crown = { k, ch };                                                           // remembered, so that nothing else is built through it
        for (let i = 0; i < inner.length; i++) {
          const j = (i + 1) % inner.length, len = Math.hypot(inner[j][0] - inner[i][0], inner[j][1] - inner[i][1]);
          if (len < 0.1) continue;
          batch.quad(key('upper'), [inner[i][0], ty, inner[i][1]], [inner[j][0], ty, inner[j][1]], [inner[j][0], top, inner[j][1]], [inner[i][0], top, inner[i][1]], [0, 0, Math.max(1, Math.round(len / bay)), 1]);
          fine.box(`c|${shade(wall, -0.3)}`, (inner[i][0] + inner[j][0]) / 2, ty + 0.05, (inner[i][1] + inner[j][1]) / 2, (inner[j][0] - inner[i][0]) / len, (inner[j][1] - inner[i][1]) / len, len / 2 + 0.1, 0.06, 0.12);
        }
        for (const [i, j, k2] of THREE.ShapeUtils.triangulateShape(inner.map(p => new THREE.Vector2(p[0], p[1])), [])) batch.tri(roofKey, [inner[i][0], ty, inner[i][1]], [inner[j][0], ty, inner[j][1]], [inner[k2][0], ty, inner[k2][1]]);
      }
      // rooftop equipment
      const inside = (x, z, r) => [[r, r], [-r, r], [r, -r], [-r, -r]].every(([dx, dz]) => pointInPolygon(x + dx, z + dz, b.rings));
      const clearance=(x,z,r)=>pointInPolygon(x,z,b.rings) && b.rings.every(loop=>loop.every((a,i)=>{
        const end=loop[(i+1)%loop.length];
        return distToSegment(x,z,a[0],a[1],end[0],end[1])>=r;
      }));
      const place = r => { for (let n = 0; n < 12; n++) { const u = (random() - 0.5) * box.long * 0.8, v = (random() - 0.5) * box.short * 0.8, x = box.cx + box.ux * u - box.uz * v, z = box.cz + box.uz * u + box.ux * v; if (inside(x, z, r)) return [x, z]; } return null; };
      if (spec.rooftop && box.short > 5) {
        const count = Math.min(6, 2 + Math.floor(box.area / 160)), metal = 'c|#5d6163', used = new Set();
        const unit = (x, z, k) => {                                                                               // outdoor unit: box, black round outlet on the front, feet
          const ux = x + box.ux * k * 1.45, uz = z + box.uz * k * 1.45;
          if(detail){fanDeck(fine,ux,top,uz,box.ux,box.uz);stats.roofFans++;}
          fine.box('c|#c3c6c5', ux, top + 0.62, uz, box.ux, box.uz, 0.55, 0.45, 0.4, { bottom: true });
          fine.prism('c|#2b2e30', ux - box.uz * 0.41, top + 0.3, top + 0.94, uz + box.ux * 0.41, 0.03, 4);
          fine.box('c|#2b2e30', ux - box.uz * 0.405, top + 0.62, uz + box.ux * 0.405, box.ux, box.uz, 0.36, 0.33, 0.012);
          for (const sgn of [-1, 1]) fine.box(metal, ux + box.ux * sgn * 0.42, top + 0.09, uz + box.uz * sgn * 0.42, box.ux, box.uz, 0.05, 0.09, 0.4);
        };
        if (levels >= 5 && box.area > 200 && box.short > 9 && (b.seed >>> 7) % 3 === 0) { const p = place(2.6); if (p) roofTowers.push({ x: p[0], y: top, z: p[1], rot: Math.atan2(-box.uz, box.ux), scale: 0.62 + ((b.seed >>> 9) % 5) * 0.1 }); }   // a steel aerial tower on the roof of a big office block (drawn in scatter.js)
        for (let n = 0; n < count; n++) {
          let item = pick([...spec.rooftop, 'antenna', 'duct', 'units'], random);
          if ((item === 'stair' || item === 'tank' || item === 'billboard') && used.has(item)) item = 'units';
          used.add(item);
          if (item === 'units') { const p = place(1.2); if (p) { let rows = 1 + Math.floor(random() * 4);
            if(detail)for(let k=0;k<rows;k++){
              // Include the pipe behind the units and the space between
              // consecutive units, even on a concave roof with inner rings.
              const x=p[0]+box.ux*k*1.45,z=p[1]+box.uz*k*1.45;
              if(!clearance(x,z,1.04)||(k>0&&!clearance(x-box.ux*.725,z-box.uz*.725,.66))){rows=k;break;}
            }
            if(!rows)continue;
            for (let k = 0; k < rows; k++) unit(p[0], p[1], k); fine.box(metal, p[0] + box.ux * (rows - 1) * 0.72 + box.uz * 0.55, top + 0.12, p[1] + box.uz * (rows - 1) * 0.72 - box.ux * 0.55, box.ux, box.uz, rows * 0.75, 0.04, 0.05); } }   // pipes behind
          else if (item === 'tank') { const p = place(1.4); if (p) {
            for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fine.box(metal, p[0] + box.ux * sx * 0.9 - box.uz * sz * 0.9, top + 0.7, p[1] + box.uz * sx * 0.9 + box.ux * sz * 0.9, box.ux, box.uz, 0.06, 0.7, 0.06);
            fine.box(metal, p[0], top + 1.4, p[1], box.ux, box.uz, 1.1, 0.06, 1.1, { bottom: true });
            fine.prism('c|#d9dbd8', p[0], top + 1.46, top + 3.3, p[1], 1.05, 12); fine.prism('c|#c2c5c2', p[0], top + 3.3, top + 3.5, p[1], 1.05, 12, 0.3);
            fine.box(metal, p[0] + box.ux * 1.1, top + 1.7, p[1] + box.uz * 1.1, box.ux, box.uz, 0.03, 1.7, 0.2); } }                                         // ladder
          else if (item === 'stair') { const p = place(1.9); if (p) { const wallKey = `c|${shade(wall, -0.08)}`;
            if(detail && clearance(p[0],p[1],2.45)){
              stairDetail(fine,p[0],top,p[1],box.ux,box.uz);stats.stairHeads++;
            }
            fine.box(wallKey, p[0], top + 1.35, p[1], box.ux, box.uz, 1.7, 1.35, 1.3);
            fine.box(`c|${shade(wall, -0.22)}`, p[0], top + 2.76, p[1], box.ux, box.uz, 1.85, 0.07, 1.45, { bottom: true });                                   // roof that doubles as a canopy
            fine.box('c|#6f7a80', p[0] + box.ux * 0.6 - box.uz * 1.31, top + 1.0, p[1] + box.uz * 0.6 + box.ux * 1.31, box.ux, box.uz, 0.42, 1.0, 0.02);       // door
            fine.box(metal, p[0] - box.ux * 1.2, top + 3.9, p[1] - box.uz * 1.2, box.ux, box.uz, 0.03, 1.1, 0.03); } }                                         // lightning rod
          else if (item === 'antenna') { const p = place(0.5); if (p) { const h = 2.6 + random() * 2.2; fine.box(metal, p[0], top + h / 2, p[1], box.ux, box.uz, 0.035, h / 2, 0.035);
            for (let k = 0; k < 4; k++) fine.box(metal, p[0], top + h - 0.2 - k * 0.32, p[1], box.ux, box.uz, 0.5 - k * 0.07, 0.015, 0.015);
            if (random() < 0.5) fine.prism('c|#e4e6e3', p[0] + box.ux * 0.25, top + h * 0.45, top + h * 0.45 + 0.12, p[1] + box.uz * 0.25, 0.42, 10, 0.1); } }  // dish antenna
          else if (item === 'duct') { const p = place(1.6); if (p) { const len = 1.6 + random() * 2.2;
            fine.box('c|#aeb2b3', p[0], top + 0.55, p[1], box.ux, box.uz, len, 0.25, 0.3, { bottom: true });
            for (const sgn of [-1, 1]) fine.box('c|#aeb2b3', p[0] + box.ux * sgn * len, top + 0.3, p[1] + box.uz * sgn * len, box.ux, box.uz, 0.3, 0.3, 0.3);
            fine.prism('c|#8d9193', p[0], top + 0.8, top + 1.25, p[1], 0.32, 10); fine.prism('c|#6f7477', p[0], top + 1.25, top + 1.33, p[1], 0.4, 10); } }    // exhaust stack
          else if (item === 'billboard' && japanese && toRoad) { const p = place(2.2); if (p) { const text = word(pick(signs.texts, random)), [bg, fg] = pick(signs.colors, random); fine.box(`s|${text}|${bg}|${fg}|h`, p[0], top + 3.0, p[1], -toRoad[1], toRoad[0], 3.2, 1.3, 0.12);
            for (const sgn of [-1, 1]) { fine.box(metal, p[0] - toRoad[1] * sgn * 2.6, top + 0.9, p[1] + toRoad[0] * sgn * 2.6, -toRoad[1], toRoad[0], 0.07, 0.9, 0.07); fine.box(metal, p[0] - toRoad[1] * sgn * 2.6 - toRoad[0] * 0.6, top + 1.5, p[1] + toRoad[0] * sgn * 2.6 - toRoad[1] * 0.6, toRoad[0], toRoad[1], 0.6, 0.04, 0.04); } } }
        }
        // rooftop railing (a thin rail on top of the parapet)
        if (box.area > 90 && random() < 0.65) {
          const ry = top + (spec.parapet || 0.3) + 0.5;
          for (let i = 0; i < outer.length; i++) {
            const pa = outer[i], pb = outer[(i + 1) % outer.length], len = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]); if (len < 1) continue;
            const dx = (pb[0] - pa[0]) / len, dz = (pb[1] - pa[1]) / len;
            fine.box(metal, (pa[0] + pb[0]) / 2, ry, (pa[1] + pb[1]) / 2, dx, dz, len / 2, 0.02, 0.02); fine.box(metal, (pa[0] + pb[0]) / 2, ry - 0.25, (pa[1] + pb[1]) / 2, dx, dz, len / 2, 0.012, 0.012);
            for (let d = 0; d <= len; d += Math.max(1.6, len / Math.max(1, Math.round(len / 2)))) fine.box(metal, pa[0] + dx * d, ry - 0.25, pa[1] + dz * d, dx, dz, 0.02, 0.27, 0.02);
          }
        }
      }
    } else if (shape === 'inset') {
      const k = 0.45, rise = Math.min(2.4, pitch * box.short * 0.5);
      const inner = outer.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]);
      for (let i = 0; i < outer.length; i++) {
        const j = (i + 1) % outer.length, len = Math.hypot(outer[j][0] - outer[i][0], outer[j][1] - outer[i][1]);
        batch.quad(roofKey, [outer[i][0], top, outer[i][1]], [outer[j][0], top, outer[j][1]], [inner[j][0], top + rise, inner[j][1]], [inner[i][0], top + rise, inner[i][1]], [0, 1.5, len / 2, 0]);
      }
      for (const [i, j, k2] of THREE.ShapeUtils.triangulateShape(inner.map(p => new THREE.Vector2(p[0], p[1])), [])) batch.tri(roofKey, [inner[i][0], top + rise, inner[i][1]], [inner[j][0], top + rise, inner[j][1]], [inner[k2][0], top + rise, inner[k2][1]]);
    } else {
      // Gable and hip. street-gable runs the ridge parallel to the road
      let ux = box.ux, uz = box.uz, L = box.long, W = box.short;
      if (shape === 'street-gable' && front && Math.abs(front.dx * ux + front.dz * uz) < 0.5) { [ux, uz] = [-uz, ux]; [L, W] = [W, L]; }
      const hip = shape === 'hip', a = L / 2 + eave, w = W / 2 + eave, rise = Math.min(spec.podium ? 6 : 4.2, pitch * w);
      const ye = top - eave * pitch * 0.6, yr = ye + rise, ar = hip ? Math.max(0.15, a - w) : a;
      const Q = (u, v, y) => [box.cx + ux * u - uz * v, y, box.cz + uz * u + ux * v];
      const slope = Math.hypot(w, rise);
      batch.quad(roofKey, Q(-a, w, ye), Q(a, w, ye), Q(ar, 0, yr), Q(-ar, 0, yr), [0, slope / 2, a, 0]);
      batch.quad(roofKey, Q(a, -w, ye), Q(-a, -w, ye), Q(-ar, 0, yr), Q(ar, 0, yr), [0, slope / 2, a, 0]);
      for (const s of [-1, 1]) {
        if (hip) batch.tri(roofKey, Q(s * a, -w * s, ye), Q(s * a, w * s, ye), Q(s * ar, 0, yr), [0, slope / 2], [w, slope / 2], [w / 2, 0]);
        else batch.tri(`c|${wall}`, Q(s * L / 2, -W / 2, top), Q(s * L / 2, W / 2, top), Q(s * L / 2, 0, top + pitch * W / 2));       // gable wall
      }
      fine.box(`c|${shade(roofColor, -0.25)}`, box.cx, yr + 0.08, box.cz, ux, uz, ar, 0.12, 0.16);                                // ridge
      // A roof has thickness and is carried on timber: the boards under the tiles (seen from the street under the eaves), a fascia along each eave, the
      // ends of the rafters under it, and at each gable the barge boards up the verge, the vent high in the wall, the post and tie of the gable frame.
      { const th = 0.09, kr = b.seed >>> 13, soff = `w|${['#6b5a48', '#5a4333', '#8a7a66', '#4a3628'][kr % 4]}`, dkR = `c|${shade(roofColor, -0.42)}`, vdir = [-uz, ux], sl = rise / w;
        batch.quad(soff, Q(a, w, ye - th), Q(-a, w, ye - th), Q(-ar, 0, yr - th), Q(ar, 0, yr - th), [0, slope / 1.2, a / 0.6, 0]); batch.quad(soff, Q(-a, -w, ye - th), Q(a, -w, ye - th), Q(ar, 0, yr - th), Q(-ar, 0, yr - th), [0, slope / 1.2, a / 0.6, 0]);
        for (const sgn of [-1, 1]) { const p = Q(0, sgn * (w + 0.012), ye - th / 2); fine.box(dkR, p[0], p[1], p[2], ux, uz, a + 0.01, th / 2 + 0.012, 0.014);
          for (let u = -a + 0.22; u < a - 0.1; u += 0.455) { const v = w - eave / 2 - 0.03, q = Q(u, sgn * v, ye - th - 0.04 + (w - v) * sl * 0.5); fine.box(soff, q[0], q[1], q[2], vdir[0], vdir[1], eave / 2 + 0.02, 0.04, 0.024); } }
        if (!hip) for (const s2 of [-1, 1]) { for (const sgn of [-1, 1]) { const A = Q(s2 * a, sgn * (w + 0.01), ye + 0.03), B = Q(s2 * a, 0, yr + 0.03), A2 = [A[0], A[1] - 0.2, A[2]], B2 = [B[0], B[1] - 0.2, B[2]]; batch.quad(dkR, A, B, B2, A2); batch.quad(dkR, B, A, A2, B2); }
            const gy = top + pitch * W / 2, gx = s2 * (L / 2 + 0.022), post = `w|${['#5a4333', '#4a3628', '#6b5a48', '#3f2f24'][kr % 4]}`;
            { const q = Q(gx, 0, top + (gy - top) * 0.5); fine.box('c|#2f3336', q[0], q[1], q[2], vdir[0], vdir[1], 0.2, 0.15, 0.012); for (let k = 0; k < 5; k++) { const l = Q(gx + s2 * 0.012, 0, top + (gy - top) * 0.5 - 0.12 + k * 0.06); fine.box('c|#c9c5ba', l[0], l[1], l[2], vdir[0], vdir[1], 0.2, 0.012, 0.004); }
              const f = Q(gx, 0, top + (gy - top) * 0.5); fine.box('c|#d9d5ca', f[0], f[1] + 0.165, f[2], vdir[0], vdir[1], 0.23, 0.018, 0.02); fine.box('c|#d9d5ca', f[0], f[1] - 0.165, f[2], vdir[0], vdir[1], 0.23, 0.018, 0.02); }
            if ((kr >>> 2) % 3 === 0 && W > 4) { const q = Q(gx, 0, top + 0.03); fine.box(post, q[0], q[1], q[2], vdir[0], vdir[1], W / 2 - 0.05, 0.055, 0.02); for (const f of [-0.5, 0.5]) { const hgt = (gy - top) * 0.5, c = Q(gx, f * W / 2, top + hgt / 2); fine.box(post, c[0], c[1], c[2], vdir[0], vdir[1], 0.05, hgt / 2, 0.02); } } } }
      const fascia = `c|${shade(roofColor, -0.38)}`;                                                                              // eave thickness
      // The roof's trimmings: round ridge tiles laid end to end with a taller end tile at each end of the ridge, and along each eave a rain gutter
      // hung on brackets, with a hopper where it turns down into the pipe.
      { const capK = `c|${shade(roofColor, -0.12)}`, endK = `c|${shade(roofColor, -0.3)}`, gut = `c|${['#8f9496', '#e9e6dc', '#6b5a4a', '#3a3d40'][(b.seed >>> 11) % 4]}`;
        for (let u = -ar + 0.2; u < ar - 0.1; u += 0.42) { const p = Q(u, 0, yr + 0.2); fine.box(capK, p[0], p[1], p[2], ux, uz, 0.19, 0.045, 0.12); const j = Q(u + 0.2, 0, yr + 0.215); fine.box(endK, j[0], j[1], j[2], ux, uz, 0.02, 0.055, 0.135); }
        for (const sgn of [-1, 1]) { const p = Q(sgn * ar, 0, yr + 0.2); fine.box(capK, p[0], p[1] + 0.03, p[2], ux, uz, 0.045, 0.1, 0.15); const t = Q(sgn * ar, 0, yr + 0.36); fine.box(endK, t[0], t[1], t[2], ux, uz, 0.04, 0.035, 0.07); }
        for (const sgn of [-1, 1]) { const p = Q(0, sgn * (w + 0.06), ye - 0.1); fine.box(gut, p[0], p[1], p[2], ux, uz, a, 0.045, 0.06, { bottom: true }); const q = Q(0, sgn * (w + 0.06), ye - 0.062); fine.box('c|#2f3336', q[0], q[1], q[2], ux, uz, a - 0.02, 0.01, 0.04);
          for (let u = -a + 0.4; u < a; u += 0.9) { const k = Q(u, sgn * (w + 0.02), ye - 0.1); fine.box('c|#5f6569', k[0], k[1], k[2], ux, uz, 0.012, 0.06, 0.05); }
          const hp = Q(-a + 0.12, sgn * (w + 0.06), ye - 0.2); fine.box(gut, hp[0], hp[1], hp[2], ux, uz, 0.07, 0.07, 0.07);
          // From the hopper the pipe swings back under the eave to the wall and runs down the corner to a shoe at the ground, held by a clip every metre or so.
          { const uP = -L / 2 + 0.16, vP = sgn * (W / 2 + 0.05), yT = ye - 0.62, pk = gut, seg = (A, B, r = 0.03) => { for (const [da, db] of [[0, 1], [1, 0]]) { const o = [(-uz * sgn) * r * da, r * db, (ux * sgn) * r * da]; batch.quad(pk, [A[0] + o[0], A[1] + o[1], A[2] + o[2]], [B[0] + o[0], B[1] + o[1], B[2] + o[2]], [B[0] - o[0], B[1] - o[1], B[2] - o[2]], [A[0] - o[0], A[1] - o[1], A[2] - o[2]]); } };
            if (yT - base > 1.2) { seg(Q(-a + 0.12, sgn * (w + 0.06), ye - 0.27), Q(uP, vP, yT)); const q = Q(uP, vP, 0); fine.prism(pk, q[0], base + 0.14, yT + 0.02, q[2], 0.03, 7); fine.prism(pk, q[0], yT - 0.03, yT + 0.05, q[2], 0.04, 7);
              const sh = Q(uP, sgn * (W / 2 + 0.12), 0); fine.box(pk, sh[0], base + 0.1, sh[2], -uz, ux, 0.09, 0.035, 0.035); for (let y = base + 0.7; y < yT - 0.3; y += 1.15) { const c = Q(uP, sgn * (W / 2 + 0.03), y); fine.box('c|#5f6569', c[0], c[1], c[2], ux, uz, 0.045, 0.014, 0.04); } } } } }
      for (const s of [-1, 1]) { const p = Q(0, s * (w - 0.03), ye - 0.09); fine.box(fascia, p[0], p[1], p[2], ux, uz, a, 0.1, 0.05, { bottom: true }); }
      if (hip) for (const s of [-1, 1]) { const p = Q(s * (a - 0.03), 0, ye - 0.09); fine.box(fascia, p[0], p[1], p[2], -uz, ux, w, 0.1, 0.05, { bottom: true }); }
      else for (const s of [-1, 1]) for (const v of [-1, 1]) {                                                                    // barge board
        const p0 = Q(s * (a - 0.02), v * w, ye), p1 = Q(s * (a - 0.02), 0, yr), d = 0.2;
        batch.quad(fascia, p0, p1, [p1[0], p1[1] - d, p1[2]], [p0[0], p0[1] - d, p0[2]]);
      }
      // On the roof: a TV antenna on the ridge and a small vent (the mix differs per house)
      const metal = 'c|#8b9093';
      if (random() < 0.55) { const t = (random() - 0.5) * ar * 1.2, p = Q(t, 0, yr), h = 1.3 + random() * 0.6;
        fine.box(metal, p[0], p[1] + h / 2, p[2], ux, uz, 0.02, h / 2, 0.02); fine.box(metal, p[0], p[1] + h, p[2], -uz, ux, 0.55, 0.012, 0.012);
        for (let k = 0; k < 6; k++) fine.box(metal, p[0] - uz * (k * 0.2 - 0.5), p[1] + h, p[2] + ux * (k * 0.2 - 0.5), ux, uz, 0.26 - k * 0.025, 0.01, 0.01); }
      if (random() < 0.3) { const p = Q((random() - 0.5) * ar, (random() < 0.5 ? 1 : -1) * w * 0.35, yr - (yr - ye) * 0.35); fine.box('c|#a6a39b', p[0], p[1] + 0.22, p[2], ux, uz, 0.16, 0.24, 0.16); fine.box('c|#6e6b64', p[0], p[1] + 0.48, p[2], ux, uz, 0.2, 0.025, 0.2, { bottom: true }); }
    }

    // --- Front decoration ---
    if (front) {
      const e = front, mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2;
      const clear = surface.classAt(mx + e.nx * 0.9, mz + e.nz * 0.9) !== C.BUILDING;
      const P = (t, out, y) => [e.a[0] + e.dx * t + e.nx * out, y, e.a[1] + e.dz * t + e.nz * out];
      if(sacred){
        const q=P(e.len*.5,.8,0);
        if(clear && standable(q[0],q[2],true))
          (scene.simEntrances ||= []).push({building:index,x:q[0],z:q[2],facing:[e.nx,e.nz],main:true,width:Math.min(1.6,e.len*.45)});
      }else{
      if(visitor && clear && preset.architecturalDetail)visitorEntrance(e,P,base,g,fine,batch,signPanel,realWords?surface.courtBuildings.get(b):null,surface.solids);
      if (spec.pent && clear) {                                    // The pent roof over a shop front: tiles on boards with their thickness, a fascia along the edge, the rafter ends under it, and arms from the wall
        const y0 = base + g + 0.25, y1 = base + g - 0.1, out = 0.95, th = 0.07, wood = 'w|#4a382b', dark = `c|${shade('#4a382b', -0.25)}`;
        batch.quad(roofKey, P(0, 0.02, y0), P(e.len, 0.02, y0), P(e.len, out, y1), P(0, out, y1), [0, 0, e.len / 2, 0.5]);
        batch.quad(wood, P(e.len, 0.02, y0 - th), P(0, 0.02, y0 - th), P(0, out, y1 - th), P(e.len, out, y1 - th), [0, 0, e.len / 1.2, 0.8]);                    // the boards seen from below
        { const p = P(e.len / 2, out + 0.012, y1 - th / 2); fine.box(dark, p[0], p[1], p[2], e.dx, e.dz, e.len / 2 + 0.015, th / 2 + 0.012, 0.014); }          // fascia
        for (const t of [0, e.len]) { batch.quad(dark, P(t, 0.02, y0), P(t, out, y1), P(t, out, y1 - th), P(t, 0.02, y0 - th)); batch.quad(dark, P(t, out, y1), P(t, 0.02, y0), P(t, 0.02, y0 - th), P(t, out, y1 - th)); }
        for (let k = 0, n = Math.max(2, Math.round(e.len / 0.42)); k <= n; k++) { const p = P(0.04 + (e.len - 0.08) * k / n, out - 0.2, y1 - th - 0.045 + 0.07); fine.box(wood, p[0], p[1], p[2], e.nx, e.nz, 0.21, 0.04, 0.026); }   // rafter ends
        for (let k = 0, n = Math.max(1, Math.round(e.len / 1.9)); k <= n; k++) { const t = 0.09 + (e.len - 0.18) * k / n, p = P(t, 0.36, y1 - th - 0.07), q = P(t, 0.045, y1 - th - 0.33);
          fine.box(wood, p[0], p[1], p[2], e.nx, e.nz, 0.34, 0.045, 0.04); fine.box(wood, q[0], q[1], q[2], e.nx, e.nz, 0.03, 0.28, 0.04); }                 // an arm and its wall piece
      }
      const wantsAwning = !visitor && (!mapped || style.awning || [0,1,3,6,16,17].includes(mapped.cell)) && spec.awning && random() < spec.awning, wantsSign = mapped || (spec.sign && random() < spec.sign), wantsSide = !visitor && spec.sideSign && random() < spec.sideSign;
      if (wantsAwning && clear) {
        const color = style.awning || pick(signs.awnings, random), fixedTent = !style.awning && facade === 'shop' && (b.seed >>> 17) % 5 < 3 && e.len > 3;
        if (fixedTent) {
          // A fixed tent, the commonest shelter of a shop front: canvas laced over a frame of steel pipe. A rail on the wall, a rail along the front, pipes
          // from one to the other every metre, a strut under every other pipe (or two posts at the kerb where the tent is deep), the canvas taut on top,
          // down the front as a straight valance with the shop's name on it and a white band along its foot, and closed at both ends.
          const far = P(e.len / 2, 2.1, 0), outT = [C.LOT, C.SIDEWALK, C.PLAZA].includes(surface.classAt(far[0], far[2])) ? 1.75 : 1.25, yW = base + g - 0.07, yF = base + g - 0.6, t0 = 0.1, t1 = e.len - 0.1, L = t1 - t0, mid = e.len / 2, pipe = 'c|#d5d8d9', cloth = `c|${color}`, val = 0.36, sg = e.nx * e.dz - e.nz * e.dx > 0 ? -1 : 1;
          // The material renders both faces. Two coplanar quads cause depth flicker.
          const sheet = (k1, a2, b2, c2, d2) => { batch.quad(k1, a2, b2, c2, d2); }, rod = (a2, b2, r2 = 0.02) => { sheet(pipe, [a2[0], a2[1] + r2, a2[2]], [b2[0], b2[1] + r2, b2[2]], [b2[0], b2[1] - r2, b2[2]], [a2[0], a2[1] - r2, a2[2]]); };
          sheet(cloth, P(t0, 0.04, yW), P(t1, 0.04, yW), P(t1, outT, yF), P(t0, outT, yF));
          sheet(cloth, P(t0, outT, yF), P(t1, outT, yF), P(t1, outT, yF - val), P(t0, outT, yF - val));
          for (const t of [t0, t1]) sheet(cloth, P(t, 0.04, yW), P(t, outT, yF), P(t, outT, yF - val), P(t, 0.04, yF - val));
          { const q = P(mid, outT + 0.009, yF - val + 0.035); fine.box('c|#f4f1e6', q[0], q[1], q[2], e.dx, e.dz, L / 2, 0.014, 0.002); }
          if (tradeWord && !mappedName) { const q = P(mid, outT + 0.006, yF - val / 2 + 0.03); fine.box(`s|${tradeWord}|${color}|${(k2 => 0.2126 * k2.r + 0.7152 * k2.g + 0.0722 * k2.b)(new THREE.Color(color)) > 0.45 ? '#2b2622' : '#fbf8ee'}|h|${tradeFace}`, q[0], q[1], q[2], e.dx * sg, e.dz * sg, Math.min(L * 0.32, 0.36 + [...tradeWord].length * 0.2), val / 2 - 0.06, 0.003); }
          for (const [o, y] of [[0.045, yW - 0.03], [outT - 0.038, yF - 0.03], [outT - 0.038, yF - val + 0.02]]) { const q = P(mid, o, y); fine.box(pipe, q[0], q[1], q[2], e.dx, e.dz, L / 2, 0.02, 0.02); }
          const nr = Math.max(2, Math.round(L / 1.0)), posts = outT > 1.5;
          for (let k = 0; k <= nr; k++) { const t = t0 + 0.02 + (L - 0.04) * k / nr; rod(P(t, 0.045, yW - 0.03), P(t, outT - 0.038, yF - 0.03)); rod(P(t, outT - 0.038, yF - 0.03), P(t, outT - 0.038, yF - val + 0.02), 0.014);
            if (!posts && (k % 2 === 0 || k === nr)) { rod(P(t, 0.045, yF - 0.75), P(t, outT * 0.66, yW - 0.03 + (yF - yW) * 0.66), 0.016); const q = P(t, 0.03, yF - 0.75); fine.box('c|#8d9296', q[0], q[1], q[2], e.dx, e.dz, 0.03, 0.045, 0.02); } }
          if (posts) for (const t of [t0 + 0.06, t1 - 0.06]) { const q = P(t, outT - 0.04, (base + yF - val) / 2 + 0.01), f = P(t, outT - 0.04, base + 0.012); fine.box(pipe, q[0], q[1], q[2], e.dx, e.dz, 0.024, (yF - val - base) / 2, 0.024, { bottom: true }); fine.box('c|#8d9296', f[0], f[1], f[2], e.dx, e.dz, 0.07, 0.012, 0.07); surface.solids.as('post').circle(q[0], q[2], 0.06); }
        } else {
        // A roll-out awning as they are made: the cassette on the wall that the cloth winds onto, the cloth running out to the front bar with a little
        // sag in it, a scalloped valance hanging from the bar, and under it the two folding arms (shoulder on the wall, elbow, wrist on the bar).
        const stripes = Math.max(1, Math.round(e.len / 0.9)), y0 = base + g - 0.13, y1 = base + g - 0.6, t0 = 0.2, t1 = e.len - 0.2, L = t1 - t0, out = 1.05, key = `a|${color}`, metal = 'c|#e2e1dc';
        const run = s2 => [0.07 + (out - 0.07) * s2, y0 + (y1 - y0) * s2 - 0.035 * Math.sin(Math.PI * s2)];
        { const p = P(e.len / 2, 0.06, y0 + 0.02); fine.box(metal, p[0], p[1], p[2], e.dx, e.dz, L / 2 + 0.04, 0.055, 0.06, { bottom: true }); for (const t of [t0 - 0.05, t1 + 0.05]) { const q = P(t, 0.06, y0 + 0.02); fine.box('c|#8d9296', q[0], q[1], q[2], e.dx, e.dz, 0.012, 0.062, 0.066); } }
        for (let k = 0; k < 6; k++) { const [o0, h0] = run(k / 6), [o1, h1] = run((k + 1) / 6); batch.quad(key, P(t0, o0, h0), P(t1, o0, h0), P(t1, o1, h1), P(t0, o1, h1), [0, k / 6 * 0.8, stripes, (k + 1) / 6 * 0.8]); }
        { const p = P(e.len / 2, out, y1); fine.box(metal, p[0], p[1], p[2], e.dx, e.dz, L / 2 + 0.02, 0.02, 0.02); }
        for (let k = 0, n = Math.max(3, Math.round(L / 0.3)); k < n; k++) { const a0 = t0 + L * k / n, a1 = t0 + L * (k + 1) / n, w6 = (a1 - a0) / 6, u0 = stripes * k / n, u1 = stripes * (k + 1) / n;
          batch.quad(key, P(a0, out + 0.004, y1 - 0.01), P(a1, out + 0.004, y1 - 0.01), P(a1, out + 0.004, y1 - 0.15), P(a0, out + 0.004, y1 - 0.15), [u0, 0.8, u1, 0.93]);
          batch.quad(key, P(a0, out + 0.004, y1 - 0.15), P(a1, out + 0.004, y1 - 0.15), P(a1 - w6, out + 0.004, y1 - 0.21), P(a0 + w6, out + 0.004, y1 - 0.21), [u0, 0.93, u1, 0.98]);
          batch.quad(key, P(a0 + w6, out + 0.004, y1 - 0.21), P(a1 - w6, out + 0.004, y1 - 0.21), P(a1 - w6 * 2.2, out + 0.004, y1 - 0.24), P(a0 + w6 * 2.2, out + 0.004, y1 - 0.24), [u0, 0.98, u1, 1]); }
        for (const sd of [-1, 1]) { const ts = sd < 0 ? t0 + 0.22 : t1 - 0.22, te = ts + sd * Math.min(0.55, L * 0.18), A = P(ts, 0.07, y0 - 0.12), E = P(te, out * 0.52, (y0 + y1) / 2 - 0.13), F = P(ts + sd * 0.04, out - 0.02, y1 - 0.04), rib = (p1, p2) => batch.quad(metal, [p1[0], p1[1] + 0.02, p1[2]], [p2[0], p2[1] + 0.02, p2[2]], [p2[0], p2[1] - 0.02, p2[2]], [p1[0], p1[1] - 0.02, p1[2]]);
          rib(A, E); rib(E, F); fine.box('c|#8d9296', A[0], A[1], A[2], e.dx, e.dz, 0.035, 0.05, 0.035); fine.box('c|#8d9296', E[0], E[1], E[2], e.dx, e.dz, 0.022, 0.028, 0.022); }
        }
      }
      let trade = null;                                            // what the sign over this front says (the noren below says the same)
      if ((wantsSign && japanese || style.sign || mappedName) && e.len > 2.6) {
        const anyText = word(pick(signs.texts, random)), anyBoard = pick(signs.colors, random), text = trade = style.sign || mappedName || tradeWord || anyText, [bg, fg] = (!style.sign && tradeBoard) || anyBoard, half = Math.min(e.len / 2 - 0.25, Math.min(2.85, .85 + [...text].length * .28));
        const sgn = e.nx * e.dz - e.nz * e.dx > 0 ? -1 : 1, sy = base + g + 0.5;
        // Two ways a shop carries its name: a framed board over the door, or (as on most shopping streets) a band the whole width of the front, in the
        // shop's colour, with the name in the middle, a rule along top and bottom, and the metal capping above it.
        const band = shopFront && !style.sign && tradeBoard && (mapped || (b.seed >>> 19) % 5 < 3) && e.len > 3.4;
        if (band) { const full = e.len / 2 - 0.04, wing = (full - half) / 2;
          if (wing > 0.02) for (const sd of [-1, 1]) { const q = P(e.len / 2 + sd * (half + wing), 0.14, sy); fine.box(`c|${bg}`, q[0], q[1], q[2], e.dx, e.dz, wing, 0.36, 0.05, { bottom: true }); }
          for (const [yy, hh, key] of [[0.33, 0.022, `c|${fg}`], [-0.33, 0.022, `c|${fg}`], [0.405, 0.045, 'c|#8d9296'], [-0.39, 0.03, `c|${shade(bg, -0.35)}`]]) { const q = P(e.len / 2, 0.145 + (key === 'c|#8d9296' ? 0.03 : 0.049), sy + yy); fine.box(key, q[0], q[1], q[2], e.dx, e.dz, full + (key === 'c|#8d9296' ? 0.03 : 0), hh, key === 'c|#8d9296' ? 0.09 : 0.004, { bottom: true }); }
          { const q = P(e.len / 2, 0.07, sy); fine.box(`c|${shade(bg, -0.4)}`, q[0], q[1], q[2], e.dx, e.dz, full, 0.36, 0.03, { bottom: true }); } }
        else
        fine.box('c|#2f3336', mx + e.nx * 0.06, sy, mz + e.nz * 0.06, e.dx * sgn, e.dz * sgn, half + 0.06, 0.42, 0.06, { bottom: true });       // frame
        signPanel(batch, `s|${text}|${bg}|${fg}|h|${style.sign ? '' : tradeFace}`, mx + e.nx * 0.14, sy, mz + e.nz * 0.14, e.dx * sgn, e.dz * sgn, half, 0.36, 0.05, false, mappedName && tradeWord && !text.includes(tradeWord) && !['軽食','食堂','食品','コンビニ','スーパー'].includes(tradeWord) ? tradeWord : '');
        for (let k = 0, lamps = Math.max(2, Math.round(half)); k < lamps; k++) {                                                             // lamps that light the sign
          const t = e.len / 2 + (k / (lamps - 1) - 0.5) * half * 1.5, p = P(t, 0.3, sy + 0.5);
          fine.box('c|#2f3336', p[0] - e.nx * 0.12, p[1], p[2] - e.nz * 0.12, e.nx, e.nz, 0.2, 0.015, 0.015); fine.box('c|#e9e2c8', p[0] + e.nx * 0.06, p[1] - 0.04, p[2] + e.nz * 0.06, e.dx, e.dz, 0.07, 0.035, 0.05, { bottom: true });
        }
      }
      if (wantsSide && (japanese || style.sign) && clear && H > 6) {
        const anyText = word(pick(signs.texts, random)), anyBoard = pick(signs.colors, random), text = style.sign || (mappedName && [...mappedName].length <= 7 && !/[A-Za-z]/.test(mappedName) ? mappedName : tradeWord) || anyText, [bg, fg] = tradeBoard ? [tradeBoard[1], tradeBoard[0]] : anyBoard, t = random() < 0.5 ? 0.35 : e.len - 0.35;   // (the side sign in the board's colours turned round)
        const p = P(t, 0.5, base + g + 1.5);
        signPanel(batch, `s|${text}|${bg}|${fg}|v|${tradeFace}`, p[0], p[1], p[2], e.nx, e.nz, 0.36, 1.25, 0.07, true);
        fine.box('c|#2f3336', p[0], p[1], p[2], e.nx, e.nz, 0.4, 1.29, 0.045, { bottom: true });
        for (const dy of [-1.0, 1.0]) { const q = P(t, 0.07, p[1] + dy); fine.box('c|#2f3336', q[0], q[1], q[2], e.nx, e.nz, 0.08, 0.025, 0.025); }
      }
      const doorW = Math.min(bay, e.len), entry = P(e.len / 2, 0.22, base + 0.06);
      { const q = P(e.len / 2, 0.8, 0); (scene.simEntrances ||= []).push({ building: index, x: q[0], z: q[2], facing: [e.nx, e.nz], main: true, width: +Math.min(doorW, 1.8).toFixed(2) }); }   // the same door, as a point outside it (for the simulation export)
      const frontageLot = { index, x: cx, z: cz, kind, use:shopFront && !visitor?'shop':kind, trade:b.trade, recessed:!!e.entryDepth, entry: [entry[0], entry[2]], seed: b.seed, front: clear ? { x: mx, z: mz, nx: e.nx, nz: e.nz, dx: e.dx, dz: e.dz, len: e.len, y: base } : null };
      if(e.open?.glazed && !e.open.office)frontageLot.displayDepth=e.entryDepth||0;
      lots.push(frontageLot);
      const openF = !!e.open && !e.open.glazed;
      if(e.entryDepth) {
        // Keep both leaves accessible, even though there is no projecting step.
        pad(entry[0],entry[2],e.dx,e.dz,1.08,.74);
        claim(entry[0],entry[2],1.06,true);
      }
      if (clear && !openF && !e.entryDepth) { fine.box('c|#a9a59b', entry[0], entry[1], entry[2], e.dx, e.dz, doorW * 0.42, 0.07, 0.22, { bottom: true }); pad(entry[0], entry[2], e.dx, e.dz, doorW * 0.42, 0.22); }                   // entrance step
      const boxAt = (keyName, t, out, y, hx, hy, hz, along = true) => { const p = P(t, out, y); fine.box(keyName, p[0], p[1], p[2], along ? e.dx : e.nx, along ? e.dz : e.nz, hx, hy, hz, { bottom: true }); return p; };
      // A noren across the doorway of a shop that serves food or drink (and some others): dyed cloth in panels, the trade written on it, hung from a rod.
      if (shopFront && clear && e.len > 2.6 && tradeRow?.noren && tradeWord && (b.seed >>> 9) % 100 < (spec.noren ?? 80)) {
        const k = b.seed >>> 4, [cloth, ink] = [['#1f3f6e', '#f4f1e6'], ['#f1ead8', '#2b2622'], ['#7a2a22', '#f6efe0'], ['#2f5a44', '#f3efe2'], ['#3a332c', '#efe7d4']][k % 5];
        const text = tradeWord, nw = Math.min(doorW * 0.95, 1.9) / 2, top = base + Math.min(g - 0.32, 2.28), out = spec.pent ? 0.62 : 0.16;
        if (text) {                                                 // one band along the rod, then each panel by itself: they hang a little apart and none hangs quite like the next
          const key = `no|${text}|${cloth}|${ink}|${tradeFace}`, n = Math.max(3, Math.min(5, [...text].length + ([...text].length < 3 ? 2 : 1))), flip = e.nx * e.dz - e.nz * e.dx > 0, U = u => (flip ? 1 - u : u), t0 = e.len / 2 - nw, W = nw * 2, drop = 0.62, band = 0.24;
          batch.quad(key, P(t0, out, top), P(t0 + W, out, top), P(t0 + W, out, top - drop * band), P(t0, out, top - drop * band), [U(0), 0, U(1), band]);
          for (let i = 0; i < n; i++) { const a0 = i / n, a1 = (i + 1) / n, gap = 0.012, sway = (((k >>> (i * 3)) & 7) - 3.5) * 0.012, lift = ((k >>> (i * 2 + 5)) & 3) * 0.006;
            batch.quad(key, P(t0 + W * a0 + (i ? gap : 0), out, top - drop * band), P(t0 + W * a1 - (i < n - 1 ? gap : 0), out, top - drop * band), P(t0 + W * a1 - (i < n - 1 ? gap : 0), out + sway, top - drop + lift), P(t0 + W * a0 + (i ? gap : 0), out + sway, top - drop + lift), [U(a0), band, U(a1), 1]); }
        const rod = P(e.len / 2, out, top + 0.015); fine.box('c|#3a2f25', rod[0], rod[1], rod[2], e.dx, e.dz, nw + 0.09, 0.013, 0.013);
        for (const sgn of [-1, 1]) { const h = P(e.len / 2 + sgn * (nw + 0.05), out / 2, top + 0.015); fine.box('c|#3a2f25', h[0], h[1], h[2], e.nx, e.nz, out / 2, 0.011, 0.011); } }
      }
      const trimKey = `c|${shade(wall, -0.2)}`, deep = (out, t = e.len / 2) => { const p = P(t, out, 0); return surface.classAt(p[0], p[2]) === C.LOT; };
      // What stands and hangs at a shop front, as on any shopping street: the "open" plaque by the door,
      // the air conditioner's outdoor unit with its pipe up the wall, and at a place that cooks, the hood of the kitchen fan with its duct to the roof.
      if (shopFront && clear && e.len > 3.2) {
        const ks = b.seed >>> 6, side = ks & 1 ? 1 : -1, sg = e.nx * e.dz - e.nz * e.dx > 0 ? -1 : 1, dw = Math.min(doorW, 1.8), cooks = !!tradeRow?.cooks;
        const B = (key, t, out, y, hx, hy, hz) => { const q = P(t, out, y); fine.box(key, q[0], q[1], q[2], e.dx * sg, e.dz * sg, hx, hy, hz, { bottom: true }); return q; };
        if (japanese && trade && (ks >>> 4) % 3 && !openF) B(`s|営業中|#4a382b|#f1ead8|v|HK Brush`, e.len / 2 - side * (dw / 2 + 0.16), 0.035, base + 1.42, 0.065, 0.2, 0.008);
        { const t = side > 0 ? 0.62 : e.len - 0.62; if ((ks >>> 6) % 4 && deep(0.6, t)) {                                                 // the outdoor unit and its pipe
            { const q = P(t, 0.24, 0); acUnit(q[0], base, q[2], e.nx, e.nz); }
            if(detail && g>2.55){
              // Gasketed service box and sheltered meter above the condenser.
              const metal='c|#8c9395', lid='c|#b8bcb7', dark='c|#475358';
              const x=t+(side>0?-.23:.23);
              B(metal,x,.079,base+1.19,.127,.185,.069);
              B(lid,x,.153,base+1.19,.12,.174,.009);
              B(dark,x,.167,base+1.227,.073,.044,.007);
              B('c|#99a7a7',x,.176,base+1.235,.058,.024,.003);
              B(lid,x,.095,base+1.394,.154,.015,.103);
              for(const dx of [-.058,.058]){
                B(metal,x+dx,.058,base+.763,.012,.248,.012);
                B(dark,x+dx,.061,base+.835,.018,.017,.016);
              }
              B(metal,x,.055,base+1.708,.017,.3,.02);
              B(metal,x,.055,base+2.01,.034,.035,.034);
            }
            { const rs = e.nz * e.dx - e.nx * e.dz > 0 ? 1 : -1, tp = t + rs * 0.47; boxAt('c|#e3e0d6', tp, 0.04, base + 0.2 + (g + 0.25) / 2, 0.034, (g + 0.25) / 2, 0.028); boxAt('c|#e3e0d6', tp, 0.1, base + 0.2, 0.034, 0.034, 0.08); for (let y2 = 0.7; y2 < g + 0.3; y2 += 0.8) boxAt('c|#c9c5ba', tp, 0.045, base + y2, 0.04, 0.012, 0.034); boxAt('c|#b9b5aa', tp, 0.05, base + g + 0.47, 0.055, 0.055, 0.03); } } }   // the pipe cover up the wall, its clips, and the sleeve where it goes in
        if (cooks) { const t = side > 0 ? e.len - 0.42 : 0.42, top = base + Math.max(g + 0.8, H) + 0.25;                                    // the kitchen's fan
          B('c|#b9bdbf', t, 0.2, base + g - 0.42, 0.24, 0.17, 0.2); for (let k = 0; k < 4; k++) B('c|#5d6366', t, 0.402, base + g - 0.53 + k * 0.07, 0.2, 0.012, 0.003);
          B('c|#aeb3b5', t, 0.11, (base + g - 0.25 + top) / 2, 0.1, (top - base - g + 0.25) / 2, 0.1); for (let y = base + g + 0.6; y < top - 0.2; y += 1.3) B('c|#7d8386', t, 0.11, y, 0.115, 0.02, 0.115); B('c|#8f9496', t, 0.11, top + 0.06, 0.16, 0.06, 0.16); }
      }
      // The ground floor of a shop is built, not a sheet of glass: posts at the ends and beside the door, a low wall under the windows with its sill, a
      // transom along the top. A shop of the old trades (those lettered with a brush) is in timber: boards below, a lattice of fine bars over the
      // windows, and at the door two sliding leaves, lattice over paper above a boarded panel. The others have a tiled or painted wall and steel posts.
      if (shopFront && clear && e.len > 3.6 && g > 2.4) {
        const kg = b.seed >>> 14, old = tradeRow?.face === 'brush', mid = e.len / 2, dH = Math.min(0.98, e.len / 2 - 0.5), tw = `w|${['#4a3628', '#3f2f24', '#5a4030'][kg % 3]}`, steel = 'c|#33373a';
        const low = old ? tw : ['c|#d9d5ca', 'c|#7d8386', `c|${shade(wall, -0.28)}`, 'c|#8a5a44'][kg % 4], post = old ? tw : steel, sillY = 0.56, tranY = g - 0.5;
        for (const t of e.open && !e.open.glazed ? [0.07, e.len - 0.07] : [0.07, mid - dH, mid + dH, e.len - 0.07]) boxAt(post, t, 0.06, base + g / 2, old ? 0.07 : 0.045, g / 2, 0.06);
        boxAt(post, mid, 0.06, base + g - 0.06, e.len / 2, 0.06, 0.06);                                                                    // the beam over the whole front
        if (e.open) { if (!e.open.glazed) {   // The open front: the shutter rolled into its box under the beam, its guides down the posts, and the goods set out across the opening on the shop's own ground
          boxAt('c|#b9bdbf', mid, 0.12, base + g - 0.3, e.len / 2 - 0.12, 0.14, 0.12); for (let k = 0; k < 4; k++) boxAt('c|#8d9296', mid, 0.242, base + g - 0.4 + k * 0.065, e.len / 2 - 0.14, 0.006, 0.002); boxAt('c|#9aa0a3', mid, 0.14, base + g - 0.47, e.len / 2 - 0.14, 0.03, 0.06);
          for (const t of [0.14, e.len - 0.14]) boxAt('c|#8d9296', t, 0.1, base + (g - 0.45) / 2, 0.03, (g - 0.45) / 2, 0.035);
          const cell = tradeRow.cell, ko = b.seed >>> 9, span = e.len - 0.9, nS = Math.max(2, Math.round(span / 1.15));
          for (let k = 0; k < nS; k++) { const t = 0.45 + span * (k + 0.5) / nS, out = 0.42 + ((ko >>> k) & 1) * 0.12, hw2 = Math.min(0.5, span / nS / 2 - 0.06); if (Math.abs(t - mid) < 0.55 && nS > 2) continue;
            if (cell === 16) { for (let r2 = 0; r2 < 1 + ((ko >>> (k + 3)) & 1); r2++) { boxAt('c|#2f6fb0', t, out, base + 0.15 + r2 * 0.31, hw2, 0.15, 0.3); }                                    // fishmonger: boxes of fish on ice, on blue cases
              const y = base + 0.3 + ((ko >>> (k + 3)) & 1) * 0.31; boxAt('c|#f4f6f6', t, out, y + 0.09, hw2 + 0.02, 0.09, 0.32); boxAt('c|#dff0f6', t, out, y + 0.185, hw2 - 0.02, 0.006, 0.28);
              for (let i = 0; i < 4; i++) { boxAt(`c|${['#b9c3c9', '#d9534f', '#8fa3b0', '#e98a6a'][(ko + i + k) % 4]}`, t - hw2 * 0.6 + i * hw2 * 0.4, out + ((i % 2) - 0.5) * 0.18, y + 0.205, 0.035, 0.016, 0.12); } boxAt('c|#fffbe6', t, out + 0.3, y + 0.27, 0.07, 0.05, 0.004); }
            else if (cell === 17 && detail) chilledCase(boxAt,shopPanes,P,e,t,out,base,hw2,ko+k);
            else if (cell === 17) { boxAt('c|#f1f1ee', t, out, base + 0.42, hw2, 0.42, 0.3); boxAt('c|#c0392b', t, out + 0.302, base + 0.3, hw2, 0.05, 0.002); boxAt('c|#f1f1ee', t, out - 0.27, base + 1.0, hw2, 0.16, 0.012); for (const sgn of [-1, 1]) boxAt('c|#8d9296', t + sgn * (hw2 - 0.012), out + 0.285, base + 1.0, 0.012, 0.16, 0.012); boxAt('c|#8d9296', t, out, base + 1.17, hw2 + 0.01, 0.012, 0.3); boxAt('gl|#fff2dc', t, out - 0.2, base + 1.15, hw2 - 0.05, 0.008, 0.015); boxAt('c|#e9ebea', t, out, base + 0.85, hw2 - 0.01, 0.012, 0.28);
              shopPanes.quad(P(t - hw2, out + 0.295, base + 0.84), P(t + hw2, out + 0.295, base + 0.84), P(t + hw2, out + 0.295, base + 1.16), P(t - hw2, out + 0.295, base + 1.16), [0, 0, 1, 1], [e.nx, 0, e.nz]);   // butcher: the chilled case, trays of meat in it
              for (let i = 0; i < 3; i++) { boxAt('c|#f8f8f4', t - hw2 * 0.6 + i * hw2 * 0.6, out + 0.02, base + 0.875, hw2 * 0.24, 0.012, 0.2); boxAt(`c|${['#c0392b', '#d9534f', '#e98a8a'][(ko + i) % 3]}`, t - hw2 * 0.6 + i * hw2 * 0.6, out + 0.02, base + 0.9, hw2 * 0.2, 0.014, 0.16); } }
            else if (cell === 5) { boxAt('c|#d9b98a', t, out, base + 0.35, hw2, 0.35, 0.22); for (let i = 0; i < 4; i++) boxAt(`c|${['#e2533b', '#3d7fd9', '#e2b93b', '#4fa35a', '#f1f1ec'][(ko + i * 2 + k) % 5]}`, t - hw2 * 0.66 + i * hw2 * 0.44, out, base + 0.7 + 0.09 + ((ko >>> i) & 1) * 0.05, hw2 * 0.18, 0.09 + ((ko >>> i) & 1) * 0.05, 0.1); }   // toy shop: a table of boxed toys
            { const q = P(t, out, 0); surface.solids.as('post').circle(q[0], q[2], Math.min(0.42, hw2 + 0.05), 0.9); } }
          }
          // The room behind the opening, built: floor, three walls and a ceiling with its strip lights, and in it what such a shop really holds. Nothing here
          // is a picture: shelves with stock on them, stepped stands of baskets, the counter with its till, the price slips hanging in a row.
          { const { d: D, a0, a1, yo } = e.open, cell = tradeRow.cell, yc = yo - 0.03, R = (t, inn, y) => P(t, -inn, y), fl = Math.max(base, ...[[a0, 0.2], [a1, 0.2], [a0, D], [a1, D]].map(([t, i2]) => { const q = R(t, i2, 0); return surface.heightAt(q[0], q[2]); })) + 0.035, Lr = a1 - a0, sg = e.nx * e.dz - e.nz * e.dx > 0 ? -1 : 1;
            const wallC = detail && noodles ? '#f1e8db' : detail && cell===10 ? '#c1ad87' : { 4: '#dccfae', 9: '#e6dcc2', 10: '#dfd2b2', 11: '#e3d9bf', 12: '#e0d4b6', 19: '#ecdfc6', 0: '#e6dfcb', 1: '#eef0e8', 2: '#e6dcc6', 3: '#e3d3b4', 5: '#f3e7c2', 6: '#f1e6cf', 8: '#f2f4f1', 13: '#efe6d6', 14: '#eaf0f2', 15: '#eef1ee', 16: '#e4ecee', 17: '#f1ece0', 18: '#f1ead6' }[cell] || '#ece6d8', floorC = { 4: '#5f574b', 9: '#6a6052', 10: '#5f574b', 11: '#6f6556', 12: '#6a6257', 19: '#6f6556', 0: '#8f8b82', 1: '#9a968c', 2: '#8a6f52', 3: '#6f5138', 5: '#b9a98a', 6: '#a98a62', 8: '#d2d2ca', 13: '#8a6a4a', 14: '#c4c4bc', 15: '#cfcfc6', 16: '#6f7578', 17: '#b5b0a4', 18: '#b9a98a' }[cell] || '#a39f95', wk = `nl|#ffe9c4|0.2|${wallC}`;
            const q4 = (k2, A, B2, C2, D2, tint) => batch.quad(k2, A, B2, C2, D2, [0, 0, 1, 1], tint);
            const contact=detail ? floors.room(batch,R,a0,a1,D,fl,cell,floorC,b.seed) : null;
            if(!detail) q4(`nl|#ffe9c4|0.1|${floorC}`, R(a0, -0.02, fl), R(a1, -0.02, fl), R(a1, D, fl), R(a0, D, fl), [1, 1, 0.6, 0.6]);
            if(e.entryDepth) {
              entrance(e,fl,e.entryDepth,P,boxAt,shopPanes,fine,[3,6,10,11,19].includes(cell));
              if(e.entryDepth>.39 && (b.seed>>>12)%4===0){
                umbrellaRack(boxAt,e.len/2,e.entryDepth,fl,b.seed);
                stats.umbrellaRacks++;
              }
              stats.recessedShops++;
            }
            const displayCount=Math.min(5,Math.max(2,Math.round(Lr/2.2)));
            if(detail) for(let j=0;j<displayCount;j++){
              const x=a0+Lr*(j+.5)/displayCount, z=D-.41;
              boxAt('c|#343331',x,-z,yc-.073,.054,.075,.054);
              boxAt('entryLamp',x,-z,yc-.153,.044,.007,.044);
              // Bake the foot of each display cone before furniture occlusion.
              const radius=Math.min(.58*Lr/displayCount,.43*(yc-.16-fl),D*.49);
              if(radius>.14)contact.pool(x,z,radius,.46);
            }
            q4(detail ? `displayWall|${wallC}|${displayCount}` : wk, R(a0, D, fl), R(a1, D, fl), R(a1, D, yc), R(a0, D, yc), [0.58, 0.58, 0.74, 0.74]);
            for (const t of [a0, a1]) q4(detail ? `displayWall|${wallC}|${D>3.3?2:1}` : wk, R(t, 0, fl), R(t, D, fl), R(t, D, yc), R(t, 0, yc), [0.92, 0.58, 0.74, 1]);
            q4(`nl|#fff2d8|0.28|${shade(wallC, -0.08)}`, R(a0, 0, yc), R(a1, 0, yc), R(a1, D, yc), R(a0, D, yc), [0.95, 0.95, 0.72, 0.72]);
            const lit=detail?retailLight(furnishings,R,e,a0,a1,D,fl,yc):null;
            const I = (k2, t, inn, y, hx, hy, hz, along = true, kind = 0) => {
              if(lit && k2.startsWith('c|') && Math.max(hx,hy,hz)<1.5){
                contact(t,inn,y-hy,along?hx:hz,along?hz:hx);
                return lit.box(k2,t,inn,y,hx,hy,hz,along,kind);
              }
              contact?.(t,inn,y-hy,along?hx:hz,along?hz:hx);
              return boxAt(k2,t,-inn,y,hx,hy,hz,along);
            }, PR = (k2, t, inn, y0, y1, r, sides = 6, tr = r, kind = 0) => { contact?.(t,inn,y0,r,r);
              if(lit && k2.startsWith('c|') && r<=.3)return lit.prism(k2,t,inn,y0,y1,r,sides,tr,kind);
              const q = R(t, inn, 0); fine.prism(k2, q[0], y0, y1, q[2], r, sides, tr); };
            const hh = (a, b2 = 0) => hash2(b.seed % 7919 + a * 31 + 5, b2 * 17 + a), dull = (c, k = 0.3) => '#' + new THREE.Color(c).lerp(new THREE.Color('#8a8377'), k).getHexString();   // (stock is printed card and plastic under strip lights, not pure paint)
            for (let k = 0, n = Math.max(1, Math.round(Lr / 2.2)); k < n; k++) for (const inn of D > 2.4 ? [D * 0.3, D * 0.72] : [D * 0.45]) { const t = a0 + Lr * (k + 0.5) / n; I('c|#e9ebea', t, inn, yc - 0.022, 0.62, 0.02, 0.07); I('gl|#fff8e4', t, inn, yc - 0.052, 0.58, 0.012, 0.018); }   // strip lights
            I(`c|${shade(wallC, -0.3)}`, (a0 + a1) / 2, D - 0.012, fl + 0.05, Lr / 2, 0.05, 0.01);                                                                                           // skirting
            if(detail && D>1.6 && yc-fl>2.08) {
              // Recessed track just inside each reveal, clear of the door.
              for(const side of [-1,1]){
                const x=side<0?a0+.32:a1-.32;
                I('c|#383836',x,D*.5,yc-.023,.028,.023,D*.38);
                for(const f of D>3.3?[.25,.75]:[.5]){
                  I('c|#464541',x,D*f,yc-.084,.046,.067,.06);
                  I('entryLamp',x,D*f,yc-.155,.042,.005,.05);
                }
              }
            }
            // stock on shelves against the back wall
            const rackBack = (ta, tb, goods, frameK = 'c|#8d9296', shelfK = 'c|#d9d4c4') => { const dp = 0.17, inn = D - dp - 0.012, nS = Math.min(4, Math.floor((yc - fl - 0.5) / 0.42));
              for (const t of [ta, (ta + tb) / 2, tb]) I(frameK, t, inn, fl + (0.3 + nS * 0.42) / 2, 0.016, (0.3 + nS * 0.42) / 2, dp);
              for (let s2 = 0; s2 < nS; s2++) { const y = fl + 0.3 + s2 * 0.42; I(shelfK, (ta + tb) / 2, inn, y, (tb - ta) / 2, 0.012, dp);
                // A shelf-edge ticket rail in each bay, with an inset
                // strip and a few paper tabs. Keep the uprights exposed.
                if(detail && tb-ta>1.2 && [5,8,18].includes(cell)){
                  const span=(tb-ta)*.5,face=inn-dp;
                  for(let bay=0;bay<2;bay++){
                    const left=ta+bay*span;
                    I('c|#524d45',left+span*.5,face-.008,y-.009,span*.5-.017,.023,.008);
                    const count=Math.min(6,Math.floor(span/.38));
                    for(let j=0;j<count;j++){
                      const seed=hh(j+bay*17,s2+73);
                      if(seed%6===1)continue;
                      const x=left+span*(j+.5)/count;
                      I(seed%9===2?'c|#dca74c':'c|#e0daca',x,face-.017,y-.009,.046,.016,.001);
                    }
                  }
                }
                // Reserve the central upright and fit the final item to each bay.
                const bays=detail?2:1, bayWidth=(tb-ta)/bays;
                for(let bay=0;bay<bays;bay++){
                const left=ta+bay*bayWidth,right=left+bayWidth;
                for (let t = left + (detail?.024:.05), k = 0; t < right - (detail?.084:.1); k++) { const h = hh(k + s2 * 40 + bay*103, s2), w = goods.w[0] + (h % 100) / 100 * goods.w[1], gh = goods.h[0] + ((h >>> 8) % 100) / 100 * goods.h[1]; if (h % 9 || (detail && s2>0 && k%3!==1)) {
                    const paint=`c|${dull(goods.c[(h >>> 16) % goods.c.length], 0.22 + ((h >>> 3) % 4) * 0.07)}`;
                    if(detail){
                      const half=Math.min(w,(right-t-.024)*.5);
                      // Keep stock inside the shelf and behind its front lip. A few
                      // narrow packages fit two deep in the same 34 cm slot.
                      const pair=(cell===5||cell===18) && h%5===2;
                      const inset=((h>>>24)&7)*.005;
                      stockItem(I,PR,cell,paint,t+half,inn-(pair?.087:.034)+inset,y+.012,half,gh,pair?.068:dp*.72,h);
                      if(pair)stockItem(I,PR,cell,paint,t+half,inn+.092,y+.012,half,gh,.067,h);
                    }else I(paint,t+w,inn-.02,y+.012+gh,w,gh,dp*.72);
                  } t += w * 2 + (detail?.008:.012) + ((h >>> 20) % 3) * (detail?.008:.012); } } } };
            // a stepped stand along a side wall: three steps rising to the wall, running back into the shop; fill(t, inn, y, k) sets a thing on it
            const stand3 = (sd, fill, wood = 'c|#a98a62') => { const i0 = 0.35, i1 = D - (cell === 1 ? 0.5 : 0.75); if (i1 - i0 < 0.6) return; for (let st = 0; st < 3; st++) { const t = sd < 0 ? a0 + 0.2 + (2 - st) * 0.34 : a1 - 0.2 - (2 - st) * 0.34, y = fl + 0.3 + st * 0.26;
                I(wood, t, (i0 + i1) / 2, y - 0.014, 0.17, 0.014, (i1 - i0) / 2); if (st === 0) for (const inn of [i0 + 0.05, i1 - 0.05]) I(`c|${shade(wood.slice(2), -0.25)}`, sd < 0 ? a0 + 0.54 : a1 - 0.54, inn, fl + (0.3 + 0.52) / 2, 0.5, (0.3 + 0.52) / 2, 0.02);
                for (let inn = i0 + 0.2, k = 0; inn < i1 - 0.1; inn += 0.4, k++) fill(t, inn, y, k + st * 10 + (sd > 0 ? 50 : 0)); } };
            // the row of price slips, hung on a line behind the shutter box
            const slips = (words, bg, fg, face, innS = 0.34) => { if (!japanese) return; const n = Math.max(3, Math.min(8, Math.round(Lr / 0.62))); I('c|#6d7275', (a0 + a1) / 2, innS, yc - 0.035, Lr / 2 - 0.1, 0.004, 0.004);
              for (let k = 0; k < n; k++) { const t = a0 + 0.3 + (Lr - 0.6) * (k + 0.5) / n, wd = words[(k + (b.seed >>> 5)) % words.length], q = R(t, innS, yc - 0.05 - 0.19); fine.box(`s|${wd}|${bg}|${fg}|v|${face}`, q[0], q[1], q[2], e.dx * sg, e.dz * sg, 0.062, 0.19, 0.002); } };
            // the counter with the till on it, in a back corner
            const counter = (sd, top = 'c|#c9b48a', body = 'c|#8a6a48') => { const t = sd < 0 ? a0 + 0.62 : a1 - 0.62, inn = D - 0.72; I(body, t, inn, fl + 0.42, 0.45, 0.42, 0.24,true,body==='c|#8a6a48'?1:0); I(top, t, inn, fl + 0.855, 0.48, 0.016, 0.27); I('c|#2f3336', t - 0.15, inn + 0.02, fl + 0.96, 0.15, 0.09, 0.14); I('c|#9fd0b8', t - 0.15, inn - 0.1, fl + 1.07, 0.09, 0.035, 0.004); I('c|#e9e6dc', t + 0.22, inn, fl + 0.9, 0.1, 0.03, 0.12); return [t, inn]; };
            // the basket for the takings, hung from the ceiling on a line (a greengrocer's and a fishmonger's till)
            const zaru = (t, inn) => { I('c|#3a3d40', t, inn, (yc + fl + 1.62) / 2, 0.003, (yc - fl - 1.62) / 2, 0.003); PR('c|#3f7fd0', t, inn, fl + 1.5, fl + 1.62, 0.09, 8, 0.13); };
            { const tm = (a0 + a1) / 2 + Lr * 0.18, yk = yc - 0.32; I('c|#2f3336', tm, D - 0.02, yk, 0.14, 0.14, 0.014); I('c|#f6f6f1', tm, D - 0.036, yk, 0.12, 0.12, 0.003); I('c|#1d1b19', tm + 0.025, D - 0.041, yk + 0.02, 0.035, 0.007, 0.002); I('c|#1d1b19', tm, D - 0.041, yk + 0.04, 0.006, 0.05, 0.002);   // the clock on the back wall
              const sT = (b.seed >>> 6) & 1 ? a0 + 0.008 : a1 - 0.008, ic = Math.min(D - 0.5, D * 0.42); I('c|#fdfdf8', sT, ic, fl + 1.55, 0.15, 0.21, 0.004, false); I('c|#c8372b', sT, ic, fl + 1.72, 0.15, 0.04, 0.005, false); for (let r2 = 0; r2 < 4; r2++) I('c|#8d9296', sT, ic, fl + 1.62 - r2 * 0.07, 0.12, 0.004, 0.005, false);               // a calendar on a side wall
              const sP = sT < (a0 + a1) / 2 ? a1 - 0.008 : a0 + 0.008; for (let k = 0; k < 2; k++) { const ip = 0.5 + k * 0.62; if (ip < D - 0.4) {
                if(detail){
                  const dir=(sP<(a0+a1)/2?1:-1),orientation=(e.dx*e.nz-e.dz*e.nx>0?1:-1)*dir;
                  printSheet(batch,(u,y)=>R(sP+dir*.01,ip+u*orientation,y),0,fl+1.5,.21,.30,
                    1+2*((b.seed+k)&1),b.seed,cell,k,Math.round(sP*10));
                  continue;
                }
                I(`c|${['#f4f1e6', '#f6ecc4', '#e9eef2'][(b.seed >>> (4 + k)) % 3]}`, sP, ip, fl + 1.5, 0.21, 0.3, 0.004, false); I(`c|${['#d94b3d', '#3d7fd9', '#4fa35c', '#e8a53a'][(b.seed >>> (8 + k * 2)) % 4]}`, sP, ip, fl + 1.72, 0.21, 0.06, 0.005, false); I(`c|${['#e9b4a0', '#b7d9a0', '#f1dc8a', '#8fb7d9'][(b.seed >>> (11 + k)) % 4]}`, sP, ip, fl + 1.5, 0.16, 0.1, 0.005, false); } } }   // posters on the other
            // shelves standing at t, running back into the shop (against a side wall, or free on the floor as a gondola with stock on both faces)
            const rackAlong = (t, goods, frameK = 'c|#f1efe6', i0 = 0.3, i1 = D - 0.5, maxS = 4, salt = 0) => { const nS = Math.min(maxS, Math.floor((yc - fl - 0.5) / 0.42)); if (i1 - i0 < 0.6 || nS < 1) return;
              for (const inn of [i0, (i0 + i1) / 2, i1]) I(frameK, t, inn, fl + (0.3 + nS * 0.42) / 2, 0.15, (0.3 + nS * 0.42) / 2, 0.016);
              for (let s2 = 0; s2 < nS; s2++) { const y = fl + 0.3 + s2 * 0.42; I(frameK, t, (i0 + i1) / 2, y, 0.15, 0.012, (i1 - i0) / 2);
                if (!detail) {
                for (let inn = i0 + 0.05, k = 0; inn < i1 - 0.1; k++) { const h = hh(k + s2 * 30 + salt, 8), w = goods.w[0] + (h % 100) / 100 * goods.w[1], gh = goods.h[0] + ((h >>> 8) % 100) / 100 * goods.h[1]; if (h % 8) I(`c|${dull(goods.c[(h >>> 16) % goods.c.length], 0.18 + ((h >>> 3) % 4) * 0.07)}`, t, inn + w, y + 0.012 + gh, 0.11, gh, w); inn += w * 2 + 0.012; }
                  continue;
                }
                // Side racks and centre aisles: reserve the upright on both sides.
                // Keep the same full-depth footprint for stock visible from either side.
                for(let bay=0;bay<2;bay++){
                  const span=(i1-i0)/2,end=i0+(bay+1)*span-.024;
                  for(let p=i0+bay*span+.024,k=0;p<end-.06;k++){
                    const hash=hh(k+s2*30+salt+bay*137,8);
                    const w=Math.min((end-p)*.5,goods.w[0]+(hash%100)*.01*goods.w[1]);
                    const gh=goods.h[0]+((hash>>>8)%100)*.01*goods.h[1];
                    if(hash%8){
                      const paint='c|'+dull(goods.c[(hash>>>16)%goods.c.length],.18+((hash>>>3)%4)*.07);
                      const depth=.099+((hash>>>22)&3)*.009;
                      const base=y+.012;
                      if(cell===8 && hash%5===1){
                        const r=Math.min(w*.94,depth);
                        PR(paint,t,p+w,base,base+gh*1.67,r,8);
                        PR('c|#ebe6db',t,p+w,base+gh*1.67,base+gh*2,r*.64,8);
                      }else{
                        I(paint,t,p+w,base+gh,depth,gh,w);
                        if(cell===2 && hash%3===1){
                          const side=salt>=300?-1:1;
                          I('c|#d8c9a1',t+side*(depth+.001),p+w,base+gh*1.55,.001,.009,w*.83);
                        }
                      }
                    }
                    p+=w*2+.012;
                  }
                }
              }
            };
            const tableR = (t, inn, r = 0.3, h = 0.7, top = 'c|#8a6a48') => { PR('c|#3a3d40', t, inn, fl, fl + 0.025, r * 0.62, 8); PR('c|#3a3d40', t, inn, fl + 0.025, fl + h, 0.025, 6); PR(top, t, inn, fl + h, fl + h + 0.03, r, 12); };
            const chair = (t, inn, dt, di, seat = 'c|#6b4a35') => { I(seat, t, inn, fl + 0.44, 0.19, 0.02, 0.19); for (const a of [-1, 1]) for (const c2 of [-1, 1]) I('c|#3a3d40', t + a * 0.16, inn + c2 * 0.16, fl + 0.21, 0.014, 0.21, 0.014); I(seat, t + dt * 0.18, inn + di * 0.18, fl + 0.7, dt ? 0.014 : 0.19, 0.2, di ? 0.014 : 0.19); for (const a of [-1, 1]) I('c|#3a3d40', t + dt * 0.18 + (dt ? 0 : a * 0.17), inn + di * 0.18 + (di ? 0 : a * 0.17), fl + 0.48, 0.012, 0.05, 0.012); };
            const stool = (t, inn, seat = 'c|#7a2a22') => { PR('c|#3a3d40', t, inn, fl, fl + 0.02, 0.15, 8, detail ? .129 : .15, 2); PR('c|#8d9296', t, inn, fl + 0.02, fl + 0.6, 0.02, 6, .02, 2); PR(seat, t, inn, fl + 0.6, fl + 0.66, 0.16, 10); };
            const pendant = (t, inn, drop = 0.6, col = 'c|#2f3336') => { I('c|#3a3d40', t, inn, yc - drop / 2, 0.003, drop / 2, 0.003); if(detail){
                const h=yc-drop;
                PR('c|#3e3530',t,inn,h,h+.063,.032,8);
                PR(col,t,inn,h-.057,h,.115,16,.037);
                PR(col,t,inn,h-.124,h-.057,.157,16,.115);
                PR('c|#a47a4f',t,inn,h-.134,h-.124,.16,16);
                PR('entryLamp',t,inn,h-.158,h-.135,.101,12,.147);
                contact?.pool(t,inn,.78);
                return;
              }
              PR(col, t, inn, yc - drop - 0.13, yc - drop, 0.16, 10, 0.05); PR('gl|#ffe6b0', t, inn, yc - drop - 0.15, yc - drop - 0.13, 0.085, 8); };
            const tm = (a0 + a1) / 2, wide = Lr > 4.2, deepR = D > 2.1;
            if (cell === 7) {
              counter(1, 'c|#eceeea','c|#495761');
              for (let j=0; j<(wide?3:1); j++) chair(a0+.65+j*.53, .63, 0, 1, 'c|#528281');
            } else if (cell === 4 || cell === 9 || cell === 10) {                                                                            // izakaya, sushi, soba: the timber counter and its stools, bottles on the shelf behind, tables, the bill of fare in slips along the wall, warm lamps
              const wd = detail && noodles?'c|#703428':'c|#5a4030', pale = detail && noodles?'c|#c05336':'c|#c9a36a', sdC = (b.seed >>> 6) & 1 ? 1 : -1, ca = sdC < 0 ? a0 + 0.3 : tm + 0.1, cb = sdC < 0 ? tm - 0.1 : a1 - 0.3, cm = (ca + cb) / 2, ci = D - 0.75;
              for (const t of [a0 + 0.012, a1 - 0.012]) I(wd, t, D / 2, fl + 0.42, 0.012, 0.42, D / 2); I(wd, tm, D - 0.012, fl + 0.42, Lr / 2, 0.42, 0.012);
              I(wd, cm, ci, fl + 0.5, (cb - ca) / 2, 0.5, 0.2); I(pale, cm, ci - 0.04, fl + 1.02, (cb - ca) / 2 + 0.03, 0.022, 0.28);
              if(detail && cb-ca>.55){
                // Recessed toe kick, vertical oak boards and a supported brass foot rail.
                const count=Math.ceil((cb-ca)/.155),step=(cb-ca)/count;
                for(let j=0;j<count;j++)I(['c|#825338','c|#774b32','c|#8d5b38'][hh(j,92)%3],
                  ca+(j+.5)*step,ci-.211,fl+.535,step*.5-.003,.449,.011,true,1);
                I('c|#ac8859',cm,ci-.335,fl+.176,(cb-ca)*.5,.014,.014,true,2);
                const posts=Math.ceil((cb-ca)/1.1);
                for(let j=0;j<=posts;j++)I('c|#856440',ca+.08+(cb-ca-.16)*j/posts,ci-.276,fl+.176,.012,.012,.055,true,2);
                I('entryLamp',cm,ci-.251,fl+.993,(cb-ca)*.48,.005,.014);
                contact?.pool(cm,ci-.47,Math.min(1.45,(cb-ca)*.48));
              }
              for (let k = 0, n = Math.max(2, Math.round((cb - ca) / 0.55)); k < n; k++) { const t = ca + (cb - ca) * (k + 0.5) / n; stool(t, ci - 0.5, 'c|#3a2f25'); if (k % 2 === 0) { PR('c|#f4f1e6', t, ci - 0.12, fl + 1.045, fl + 1.06, 0.07, 9); I('c|#2b2622', t + 0.12, ci - 0.1, fl + 1.05, 0.006, 0.004, 0.09); } else PR(cell === 9 ? 'c|#27406b' : 'c|#e9dcc0', t, ci - 0.1, fl + 1.045, fl + 1.13, 0.032, 8); }
              if (cell === 9) { I('c|#cfe2e6', cm, ci + 0.02, fl + 1.11, (cb - ca) / 2 - 0.1, 0.07, 0.11); I(wd, cm, ci + 0.02, fl + 1.185, (cb - ca) / 2 - 0.08, 0.008, 0.12); for (let t = ca + 0.2, k = 0; t < cb - 0.2; t += 0.13, k++) I(`c|${['#b23a32', '#f4ece0', '#e98a6a', '#e9d98a', '#d9534f', '#f1f1ee'][k % 6]}`, t, ci + 0.02, fl + 1.075, 0.045, 0.018, 0.035); }   // the glass case of fish on the counter
              if(detail && cell===10 && cb-ca>.8){
                kitchen(I,PR,ca,cb,D,fl,yc,noodles,b.seed);
                stats.kitchens++;
              } else if(detail && cb-ca>.55) {
                const inn=D-.152, half=(cb-ca)/2;
                const rows=Math.min(3,1+Math.floor((yc-fl-1.58)/.36));
                // The shelf standards carry the load and space bottles off the ends.
                for(const x of [ca+.02,cb-.02])if(rows>0)
                  I(wd,x,D-.037,fl+1.17+rows*.18,.018,rows*.18,.029);
                for(let row=0;row<rows;row++){
                  const y=fl+1.25+row*.36;
                  I(wd,cm,inn,y,half,.015,.14);
                  I('c|#a77548',cm,inn-.145,y-.005,half,.019,.006);
                  if(row)I('entryLamp',cm,inn-.08,y-.019,half-.044,.004,.012);
                  for(let t=ca+.08,k=0;t<cb-.08;t+=.085+(k%3)*.015,k++){
                    const h=hh(k+row*50,71);
                    if(h%7===0)continue;
                    const colour=['#456042','#684325','#c7a05e','#344c65','#6c3729','#395332'][h%6];
                    const height=.196+((h>>>5)%10)*.011, r=.029+(h%4)*.002;
                    const z=inn+((h>>>8)%5-2)*.013, base=y+.015;
                    lit.bottle(t,z,base,height,r,'c|'+colour,h%3?'c|#b08a52':'c|#503528',
                      h%4?'c|#eddbad':'c|#be7851');
                  }
                }
              } else { const dp = 0.14, inn = D - dp - 0.012; for (let s2 = 0; s2 < 3; s2++) { const y = fl + 1.25 + s2 * 0.36; if (y > yc - 0.32) break; I(wd, cm, inn, y, (cb - ca) / 2, 0.012, dp); for (let t = ca + 0.07, k = 0; t < cb - 0.07; t += 0.085 + (k % 3) * 0.015, k++) { const h = hh(k + s2 * 50, 71), c = ['#3f5a36', '#5a3a26', '#e6e2d4', '#27406b', '#7a2a22', '#c9a36a'][h % 6]; if (h % 7 === 0) continue; PR(`c|${c}`, t, inn, y + 0.012, y + 0.19, 0.032, 7); PR(`c|${c}`, t, inn, y + 0.19, y + 0.27, 0.032, 7, 0.012); I('c|#f1ead8', t, inn - 0.033, y + 0.11, 0.022, 0.04, 0.002); } } }
              for (let k = 0, n = D > 2.6 ? 2 : 1; k < n; k++) { const t = sdC < 0 ? a1 - 0.85 : a0 + 0.85, inn = 0.8 + k * 1.15; if (inn > D - 0.6) break; I(pale, t, inn, fl + 0.69, 0.36, 0.02, 0.3); for (const a of [-1, 1]) for (const c2 of [-1, 1]) I(wd, t + a * 0.31, inn + c2 * 0.25, fl + 0.335, 0.022, 0.335, 0.022); chair(t, inn - 0.5, 0, -1, wd); chair(t, inn + 0.5, 0, 1, wd); PR('c|#3a2f25', t, inn, fl + 0.71, fl + 0.8, 0.035, 8); pendant(t, inn, 0.5, 'c|#e9dcc0'); }
              if(detail && noodles){
                I('c|#413b38',cm,ci-.23,yc-.175,(cb-ca)*.43,.034,.055);
                I('entryLamp',cm,ci-.23,yc-.214,(cb-ca)*.406,.008,.045);
              } else {
              pendant(cm - (cb - ca) * 0.25, ci - 0.2, 0.45, 'c|#e9dcc0'); pendant(cm + (cb - ca) * 0.25, ci - 0.2, 0.45, 'c|#e9dcc0');
              }
              if (!noodles) slips(cell === 9 ? ['まぐろ', 'いか', 'たこ', 'えび', 'あなご', '玉子', 'こはだ'] : cell === 10 ? ['もり', 'かけ', '天ぷら', 'きつね', '月見', 'カレー', 'ざる'] : ['やきとり', 'もつ煮', '冷奴', '枝豆', '刺身', 'おでん', '焼魚'], '#f6efd8', '#2b2622', 'HK Brush', detail ? D - .32 : D - .05);
            } else if (cell === 11 || cell === 12 || cell === 19) {                                                                   // tea, liquor, sweets: old shelving round the walls, the counter case, what stands on the floor
              const wd = 'c|#5a4030', cans = cell === 11 ? ['#2f5a44', '#c9a13a', '#1f1c19', '#7a2a22', '#e6dcc2', '#3f6a4a'] : cell === 12 ? ['#3f5a36', '#5a3a26', '#e6e2d4', '#27406b', '#2b2622', '#c9a36a'] : ['#e9a0b4', '#f1ead8', '#7a2a22', '#c9a36a', '#b7d9a0', '#f6efe0'];
              const shelfRow = (ta, tb, inn, y, salt) => { I(wd, (ta + tb) / 2, inn, y, (tb - ta) / 2, 0.014, 0.15); for (let t = ta + 0.08, k = 0; t < tb - 0.08; k++) { const h = hh(k + salt, 81), c = `c|${dull(cans[h % 6], 0.15)}`;
                  if (cell === 12) { PR(c, t, inn, y + 0.014, y + 0.2, 0.036, 7); PR(c, t, inn, y + 0.2, y + 0.29, 0.036, 7, 0.013); I('c|#f1ead8', t, inn - 0.037, y + 0.12, 0.025, 0.045, 0.002); t += 0.095; }
                  else if (cell === 11) { PR(c, t, inn, y + 0.014, y + 0.17 + (h >>> 4) % 2 * 0.05, 0.055, 10); PR('c|#2b2622', t, inn, y + 0.17 + (h >>> 4) % 2 * 0.05, y + 0.185 + (h >>> 4) % 2 * 0.05, 0.057, 10); t += 0.15; }
                  else { I(c, t + 0.03, inn, y + 0.014 + 0.04 + (h >>> 4) % 3 * 0.02, 0.085, 0.04 + (h >>> 4) % 3 * 0.02, 0.1); I('c|#b23a32', t + 0.03, inn - 0.101, y + 0.06, 0.012, 0.04 + (h >>> 4) % 3 * 0.02, 0.002); t += 0.21; } } };
              for (let s2 = 0; s2 < 4; s2++) { const y = fl + 0.45 + s2 * 0.4; if (y > yc - 0.34) break; shelfRow(a0 + 0.15, a1 - 0.15 - (wide ? 1.1 : 0), D - 0.17, y, s2 * 40); }
              for (const t of [a0 + 0.15, tm - (wide ? 0.55 : 0), a1 - 0.15 - (wide ? 1.1 : 0)]) I(wd, t, D - 0.17, fl + 0.95, 0.018, 0.95, 0.15);
              if (deepR) { const hw3 = Math.min(0.8, Lr / 2 - 1.0), inn = D * 0.55; I(wd, tm, inn, fl + 0.4, hw3, 0.4, 0.26); I('c|#cfe2e6', tm, inn, fl + 0.95, hw3 - 0.01, 0.15, 0.25); I(wd, tm, inn, fl + 1.11, hw3 + 0.01, 0.012, 0.27);                                         // the counter case
                for (let a = 0, n = Math.max(2, Math.round(hw3 * 2 / 0.2)); a < n; a++) for (let d2 = 0; d2 < 2; d2++) { const t = tm - hw3 + 0.12 + a * (hw3 * 2 - 0.24) / (n - 1), c = `c|${dull(cans[(a + d2 * 2) % 6], 0.1)}`; if (cell === 19) for (let j = 0; j < 3; j++) PR(c, t - 0.045 + j * 0.045, inn - 0.1 + d2 * 0.2, fl + 0.82, fl + 0.86, 0.022, 7, 0.014); else I(c, t, inn - 0.1 + d2 * 0.2, fl + 0.85, 0.06, 0.035, 0.06); } }
              if (cell === 12) { for (let k = 0; k < 5; k++) I(['c|#d1b23a', 'c|#b23a32', 'c|#2f6a4a'][k % 3], a0 + 0.5 + (k % 2) * 0.05, 0.55 + Math.floor(k / 3) * 0.5, fl + 0.15 + (k % 3) * 0.3, 0.23, 0.15, 0.17); { const t = a1 - 0.6, inn = 0.6; PR('c|#e6dcc2', t, inn, fl, fl + 0.55, 0.3, 12, 0.33); PR('c|#d9c9a0', t, inn, fl + 0.55, fl + 0.6, 0.33, 12, 0.3); I('c|#b23a32', t, inn - 0.32, fl + 0.3, 0.16, 0.14, 0.004); for (const y of [0.1, 0.45]) PR('c|#8a6a48', t, inn, fl + y, fl + y + 0.03, 0.335, 12); } }   // beer cases, a straw-wrapped cask
              if (cell === 11) for (let k = 0; k < 3; k++) { const t = a0 + 0.55 + k * 0.62; if (t < tm - 0.5 || !wide) { I('c|#8a6a48', t, 0.6, fl + 0.24, 0.26, 0.24, 0.2); I('c|#2b2622', t, 0.6, fl + 0.49, 0.265, 0.012, 0.205); I('c|#f1ead8', t, 0.395, fl + 0.26, 0.12, 0.1, 0.002); } }                                             // tea chests
              if (cell === 19 && deepR) { const t = a1 - 0.75, inn = 0.75; I('c|#b23a32', t, inn, fl + 0.4, 0.55, 0.02, 0.22); for (const a of [-1, 1]) for (const c2 of [-1, 1]) I(wd, t + a * 0.48, inn + c2 * 0.17, fl + 0.19, 0.022, 0.19, 0.022); PR('c|#f4f1e6', t - 0.2, inn, fl + 0.42, fl + 0.44, 0.07, 9); PR('c|#2f5a44', t + 0.1, inn, fl + 0.42, fl + 0.5, 0.03, 8); }   // the bench with its red cloth, a plate and a cup on it
              if (wide) counter(1, 'c|#c9a36a', wd); pendant(tm - Lr * 0.2, D * 0.45, 0.45, 'c|#e9dcc0'); pendant(tm + Lr * 0.2, D * 0.45, 0.45, 'c|#e9dcc0');
            } else
            if (cell === 2) {                                                                                                         // bookshop: shelves of spines round three walls, a table of piled books, the till
              const books = { w: [0.022, 0.03], h: [0.1, 0.05], c: ['#7a2a22', '#27406b', '#2f5a44', '#e6dcc6', '#c9a36a', '#3a2f25', '#b23a32', '#5a3a5a', '#d9d4c4', '#e8b53a', '#1f2a33'] }, wd = 'c|#6b5140';
              rackBack(a0 + 0.15, a1 - 0.15, books, wd, wd); for (const sd of [-1, 1]) rackAlong(sd < 0 ? a0 + 0.17 : a1 - 0.17, books, wd, 0.75, D - 0.4, 4, sd > 0 ? 300 : 0);
              if (deepR && Lr > 3.4) { const hw3 = Math.min(0.75, Lr / 2 - 1.0); I(wd, tm, D * 0.5, fl + 0.34, hw3, 0.34, 0.32); for (let k = 0; k < 8; k++) { const h = hh(k, 21), n = 2 + h % 4; for (let j = 0; j < n; j++) I(`c|${dull(books.c[(h >>> (3 + j)) % 11], 0.2)}`, tm + (k % 4 - 1.5) * hw3 * 0.46, D * 0.5 + (k < 4 ? -0.15 : 0.15), fl + 0.695 + j * 0.03, 0.085, 0.014, 0.12); } }
              if (wide) counter(1);
            } else if (cell === 3) {                                                                                                  // café: the counter with its stools and machine, cups on the shelf behind, tables by the window under hanging lamps
              const wd = 'c|#4a3222', ca = a0 + 0.35, cb = a1 - (wide ? 1.2 : 0.35), cm = (ca + cb) / 2, ci = D - 0.7;
              for (const t of [a0 + 0.012, a1 - 0.012]) I(wd, t, D / 2, fl + 0.45, 0.012, 0.45, D / 2); I(wd, tm, D - 0.012, fl + 0.45, Lr / 2, 0.45, 0.012);                                               // boarded dado
              I(wd, cm, ci, fl + 0.5, (cb - ca) / 2, 0.5, 0.2); I('c|#c9a36a', cm, ci - 0.03, fl + 1.015, (cb - ca) / 2 + 0.03, 0.02, 0.26); I('c|#b9bdbf', ca + 0.35, ci, fl + 1.2, 0.22, 0.17, 0.16); I('c|#2f3336', ca + 0.35, ci - 0.165, fl + 1.16, 0.12, 0.05, 0.004);
              for (let k = 0, n = Math.max(2, Math.round((cb - ca) / 0.6)); k < n; k++) { stool(ca + (cb - ca) * (k + 0.5) / n, ci - 0.48); if (k % 2) { PR('c|#f4f1e6', ca + (cb - ca) * (k + 0.5) / n, ci - 0.1, fl + 1.035, fl + 1.1, 0.04, 8); } }
              { const dp = 0.14, inn = D - dp - 0.012; for (let s2 = 0; s2 < 2; s2++) { const y = fl + 1.5 + s2 * 0.34; if (y > yc - 0.3) break; I(wd, cm, inn, y, (cb - ca) / 2, 0.012, dp); for (let t = ca + 0.08, k = 0; t < cb - 0.08; t += 0.11 + (k % 3) * 0.02, k++) { const h = hh(k + s2 * 50, 31); if (h % 5) PR(['c|#f4f1e6', 'c|#7a4a2f', 'c|#c9a36a', 'c|#2f5a44', 'c|#e9dcc0'][h % 5], t, inn, y + 0.012, y + 0.08 + (h >>> 4) % 3 * 0.05, 0.033, 7); } } }
              for (let k = 0, n = wide ? 3 : 2; k < n && deepR; k++) { const t = a0 + 0.75 + (Lr - 1.5) * (n > 1 ? k / (n - 1) : 0.5), inn = 0.75 + (k % 2) * 0.25; if (Math.abs(t - tm) < 0.5) continue; tableR(t, inn, 0.3, 0.7, 'c|#7a5a40'); chair(t - 0.5, inn, -1, 0); chair(t + 0.5, inn, 1, 0); pendant(t, inn, 0.55 + (k % 2) * 0.1, ['c|#2f3336', 'c|#b5623f', 'c|#e9dcc0'][(b.seed >>> 9) % 3]); PR('c|#f4f1e6', t + 0.1, inn, fl + 0.73, fl + 0.8, 0.035, 8); }
            } else if (cell === 6) {                                                                                                  // bakery: baskets of bread on stepped stands, the glass counter of pastries, racks of loaves behind
              const bread = (t, inn, y, k) => { const h = hh(k, 41), kb = h % 3, c = ['#b8792f', '#c98a3a', '#a86a26', '#d9a45a', '#8a5a2a'][(h >>> 3) % 5]; I('c|#b9955c', t, inn, y + 0.03, 0.15, 0.03, 0.17);
                if (kb === 0) for (let a = 0; a < 3; a++) for (let d2 = 0; d2 < 2; d2++) PR(`c|${shade(c, (a % 2) * 0.08)}`, t + (a - 1) * 0.095, inn + (d2 - 0.5) * 0.16, y + 0.06, y + 0.13, 0.05, 7, 0.03);
                else if (kb === 1) for (let a = 0; a < 4; a++) I(`c|${c}`, t + (a - 1.5) * 0.065, inn, y + 0.09 + a * 0.004, 0.025, 0.025, 0.16);
                else for (let a = 0; a < 2; a++) { I(`c|${c}`, t + (a - 0.5) * 0.15, inn, y + 0.1, 0.06, 0.045, 0.12); I(`c|${shade(c, 0.15)}`, t + (a - 0.5) * 0.15, inn, y + 0.15, 0.05, 0.012, 0.11); }
                I('c|#fffdf2', t, inn + 0.165, y + 0.16, 0.05, 0.035, 0.003); };
              for (const sd of [-1, 1]) stand3(sd, bread, 'c|#c9a36a');
              rackBack(a0 + 0.2, a1 - 0.2 - (wide ? 1.1 : 0), { w: [0.08, 0.06], h: [0.05, 0.05], c: ['#b8792f', '#c98a3a', '#a86a26', '#d9a45a', '#e9d2a0'] }, 'c|#6b5140', 'c|#c9a36a');
              if (deepR) { const hw3 = Math.min(0.8, Lr / 2 - 1.0), inn = D * 0.55; I('c|#f1e9d6', tm, inn, fl + 0.42, hw3, 0.42, 0.26); I('c|#8d9296', tm, inn, fl + 1.17, hw3 + 0.01, 0.012, 0.28); I('c|#e9ebea', tm, inn, fl + 0.85, hw3 - 0.01, 0.012, 0.25); I('gl|#fff0d0', tm, inn + 0.18, fl + 1.15, hw3 - 0.05, 0.008, 0.015); for (const sgn of [-1, 1]) I('c|#8d9296', tm + sgn * (hw3 - 0.012), inn - 0.25, fl + 1.0, 0.012, 0.16, 0.012);
                shopPanes.quad(R(tm - hw3, inn - 0.262, fl + 0.84), R(tm + hw3, inn - 0.262, fl + 0.84), R(tm + hw3, inn - 0.262, fl + 1.16), R(tm - hw3, inn - 0.262, fl + 1.16), [0, 0, 1, 1], [e.nx, 0, e.nz]);
                for (let a = 0, n = Math.round(hw3 * 2 / 0.22); a < n; a++) for (let d2 = 0; d2 < 2; d2++) PR(['c|#c98a3a', 'c|#e9d2a0', 'c|#7a4a2f', 'c|#d9a45a', 'c|#e9a0a0'][(a + d2 * 2 + (b.seed >>> 6)) % 5], tm - hw3 + 0.12 + a * (hw3 * 2 - 0.24) / Math.max(1, n - 1), inn - 0.1 + d2 * 0.2, fl + 0.865, fl + 0.92, 0.05, 7, 0.035); }
              if (wide) counter(1, 'c|#e9d9b0', 'c|#c9a36a');
            } else if (cell === 8 || cell === 18) {                                                                                   // chemist, stationer: stock on every wall and on gondolas down the floor, cards hanging over the aisles
              const goods = cell === 8 ? { w: [0.04, 0.05], h: [0.05, 0.08], c: ['#f4f4f1', '#1f8a4c', '#2f6fb0', '#d1332b', '#f1dc8a', '#e9a0b4', '#9fd0e6', '#f4f4f1', '#7fb24a'] } : { w: [0.03, 0.05], h: [0.04, 0.09], c: ['#e8b53a', '#27406b', '#d1432f', '#f4f1e6', '#2f4a3d', '#e9a0b4', '#3d7fd9', '#7a4fb0', '#2b2622', '#f29a4a'] }, fr = cell === 8 ? 'c|#f1f3f1' : 'c|#d9c9a0';
              rackBack(a0 + 0.15, a1 - 0.15 - (wide ? 1.15 : 0), goods, fr, fr); for (const sd of [-1, 1]) rackAlong(sd < 0 ? a0 + 0.17 : a1 - 0.17, goods, fr, 0.75, D - 0.45, 4, sd > 0 ? 300 : 0);
              if (deepR) for (let k = 0, n = Lr > 5.2 ? 2 : Lr > 3.8 ? 1 : 0; k < n; k++) rackAlong(tm + (n > 1 ? (k - 0.5) * 1.5 : 0.75), goods, fr, 0.7, D - 0.9, 3, 600 + k * 100);
              if (wide) { const [t, inn] = counter(1, 'c|#e9ebea', 'c|#f4f4f1'); if (cell === 8) { I('c|#1f8a4c', t, D - 0.02, fl + 1.75, 0.3, 0.1, 0.006); I('c|#f4f4f1', t, D - 0.03, fl + 1.75, 0.1, 0.03, 0.003); I('c|#f4f4f1', t, D - 0.03, fl + 1.75, 0.03, 0.08, 0.003); } }
              for (let k = 0, n = Math.max(2, Math.round(Lr / 1.1)); k < n; k++) { const t = a0 + Lr * (k + 0.5) / n, inn = 0.6 + (k % 2) * 0.5; I('c|#3a3d40', t, inn, yc - 0.12, 0.002, 0.12, 0.002); I(`c|${['#d1332b', '#e8b53a', '#1f8a4c', '#2f6fb0'][(k + (b.seed >>> 4)) % 4]}`, t, inn, yc - 0.36, 0.17, 0.12, 0.003); I('c|#fffdf2', t, inn - 0.004, yc - 0.36, 0.12, 0.05, 0.002); }
            } else if (cell === 13) {                                                                                                 // clothes: garments on rails down both walls, figures in the window, folded stock on a table
              const cl = ['#7a8fa6', '#b9a27c', '#3a3d40', '#a05a4a', '#e6dcc6', '#5a6b4f', '#27406b', '#c9b8a0', '#7a2a3a', '#d9d4c4', '#8a7a9a'];
              for (const sd of [-1, 1]) { const t = sd < 0 ? a0 + 0.3 : a1 - 0.3, i0 = 0.7, i1 = D - 0.35; if (i1 - i0 < 0.5) continue; I('c|#c9cdce', t, (i0 + i1) / 2, fl + 1.62, 0.012, 0.012, (i1 - i0) / 2); for (const inn of [i0, i1]) I('c|#c9cdce', t, inn, fl + 0.81, 0.014, 0.81, 0.014);
                for (let inn = i0 + 0.06, k = 0; inn < i1 - 0.04; inn += 0.055 + (k % 3) * 0.012, k++) { const h = hh(k + (sd > 0 ? 100 : 0), 51), len = 0.3 + (h % 4) * 0.07, c = dull(cl[(h >>> 3) % 11], 0.15); I(`c|${c}`, t, inn, fl + 1.56 - len, 0.2 - (h >>> 8) % 3 * 0.02, len, 0.012); I('c|#3a3d40', t, inn, fl + 1.585, 0.02, 0.022, 0.003); } }
              for (let k = 0, n = wide ? 2 : 1; k < n; k++) { const t = a0 + 0.75 + k * (Lr - 1.5), inn = 0.42, c = dull(cl[(b.seed >>> (5 + k * 3)) % 11], 0.1), c2 = dull(cl[(b.seed >>> (9 + k * 2)) % 11], 0.1); PR('c|#3a3d40', t, inn, fl, fl + 0.03, 0.16, 8); PR('c|#c9cdce', t, inn, fl + 0.03, fl + 0.75, 0.018, 6);       // figures in the window
                PR(`c|${c2}`, t, inn, fl + 0.45, fl + 0.95, 0.15, 8, 0.13); PR(`c|${c}`, t, inn, fl + 0.95, fl + 1.3, 0.13, 8, 0.19); PR(`c|${c}`, t, inn, fl + 1.3, fl + 1.42, 0.19, 8, 0.07); PR('c|#e9dccb', t, inn, fl + 1.42, fl + 1.48, 0.05, 8); PR('c|#e9dccb', t, inn, fl + 1.48, fl + 1.68, 0.085, 8, 0.075); }
              if (deepR && Lr > 3.4) { const hw3 = Math.min(0.65, Lr / 2 - 1.1); I('c|#8a6a48', tm, D * 0.55, fl + 0.36, hw3, 0.36, 0.3); for (let k = 0; k < 6; k++) { const h = hh(k, 53), n = 2 + h % 3; for (let j = 0; j < n; j++) I(`c|${dull(cl[(h >>> (3 + j * 2)) % 11], 0.12)}`, tm + (k % 3 - 1) * hw3 * 0.6, D * 0.55 + (k < 3 ? -0.14 : 0.14), fl + 0.745 + j * 0.05, 0.14, 0.024, 0.11); } }
              if (wide) counter(1); I('c|#b9cdd6', a0 + 0.012, D - 0.5, fl + 1.1, 0.25, 0.75, 0.004, false);                                                                                                  // the long mirror
            } else if (cell === 14) {                                                                                                 // cleaner's: the counter across the shop, the rail of finished work in its bags behind, the price list
              const ci = Math.min(1.3, D * 0.45), ca = a0 + 0.02, cb = a1 - 0.9; I('c|#e9ebea', (ca + cb) / 2, ci, fl + 0.48, (cb - ca) / 2, 0.48, 0.24); I('c|#c9cdce', (ca + cb) / 2, ci - 0.02, fl + 0.975, (cb - ca) / 2 + 0.02, 0.016, 0.28); I('c|#2f6fb0', (ca + cb) / 2, ci - 0.242, fl + 0.6, (cb - ca) / 2, 0.06, 0.002);
              I('c|#2f3336', ca + 0.5, ci, fl + 1.08, 0.15, 0.09, 0.14); I('c|#f4f1e6', cb - 0.4, ci, fl + 1.03, 0.16, 0.035, 0.12);
              for (const inn of D > 2.3 ? [D - 0.45, D - 0.95] : [D - 0.45]) if (inn > ci + 0.5) { I('c|#c9cdce', tm, inn, fl + 1.86, Lr / 2 - 0.1, 0.012, 0.012); for (let t = a0 + 0.2, k = 0; t < a1 - 0.2; t += 0.07 + (k % 4) * 0.012, k++) { const h = hh(k + Math.round(inn * 10), 61), len = 0.36 + (h % 3) * 0.1; I(`c|${dull(['#e9eef2', '#dfe7f2', '#f1ece2', '#e6efd9'][h % 4], 0.05)}`, t, inn, fl + 1.82 - len, 0.014, len, 0.21); I(`c|${dull(['#27406b', '#3a3d40', '#7a2a3a', '#f4f4f1', '#b9a27c', '#5a6b4f'][(h >>> 3) % 6], 0.2)}`, t, inn, fl + 1.8 - len * 0.9, 0.006, len * 0.8, 0.17); } }
              { const sT = a0 + 0.012; I('c|#fdfdf8', sT, Math.min(D - 0.4, ci + 0.7), fl + 1.5, 0.3, 0.36, 0.004, false); for (let r2 = 0; r2 < 7; r2++) I('c|#5a6b7a', sT + 0.001, Math.min(D - 0.4, ci + 0.7), fl + 1.76 - r2 * 0.085, 0.24, 0.008, 0.005, false); I('c|#2f6fb0', sT + 0.001, Math.min(D - 0.4, ci + 0.7), fl + 1.84, 0.3, 0.035, 0.005, false); }
            } else if (cell === 15) {                                                                                                 // barber's: chairs before the mirrors down one wall, the shelf of bottles, the basin, the bench where customers wait
              const sd = (b.seed >>> 6) & 1 ? 1 : -1, tw = sd < 0 ? a0 + 0.012 : a1 - 0.012, tcx = sd < 0 ? a0 + 1.0 : a1 - 1.0, seatK = `c|${['#7a2a22', '#2b2b2b', '#27406b'][(b.seed >>> 8) % 3]}`;
              for (let k = 0, n = D > 2.9 ? 2 : 1; k < n; k++) { const inn = 0.85 + k * 1.2; if (inn > D - 0.5) break;
                I('c|#b9cdd6', tw, inn, fl + 1.5, 0.42, 0.5, 0.004, false); for (const dy of [-0.52, 0.52]) I('c|#c9cdce', tw - sd * 0.002, inn, fl + 1.5 + dy, 0.44, 0.02, 0.008, false); I('c|#e9ebea', tw - sd * 0.12, inn, fl + 0.92, 0.42, 0.016, 0.12, false);
                for (let j = 0; j < 5; j++) PR(['c|#3d7fd9', 'c|#f4f4f1', 'c|#2f5a44', 'c|#e8b53a', 'c|#d1432f'][(j + k) % 5], tw - sd * 0.1, inn - 0.3 + j * 0.14, fl + 0.936, fl + 1.04 + (j % 2) * 0.05, 0.028, 7, 0.02);
                PR('c|#c9cdce', tcx, inn, fl, fl + 0.05, 0.28, 12); PR('c|#aeb3b5', tcx, inn, fl + 0.05, fl + 0.46, 0.06, 8); I(seatK, tcx, inn, fl + 0.52, 0.26, 0.06, 0.26); I(seatK, tcx - sd * 0.27, inn, fl + 0.9, 0.05, 0.33, 0.24); I(seatK, tcx - sd * 0.27, inn, fl + 1.3, 0.04, 0.08, 0.12);
                for (const a of [-1, 1]) { I('c|#c9cdce', tcx, inn + a * 0.28, fl + 0.72, 0.2, 0.02, 0.03); I('c|#c9cdce', tcx + sd * 0.15, inn + a * 0.28, fl + 0.64, 0.015, 0.07, 0.015); } I('c|#c9cdce', tcx + sd * 0.42, inn, fl + 0.3, 0.1, 0.012, 0.16); I('c|#aeb3b5', tcx + sd * 0.33, inn, fl + 0.38, 0.012, 0.1, 0.012); }
              { const tb = sd < 0 ? a1 - 0.3 : a0 + 0.3, i0 = 0.5, i1 = Math.min(D - 0.4, 2.3); if (i1 - i0 > 0.8) { I('c|#3a3d40', tb, (i0 + i1) / 2, fl + 0.42, 0.2, 0.03, (i1 - i0) / 2); I('c|#3a3d40', tb + (sd < 0 ? 0.18 : -0.18), (i0 + i1) / 2, fl + 0.7, 0.025, 0.25, (i1 - i0) / 2); for (const inn of [i0 + 0.08, i1 - 0.08]) I('c|#8d9296', tb, inn, fl + 0.2, 0.16, 0.2, 0.014); I('c|#f4f1e6', tb, i0 + 0.25, fl + 0.47, 0.11, 0.012, 0.15); } }                                     // the waiting bench, a magazine on it
              { const t = sd < 0 ? a1 - 0.75 : a0 + 0.75, inn = D - 0.32; I('c|#f4f6f6', t, inn, fl + 0.42, 0.32, 0.42, 0.26); I('c|#dfe4e6', t, inn - 0.04, fl + 0.85, 0.24, 0.012, 0.17); PR('c|#c9cdce', t, inn + 0.16, fl + 0.85, fl + 1.08, 0.014, 6); I('c|#b9cdd6', t, D - 0.012, fl + 1.5, 0.3, 0.35, 0.004); }                    // the basin and its mirror
              { const q = P(sd < 0 ? e.len - 0.32 : 0.32, 0.24, 0), y0 = base + 1.05; fine.box('c|#3a3d40', q[0] - e.nx * 0.12, y0 - 0.02, q[2] - e.nz * 0.12, e.nx, e.nz, 0.12, 0.015, 0.02); fine.prism('c|#c9cdce', q[0], y0 - 0.08, y0, q[2], 0.075, 10);                                                        // the striped pole by the door, on its bracket
                for (let k = 0; k < 9; k++) fine.prism(['c|#d1332b', 'c|#f4f4f1', 'c|#2f6fb0', 'c|#f4f4f1'][k % 4], q[0], y0 + k * 0.07, y0 + (k + 1) * 0.07, q[2], 0.06, 10); fine.prism('c|#c9cdce', q[0], y0 + 0.63, y0 + 0.7, q[2], 0.075, 10, 0.03); }
            } else
            if (cell === 0) {                                                                                                         // greengrocer
              const basket = (t, inn, y, k) => { const h = hh(k, 3), kindP = h % 7, c = dull(['#d6402f', '#e8862a', '#e8c53a', '#b23a32', '#c9a36a', '#8a5a9a', '#7fb24a'][(h >>> 4) % 7], 0.12);
                I(['c|#c9a36a', 'c|#3f8f5a', 'c|#d9c9a0', 'c|#2f6fb0'][(h >>> 9) % 4], t, inn, y + 0.035, 0.15, 0.035, 0.17);
                if (kindP < 3) for (let a = 0; a < 3; a++) for (let d2 = 0; d2 < 3; d2++) { const cc = `c|${shade(c, ((a + d2) % 3 - 1) * 0.06)}`, px = t + (a - 1) * 0.092, pi = inn + (d2 - 1) * 0.1; PR(cc, px, pi, y + 0.07, y + 0.1, 0.03, 8, 0.046); PR(cc, px, pi, y + 0.1, y + 0.128, 0.046, 8, 0.04); PR(cc, px, pi, y + 0.128, y + 0.148, 0.04, 8, 0.018); }   // (round: a belly, a shoulder, a crown — it was a six-sided cone)
                else if (kindP === 3) for (let a = 0; a < 2; a++) for (let d2 = 0; d2 < 2; d2++) { const cc = ['c|#a8d06a', 'c|#7fb24a', 'c|#e6ecc4'][(h >>> 12) % 3], px = t + (a - 0.5) * 0.15, pi = inn + (d2 - 0.5) * 0.16; PR(cc, px, pi, y + 0.07, y + 0.12, 0.05, 9, 0.078); PR(cc, px, pi, y + 0.12, y + 0.165, 0.078, 9, 0.066); PR(cc, px, pi, y + 0.165, y + 0.195, 0.066, 9, 0.03); }
                else if (kindP === 4) for (let a = 0; a < 5; a++) I(`c|${['#f4f2e8', '#e8862a', '#f4f2e8', '#7fb24a'][(h >>> 12) % 4]}`, t + (a - 2) * 0.055, inn, y + 0.095 + (a % 2) * 0.02, 0.022, 0.022, 0.15);
                else if (kindP === 5) { for (let a = 0; a < 4; a++) I('c|#e8cf3a', t + (a - 1.5) * 0.065, inn + (a % 2 - 0.5) * 0.06, y + 0.09, 0.028, 0.022, 0.085); }
                else for (let a = 0; a < 4; a++) for (let d2 = 0; d2 < 2; d2++) PR('c|#6f9a3a', t + (a - 1.5) * 0.07, inn + (d2 - 0.5) * 0.13, y + 0.07, y + 0.2, 0.03, 5, 0.012);
                I('c|#fffdf2', t, inn + 0.165, y + 0.19, 0.055, 0.04, 0.003); I('c|#c8372b', t, inn + 0.162, y + 0.215, 0.055, 0.012, 0.003); };
              for (const sd of [-1, 1]) stand3(sd, basket);
              rackBack(a0 + 0.2 + (Lr > 4.2 ? 1.0 : 0), a1 - 0.2, { w: [0.1, 0.07], h: [0.07, 0.09], c: ['#c9a36a', '#b98a4a', '#d9c9a0', '#e8862a', '#7fb24a', '#d6402f', '#f1e9c8'] }, 'c|#6b5a48', 'c|#b9a27c');
              if (Lr > 4.2) { const [t, inn] = counter(-1); zaru(t + 0.2, inn - 0.45); }
              for (let k = 0; k < 3; k++) { const t = a1 - 0.5 - (k % 2) * 0.45, inn = D - 0.5 - (k % 2) * 0.05; if (Lr > 3) I('c|#c9a36a', t, inn - 0.55, fl + 0.16 + Math.floor(k / 2) * 0.32, 0.2, 0.16, 0.15); }                    // cartons on the floor
              if (Lr > 3.6 && D > 2.1) { const tm = (a0 + a1) / 2, im = D * 0.52; I('c|#a98a62', tm, im, fl + 0.24, 0.4, 0.24, 0.44); for (let k = 0; k < 4; k++) basket(tm + (k % 2 - 0.5) * 0.38, im + ((k >> 1) - 0.5) * 0.42, fl + 0.48, 90 + k); }   // an island of baskets in the middle
              slips(['トマト', '大根', 'みかん', 'りんご', '白菜', 'ねぎ', 'きゅうり'], '#fffbe0', '#c0392b', 'HK Pop');
            } else if (cell === 1) {                                                                                                  // florist
              const bucket = (t, inn, y, k) => { const h = hh(k, 4), bloom = ['#e85a8a', '#f2c53a', '#f4f4f1', '#d94b3d', '#9a6ad0', '#f29a4a', '#f7b6c8'][h % 7];
                if ((h >>> 3) % 4 === 0) { PR('c|#b5623f', t, inn, y, y + 0.13, 0.075, 8, 0.1); PR('c|#3f7a3a', t, inn, y + 0.13, y + 0.3, 0.13, 7, 0.06); PR(`c|${bloom}`, t + 0.03, inn, y + 0.27, y + 0.33, 0.05, 5, 0.02); return; }
                PR(['c|#5d6f7a', '#3a3d40', 'c|#c9cccd', 'c|#2f5a44'][(h >>> 5) % 4].replace(/^#/, 'c|#'), t, inn, y, y + 0.28, 0.1, 8, 0.13);
                for (let a = 0; a < 7; a++) { const an = a * 0.9 + h % 5, r = 0.03 + (a % 3) * 0.032; I('c|#4f8a46', t + Math.cos(an) * r, inn + Math.sin(an) * r, y + 0.4, 0.006, 0.13, 0.006); PR(`c|${shade(bloom, (a % 3 - 1) * 0.07)}`, t + Math.cos(an) * r, inn + Math.sin(an) * r, y + 0.52, y + 0.585, 0.036, 5, 0.012); } };
              for (const sd of [-1, 1]) stand3(sd, bucket, 'c|#d9d4c4');
              { const ta = a0 + 0.25, tb = a1 - 0.25 - (Lr > 4 ? 1.1 : 0), dp = 0.2, inn = D - dp - 0.012;                              // potted plants on the back shelves
                for (let s2 = 0; s2 < 3; s2++) { const y = fl + 0.45 + s2 * 0.52; I('c|#f1efe6', (ta + tb) / 2, inn, y, (tb - ta) / 2, 0.014, dp); for (const t of [ta + 0.05, tb - 0.05]) I('c|#c9cccd', t, inn + dp - 0.02, y - 0.1, 0.012, 0.1, 0.012);
                  for (let t = ta + 0.2, k = 0; t < tb - 0.14; k++) { const h = hh(k + s2 * 20, 6), sc = 0.9 + (h % 5) * 0.12, gc = ['c|#3f7a3a', 'c|#5a9a4a', 'c|#2f5a3a', 'c|#7fb24a'][(h >>> 3) % 4]; PR(['c|#b5623f', 'c|#f1efe6', 'c|#3a3d40', 'c|#b5623f'][h % 4], t, inn, y + 0.014, y + 0.13 * sc, 0.065 * sc, 8, 0.09 * sc); PR(gc, t, inn, y + 0.13 * sc, y + 0.24 * sc, 0.09 * sc, 7, 0.15 * sc); PR(gc, t, inn, y + 0.24 * sc, y + 0.4 * sc, 0.15 * sc, 7, 0.04);
                    if ((h >>> 9) % 2) for (const [dx2, dz2] of [[0.05, -0.04], [-0.06, 0.02], [0.01, 0.06]]) PR(`c|${['#e85a8a', '#f2c53a', '#f4f4f1', '#d94b3d', '#9a6ad0'][(h >>> 11) % 5]}`, t + dx2 * sc, inn + dz2 * sc, y + 0.36 * sc, y + 0.42 * sc, 0.04, 5, 0.015); t += 0.27 + (h % 3) * 0.06; } } }
              for (let k = 0, n = Lr > 4.4 ? 7 : 4; k < n && D > 1.9; k++) bucket((a0 + a1) / 2 + (k % 3 - 1) * 0.3 + (k > 5 ? 0.15 : 0), D * 0.5 + (Math.floor(k / 3) - 0.5) * 0.3, fl, 70 + k);                                   // buckets grouped on the floor
              for (const [t, inn, sc] of [[a0 + 0.42, D - 0.45, 1], [a1 - 0.45, D - 1.5, 0.8], [a0 + 0.5, 0.25, 0.7]]) if (inn > 0.2) { PR('c|#f1efe6', t, inn, fl, fl + 0.34 * sc, 0.15 * sc, 8, 0.2 * sc); PR('c|#5a4636', t, inn, fl + 0.34 * sc, fl + 1.0 * sc, 0.02, 5); for (let k = 0; k < 9; k++) { const an = k * 2.4 + t, rr = (0.06 + (k % 3) * 0.08) * sc, yy = fl + (0.52 + k * 0.1) * sc; PR(['c|#2f5a3a', 'c|#3f7a3a', 'c|#356a38'][k % 3], t + Math.cos(an) * rr, inn + Math.sin(an) * rr, yy, yy + 0.2 * sc, (0.14 - (k > 6 ? 0.04 : 0)) * sc, 6, 0.05 * sc); } }   // tall foliage plants in white pots
              if (Lr > 4) { const [t, inn] = counter(1, 'c|#e9e4d6', 'c|#f4f1e6'); for (let k = 0; k < 3; k++) { const q = R(t + 0.3, inn - 0.1 + k * 0.07, fl + 0.9 + 0.03); fine.box(`c|${['#e9a0b4', '#c9e0c2', '#f1e3a8'][k]}`, q[0], q[1], q[2], e.dx, e.dz, 0.2, 0.03, 0.03); } }   // rolls of wrapping paper
              for (let k = 0, n = Math.max(2, Math.round(Lr / 1.3)); k < n; k++) { const t = a0 + Lr * (k + 0.5) / n, inn = 0.55 + (k % 2) * 0.5, y = yc - 0.55 - (k % 3) * 0.08; I('c|#3a3d40', t, inn, (yc + y + 0.12) / 2, 0.003, (yc - y - 0.12) / 2, 0.003); PR('c|#6b5a48', t, inn, y, y + 0.12, 0.08, 8, 0.12); PR('c|#4f8a46', t, inn, y + 0.1, y + 0.24, 0.17, 7, 0.07); PR('c|#3f7a3a', t, inn, y - 0.22, y + 0.02, 0.04, 6, 0.13); }   // hanging baskets
            } else if (cell === 5) {                                                                                                  // toy shop
              const toys = { w: [0.07, 0.08], h: [0.07, 0.1], c: ['#e2533b', '#3d7fd9', '#e2b93b', '#4fa35a', '#f1f1ec', '#e9a0b4', '#7a4fb0', '#f29a4a', '#2f3336'] };
              rackBack(a0 + 0.15, a1 - 0.15, toys, 'c|#f1efe6', 'c|#f1efe6');
              for (const sd of [-1, 1]) { const t = sd < 0 ? a0 + 0.17 : a1 - 0.17, i0 = 0.3, i1 = D - 0.5, nS = Math.min(4, Math.floor((yc - fl - 0.5) / 0.42)); if (i1 - i0 < 0.6) continue;          // shelves down both side walls
                for (const inn of [i0, (i0 + i1) / 2, i1]) I('c|#f1efe6', t, inn, fl + (0.3 + nS * 0.42) / 2, 0.15, (0.3 + nS * 0.42) / 2, 0.016);
                for (let s2 = 0; s2 < nS; s2++) { const y = fl + 0.3 + s2 * 0.42; I('c|#f1efe6', t, (i0 + i1) / 2, y, 0.15, 0.012, (i1 - i0) / 2);
                  for (let inn = i0 + 0.06, k = 0; inn < i1 - 0.1; k++) { const h = hh(k + s2 * 30 + (sd > 0 ? 200 : 0), 8), w = 0.07 + (h % 100) / 100 * 0.08, gh = 0.07 + ((h >>> 8) % 100) / 100 * 0.1; if (h % 8) I(`c|${dull(toys.c[(h >>> 16) % toys.c.length], 0.15 + ((h >>> 3) % 4) * 0.07)}`, t, inn + w, y + 0.012 + gh, 0.11, gh, w); inn += w * 2 + 0.015; } } }
              if (Lr > 3.4 && D > 2) { const t = (a0 + a1) / 2, inn = D * 0.55; I('c|#d9b98a', t, inn, fl + 0.36, Math.min(0.7, Lr / 2 - 1.0), 0.36, 0.3); for (let k = 0; k < 6; k++) { const h = hh(k, 9), tt = t + (k % 3 - 1) * 0.3, ii = inn + (k < 3 ? -0.14 : 0.14); I(`c|${toys.c[h % 9]}`, tt, ii, fl + 0.72 + 0.07, 0.11, 0.07, 0.1); if (h & 4) PR(`c|${toys.c[(h >>> 4) % 9]}`, tt, ii, fl + 0.86, fl + 0.98, 0.07, 8, 0.03); } }   // an island table
              for (let k = 0, n = Math.max(2, Math.round(Lr / 1.0)); k < n; k++) { const t = a0 + Lr * (k + 0.5) / n, inn = 0.5 + (k % 2) * 0.35, y = yc - 0.42 - (k % 3) * 0.1, c = toys.c[(k * 3 + (b.seed >>> 4)) % 8]; I('c|#3a3d40', t, inn, (yc + y + 0.26) / 2, 0.003, (yc - y - 0.26) / 2, 0.003); PR(`c|${c}`, t, inn, y, y + 0.13, 0.07, 8, 0.14); PR(`c|${shade(c, 0.2)}`, t, inn, y + 0.13, y + 0.26, 0.14, 8, 0.07); }   // balls hung in nets from the ceiling
            } else if (cell === 16) {                                                                                                 // fishmonger
              I('c|#3f7fb0', (a0 + a1) / 2, D - 0.008, fl + 0.6, Lr / 2, 0.6, 0.006); for (let y = 0.2; y < 1.2; y += 0.2) I('c|#d9e6ec', (a0 + a1) / 2, D - 0.016, fl + y, Lr / 2, 0.004, 0.002); for (let t = a0 + 0.2; t < a1; t += 0.2) I('c|#d9e6ec', t, D - 0.016, fl + 0.6, 0.004, 0.6, 0.002);   // blue tiles up the back wall
              { const ta = a0 + 0.3, tb = a1 - (Lr > 4 ? 1.2 : 0.3), tm = (ta + tb) / 2, inn = D - 0.36; I('c|#c5cacc', tm, inn, fl + 0.8, (tb - ta) / 2, 0.025, 0.3); I('c|#aab0b3', tm, inn + 0.05, fl + 0.4, (tb - ta) / 2 - 0.03, 0.4, 0.22); for (const t of [ta + 0.04, tb - 0.04]) I('c|#8d9296', t, inn - 0.26, fl + 0.39, 0.02, 0.39, 0.02);   // the steel bench with its sink and tap
                I('c|#7d8386', tm + (tb - ta) * 0.22, inn, fl + 0.815, 0.26, 0.012, 0.2); PR('c|#c9cdce', tm + (tb - ta) * 0.22, inn + 0.22, fl + 0.82, fl + 1.1, 0.015, 6); I('c|#c9cdce', tm + (tb - ta) * 0.22, inn + 0.14, fl + 1.1, 0.012, 0.012, 0.09, true);
                I('c|#e9d9b0', tm - (tb - ta) * 0.2, inn - 0.02, fl + 0.85, 0.3, 0.025, 0.2); I('c|#b9c3c9', tm - (tb - ta) * 0.2, inn - 0.02, fl + 0.89, 0.2, 0.014, 0.05); I('c|#3a3d40', tm - (tb - ta) * 0.2 + 0.36, inn - 0.02, fl + 0.885, 0.012, 0.008, 0.13); }                      // the board, a fish on it, the knife
              for (const [sd, n] of [[-1, 4], [1, 3]]) for (let k = 0; k < n + (b.seed >>> 3) % 2; k++) { const t = sd < 0 ? a0 + 0.42 : a1 - 0.42, inn = 0.75 + (sd > 0 ? 0.25 : 0); if (D > 1.7) { I('c|#f4f6f6', t + ((k * 7) % 3 - 1) * 0.012, inn, fl + 0.13 + k * 0.265, 0.3, 0.125, 0.21); I('c|#dfe4e6', t, inn - 0.212, fl + 0.2 + k * 0.265, 0.3, 0.012, 0.002); } }   // foam boxes stacked by the walls
              if (Lr > 4) { const t = a1 - 0.62, inn = D - 0.55; I('c|#d5d8d9', t, inn, fl + 0.95, 0.42, 0.95, 0.32); I('c|#8d9296', t, inn - 0.325, fl + 1.0, 0.012, 0.3, 0.012); I('c|#3a3d40', t, inn - 0.322, fl + 1.7, 0.2, 0.05, 0.002); zaru(a0 + Lr * 0.42, 0.8); }                              // the cold store's door
              { const t = (a0 + a1) / 2 - Lr * 0.12, inn = Math.min(D - 1.0, 1.25), y = fl + 1.75; if (D > 2) { I('c|#3a3d40', t, inn, (yc + y + 0.3) / 2, 0.004, (yc - y - 0.3) / 2, 0.004); PR('c|#e9ebea', t, inn, y + 0.02, y + 0.3, 0.13, 10); PR('c|#2f3336', t, inn, y + 0.3, y + 0.32, 0.135, 10); for (const a of [0, 2.1, 4.2]) I('c|#8d9296', t + Math.cos(a) * 0.1, inn + Math.sin(a) * 0.1, y - 0.14, 0.003, 0.16, 0.003); PR('c|#c9cdce', t, inn, y - 0.32, y - 0.29, 0.17, 10, 0.19); } }   // the hanging scale and its pan
              for (let k = 0, n = Lr > 4.6 ? 2 : 1; k < n && D > 2.1; k++) { const t = (a0 + a1) / 2 + (n > 1 ? (k - 0.5) * 1.5 : 0), inn = D * 0.5; I('c|#2f6fb0', t, inn, fl + 0.32, 0.6, 0.32, 0.32); I('c|#f4f6f6', t, inn, fl + 0.7, 0.62, 0.06, 0.34); I('c|#e6f3f8', t, inn, fl + 0.765, 0.58, 0.008, 0.3);   // tables of fish on ice in the middle of the floor
                for (let a = 0; a < 6; a++) { const h = hh(a + k * 9, 12); I(`c|${['#b9c3c9', '#d9534f', '#8fa3b0', '#e98a6a', '#6d7f8a', '#f1d9c9'][h % 6]}`, t - 0.45 + a * 0.18, inn + ((a % 2) - 0.5) * 0.2, fl + 0.79, 0.045, 0.018, 0.13); } for (const dt of [-0.3, 0.3]) { I('c|#fffbe6', t + dt, inn - 0.3, fl + 0.86, 0.06, 0.045, 0.003); I('c|#c8372b', t + dt, inn - 0.304, fl + 0.89, 0.06, 0.012, 0.003); } }
              slips(['あじ', 'さば', 'たい', 'いか', 'たこ', 'まぐろ', 'さんま', 'ぶり'], '#fffdf2', '#1f3f8a', 'HK Brush');
            } else if (cell === 17) {                                                                                                 // butcher
              for (let y = 0.15; y < yc - fl; y += 0.15) I('c|#d9d4c6', (a0 + a1) / 2, D - 0.006, fl + y, Lr / 2, 0.003, 0.003); for (let t = a0 + 0.15; t < a1; t += 0.15) I('c|#d9d4c6', t, D - 0.006, (fl + yc) / 2, 0.003, (yc - fl) / 2, 0.003);     // white tiles on the back wall
              { const ta = a0 + 0.3, tb = a1 - (Lr > 4 ? 1.25 : 0.3), tm = (ta + tb) / 2, inn = D - 0.36; I('c|#c5cacc', tm, inn, fl + 0.82, (tb - ta) / 2, 0.025, 0.3); I('c|#b5babd', tm, inn + 0.04, fl + 0.4, (tb - ta) / 2 - 0.03, 0.4, 0.24);
                I('c|#d5d8d9', tm - (tb - ta) * 0.25, inn, fl + 0.97, 0.2, 0.12, 0.17); PR('c|#aeb3b5', tm - (tb - ta) * 0.25 + 0.1, inn - 0.1, fl + 0.95, fl + 1.25, 0.012, 6); I('c|#8d9296', tm - (tb - ta) * 0.25 + 0.14, inn - 0.08, fl + 1.1, 0.004, 0.13, 0.13);                       // the slicer and its blade guard
                I('c|#e9ebea', tm + (tb - ta) * 0.2, inn, fl + 0.9, 0.16, 0.05, 0.14); I('c|#c9cdce', tm + (tb - ta) * 0.2, inn, fl + 0.96, 0.15, 0.008, 0.13); I('c|#2f3336', tm + (tb - ta) * 0.2, inn - 0.142, fl + 0.9, 0.08, 0.03, 0.002); }                                           // the scale
              if (Lr > 4) { const t = a1 - 0.65, inn = D - 0.5; I('c|#d5d8d9', t, inn, fl + 0.98, 0.46, 0.98, 0.34); I('c|#8d9296', t, inn - 0.345, fl + 0.98, 0.006, 0.9, 0.002); for (const sgn of [-1, 1]) I('c|#6d7275', t + sgn * 0.05, inn - 0.36, fl + 1.1, 0.012, 0.2, 0.012); }                // the tall refrigerator
              { const t = a0 + 0.6, inn = 0.55; if (D > 1.7) { I('c|#f1f1ee', t, inn, fl + 0.45, 0.42, 0.45, 0.26); I('c|#c0392b', t, inn - 0.262, fl + 0.72, 0.42, 0.04, 0.002); I('c|#cfe2e6', t, inn, fl + 1.07, 0.42, 0.17, 0.25); I('c|#8d9296', t, inn, fl + 1.25, 0.43, 0.012, 0.27); I('gl|#ffc878', t, inn, fl + 1.225, 0.36, 0.01, 0.02);
                  for (let a = 0; a < 5; a++) for (let d2 = 0; d2 < 2; d2++) PR(['c|#b8792f', 'c|#a86a26', 'c|#c98a3a'][(a + d2) % 3], t - 0.3 + a * 0.15, inn - 0.09 + d2 * 0.18, fl + 0.915, fl + 0.955, 0.055, 7, 0.045); } }                                                         // the warm case of croquettes by the front
              slips(['牛', '豚', 'とり', 'コロッケ', 'メンチ', 'ハム', 'ロース'], '#fffdf2', '#b23a32', 'HK Heavy');
            }
          }
        }
        if (!e.open || e.open.glazed) for (const [a0, a1] of [[0.14, mid - dH - 0.05], [mid + dH + 0.05, e.len - 0.14]]) { const w = (a1 - a0) / 2, c = (a0 + a1) / 2; if (w < 0.25) continue;
          boxAt(low, c, 0.055, base + sillY / 2, w, sillY / 2, 0.05); boxAt(old ? tw : 'c|#c9c5ba', c, 0.075, base + sillY + 0.015, w + 0.01, 0.02, 0.075);                            // the low wall and its sill
          if (!old && kg % 4 === 0) for (let y = 0.14; y < sillY; y += 0.14) boxAt('c|#b9b5aa', c, 0.1055, base + y, w, 0.004, 0.001);                                       // the joints of its tiles
          boxAt(post, c, 0.05, base + tranY, w, 0.028, 0.045);                                                                              // the transom bar
          if(detail && !old && e.open?.glazed){
            // Recessed aluminium glazing channel, rubber gasket and drip lip.
            const bottom=base+sillY+.033, head=base+tranY-.03;
            const h=(head-bottom)/2;
            if(h>.24){
              for(const edge of [-1,1]){
                const t=c+edge*(w-.024);
                boxAt(post,t,.056,bottom+h,.024,h,.041);
                boxAt('c|#1f2221',t-edge*.03,.044,bottom+h,.009,h,.012);
                boxAt('c|#969990',t-edge*.017,.099,bottom+h,.005,h,.003);
              }
              boxAt('c|#252828',c,.057,bottom+.015,w,.015,.033);
              boxAt('c|#858782',c,.145,bottom-.041,w,.018,.011);
              boxAt('c|#3b3a36',c,.106,bottom-.068,w,.01,.005);
            }
          }
          if(old && detail && e.open?.glazed && w>.38) {
            // Lower privacy screen with a clear viewing band and a slatted transom.
            const bottom=base+sillY, head=base+tranY, rail=Math.min(bottom+.59,head-.45);
            const cap=head-.22;
            for (const y of [rail,cap]) boxAt(tw,c,.101,y,w,.021,.036);
            for (let j=0,n=Math.ceil(2*w/.091);j<=n;j++) {
              const u=a0+2*w*j/n;
              boxAt(tw,u,.095,(bottom+rail)/2,.012,(rail-bottom)/2,.022);
              boxAt(tw,u,.095,(head+cap)/2,.012,(head-cap)/2,.022);
              if(j%8===0 && j>0 && j<n-1)boxAt(tw,u,.085,(rail+cap)/2,.017,(cap-rail)/2,.023);
            }
            boxAt(tw,c,.155,head+.05,w+.025,.044,.17);
            boxAt('c|#514942',c,.323,head+.052,w+.045,.052,.014);
            for(const offset of [-.55,.55]) boxAt('entryLamp',c+w*offset,.22,head-.005,.065,.008,.032);
          }
          else if (old) for (let k = 0, n = Math.max(2, Math.round(w * 2 / 0.075)); k <= n; k++) boxAt(tw, a0 + w * 2 * k / n, 0.065, base + (sillY + tranY) / 2, 0.011, (tranY - sillY) / 2, 0.011);   // the lattice
          else for (let k = 1, n = Math.max(1, Math.round(w * 2 / 0.7)); k < n; k++) boxAt(steel, a0 + w * 2 * k / n, 0.05, base + (tranY + g) / 2, 0.014, (g - tranY) / 2, 0.035); }                   // the lights of the transom
        if (detail && noodles && e.open?.glazed && e.len>5 && g>2.65) {
          const side = kg%2 ? 1 : -1;
          sampleCase(fine,boxAt,P,base,mid+side*(dH+.68),side);
        }
        if(detail && tradeRow.cell===10 && e.open?.glazed && e.len>4.9 && g>2.65){
          // A pendant behind the glass on the side opposite the display.
          const t=mid+(kg%2?-1:1)*(dH+.44), top=e.open.yo-.085;
          const [x,,z]=P(t,-.208,0);
          const shade=noodles?'paperGlow|#bb2619':'paperGlow|#ffcc82';
          const ring='c|#302a24', y=Math.min(top-.32,base+1.87);
          fine.prism(ring,x,y+.262,top+.085,z,.008,6);
          for(const s of [-1,1]){
            const cap=y+s*.238;
            fine.prism(ring,x,cap-.026,cap+.026,z,.1,12);
          }
          for(let k=-6;k<6;k++){
            const radius=i=>.147-.045*Math.pow(i/6,4);
            const h=y+k*.036;
            fine.prism(shade,x,h,h+.036,z,radius(k),24,radius(k+1));
            fine.prism(noodles?'c|#922b21':'c|#ad845c',x,h,h+.0025,z,radius(k)+.001,24);
          }
        }
        if (old) { const top = Math.min(2.0, g - 0.6), lw = dH / 2 - 0.02, ajar = e.open && (kg >>> 3) % 5 < 3;                             // the two sliding leaves (where the room is built, one often stands slid back: the shop is open)
          boxAt(tw, mid, 0.06, base + top + 0.05, dH, 0.045, 0.06);
          if (e.open) { const y0 = base + top + 0.095, y1 = e.open.yo + 0.02; boxAt('c|#e6dcc2', mid, 0.02, (y0 + y1) / 2, dH, (y1 - y0) / 2, 0.012); for (let k = 0, n = Math.round(dH * 2 / 0.09); k <= n; k++) boxAt(tw, mid - dH + dH * 2 * k / n, 0.04, (y0 + y1) / 2, 0.009, (y1 - y0) / 2, 0.01); }
          for (const sd of [-1, 1]) { const c = sd > 0 && ajar ? mid - dH / 2 + 0.14 : mid + sd * dH / 2, o = sd > 0 ? 0.05 : 0.085;
            boxAt('c|#efe8d6', c, o - 0.012, base + (0.86 + top) / 2, lw, (top - 0.86) / 2, 0.004); boxAt(tw, c, o - 0.008, base + 0.47, lw, 0.37, 0.01);
            for (const h of [0.08, 0.86, top - 0.03]) boxAt(tw, c, o, base + h, lw, 0.03, 0.018); for (const t of [c - lw + 0.025, c + lw - 0.025]) boxAt(tw, t, o, base + top / 2, 0.025, top / 2, 0.018);
            for (let k = 1, n = Math.round(lw * 2 / 0.085); k < n; k++) boxAt(tw, c - lw + lw * 2 * k / n, o, base + (0.86 + top) / 2, 0.007, (top - 0.89) / 2, 0.008);
            boxAt(tw, c, o, base + (0.86 + top) / 2 + 0.15, lw, 0.008, 0.009); boxAt('c|#2b2622', c - sd * (lw - 0.07), o + 0.02, base + 1.0, 0.012, 0.05, 0.004); } }
      }
      // An office block's lobby, built behind its glass: a stone floor, the reception desk with the firm's board behind it, the lift doors and their call
      // button, a pair of sofas and a low table, tall plants in the corners, the directory of tenants, panel lights in the ceiling.
      if (facade === 'office' && e.open?.office) { const { d: D, a0, a1, yo } = e.open, yc = yo - 0.03, R = (t, inn, y) => P(t, -inn, y), fl = Math.max(base, ...[[a0, 0.2], [a1, 0.2], [a0, D], [a1, D]].map(([t, i2]) => { const q = R(t, i2, 0); return surface.heightAt(q[0], q[2]); })) + 0.035, Lr = a1 - a0, tm = (a0 + a1) / 2, ko = b.seed >>> 5;
        const wallC = ['#e6e2d8', '#dcd6c8', '#e9e9e4', '#d9d2c2'][ko % 4], wk = `nl|#fff2dc|0.2|${wallC}`, q4 = (k2, A, B2, C2, D2, tint) => batch.quad(k2, A, B2, C2, D2, [0, 0, 1, 1], tint);
        const I = (k2, t, inn, y, hx, hy, hz, along = true, kind = 0) => {
              contact?.(t,inn,y-hy,along?hx:hz,along?hz:hx);
              return boxAt(k2,t,-inn,y,hx,hy,hz,along);
            }, PR = (k2, t, inn, y0, y1, r, sides = 6, tr = r, kind = 0) => { contact?.(t,inn,y0,r,r); const q = R(t, inn, 0); fine.prism(k2, q[0], y0, y1, q[2], r, sides, tr); };
        const contact=detail ? floors.room(batch,R,a0,a1,D,fl,-1,['#b9b5aa','#a8a49a','#c4bfb2'][(ko>>>2)%3],b.seed) : null;
        if(!detail) q4(`nl|#fff2dc|0.1|${['#b9b5aa', '#a8a49a', '#c4bfb2'][(ko >>> 2) % 3]}`, R(a0, -0.02, fl), R(a1, -0.02, fl), R(a1, D, fl), R(a0, D, fl), [1, 1, 0.62, 0.62]);
        q4(wk, R(a0, D, fl), R(a1, D, fl), R(a1, D, yc), R(a0, D, yc), [0.6, 0.6, 0.76, 0.76]); for (const t of [a0, a1]) q4(wk, R(t, 0, fl), R(t, D, fl), R(t, D, yc), R(t, 0, yc), [0.92, 0.6, 0.76, 1]);
        q4(`nl|#fff6e4|0.28|${shade(wallC, -0.06)}`, R(a0, 0, yc), R(a1, 0, yc), R(a1, D, yc), R(a0, D, yc), [0.95, 0.95, 0.74, 0.74]);
        for (let t = a0 + 0.6; t < a1 - 0.3; t += 1.2) I('c|#8f8b82', t, D / 2, fl + 0.004, 0.004, 0.003, D / 2); for (let inn = 0.6; inn < D; inn += 1.2) I('c|#8f8b82', tm, inn, fl + 0.004, Lr / 2, 0.003, 0.004);   // the joints of the floor slabs
        for (let k = 0, n = Math.max(2, Math.round(Lr / 2.0)); k < n; k++) for (const inn of D > 2.6 ? [D * 0.3, D * 0.72] : [D * 0.5]) { const t = a0 + Lr * (k + 0.5) / n; I('c|#d9dbd8', t, inn, yc - 0.012, 0.32, 0.012, 0.32); I('gl|#fffbee', t, inn, yc - 0.028, 0.28, 0.006, 0.28); }
        I(`c|${shade(wallC, -0.35)}`, tm, D - 0.012, fl + 0.05, Lr / 2, 0.05, 0.01);
        const sdL = ko & 8 ? 1 : -1, tl = tm + sdL * Math.min(Lr / 2 - 1.3, Lr * 0.28), td = tm - sdL * Math.min(Lr / 2 - 1.4, Lr * 0.22), wd = `c|${['#6b4a35', '#3a2f25', '#8a6a48'][(ko >>> 4) % 3]}`;
        for (const dt of Lr > 7 ? [-0.6, 0.6] : [0]) { I('c|#8d9296', tl + dt, D - 0.02, fl + 1.08, 0.5, 1.08, 0.02); for (const sgn of [-1, 1]) I('c|#b9bdbf', tl + dt + sgn * 0.215, D - 0.045, fl + 1.02, 0.205, 1.0, 0.006); I('c|#3a3d40', tl + dt, D - 0.052, fl + 1.02, 0.004, 1.0, 0.002); I('c|#2b2e31', tl + dt, D - 0.045, fl + 2.2, 0.16, 0.05, 0.004); I('gl|#ffb45a', tl + dt, D - 0.05, fl + 2.2, 0.03, 0.02, 0.002); }   // the lifts
        I('c|#c9cdce', tl + (Lr > 7 ? 0 : 0.68), D - 0.02, fl + 1.1, 0.04, 0.09, 0.008); I('gl|#ffd9a0', tl + (Lr > 7 ? 0 : 0.68), D - 0.03, fl + 1.12, 0.012, 0.012, 0.002);
        I(wd, td, D - 0.95, fl + 0.5, 0.85, 0.5, 0.22); I('c|#ecebe6', td, D - 0.98, fl + 1.02, 0.9, 0.02, 0.3); I('c|#2f3336', td - 0.3, D - 0.8, fl + 1.16, 0.2, 0.12, 0.012); I('c|#f4f1e6', td + 0.4, D - 0.95, fl + 1.05, 0.11, 0.008, 0.15); PR('c|#3a3d40', td + 0.1, D - 0.45, fl, fl + 0.45, 0.2, 8); I('c|#2b2e31', td + 0.1, D - 0.36, fl + 0.75, 0.2, 0.28, 0.03);   // the reception desk, its screen, the chair behind
        I('c|#2b2e31', td, D - 0.02, fl + 1.75, 0.7, 0.2, 0.01); I('c|#d9c98a', td, D - 0.034, fl + 1.78, 0.42, 0.05, 0.003); I('c|#d9c98a', td, D - 0.034, fl + 1.66, 0.25, 0.018, 0.003);                                         // the firm's board
        if (D > 2.4) { const ts = a0 + 0.75 + (sdL > 0 ? 0 : Lr - 1.5), sc = `c|${['#3a3d40', '#5a3a2a', '#2f4a3d', '#6b6f73'][(ko >>> 6) % 4]}`; for (const inn of [0.75, 1.95]) if (inn < D - 0.5) { I(sc, ts, inn, fl + 0.22, 0.62, 0.2, 0.3); I(sc, ts, inn + (inn < 1 ? -0.26 : 0.26), fl + 0.52, 0.62, 0.22, 0.06); for (const sgn of [-1, 1]) I(sc, ts + sgn * 0.66, inn, fl + 0.3, 0.06, 0.3, 0.3); }
          I('c|#3a2f25', ts, 1.35, fl + 0.34, 0.42, 0.02, 0.22); for (const a of [-1, 1]) for (const c2 of [-1, 1]) I('c|#2b2e31', ts + a * 0.36, 1.35 + c2 * 0.17, fl + 0.16, 0.015, 0.16, 0.015); I('c|#f4f1e6', ts + 0.1, 1.35, fl + 0.37, 0.1, 0.006, 0.14); }                                  // sofas and the low table
        for (const [t, inn] of [[a0 + 0.35, D - 0.35], [a1 - 0.35, D - 0.35], [a1 - 0.4, 0.4]]) { PR('c|#ecebe6', t, inn, fl, fl + 0.4, 0.16, 8, 0.2); PR('c|#3a2c22', t, inn, fl + 0.4, fl + 0.42, 0.18, 8); PR('c|#5a4636', t, inn, fl + 0.42, fl + 1.1, 0.022, 5); for (let k = 0; k < 9; k++) { const an = k * 2.4 + t, rr = 0.06 + (k % 3) * 0.07, yy = fl + 0.62 + k * 0.105; PR(['c|#2f5a3a', 'c|#3f7a3a', 'c|#356a38'][k % 3], t + Math.cos(an) * rr, inn + Math.sin(an) * rr, yy, yy + 0.2, 0.13 - (k > 6 ? 0.04 : 0), 6, 0.05); } }
        { const sT = sdL > 0 ? a0 + 0.012 : a1 - 0.012, ic = Math.min(D - 0.6, 1.4); I('c|#2b2e31', sT, ic, fl + 1.5, 0.36, 0.45, 0.006, false); for (let r2 = 0; r2 < 7; r2++) { I('c|#e9e6dc', sT + (sdL > 0 ? 0.002 : -0.002), ic - 0.05, fl + 1.86 - r2 * 0.11, 0.22, 0.03, 0.007, false); I('c|#d9c98a', sT + (sdL > 0 ? 0.002 : -0.002), ic + 0.27, fl + 1.86 - r2 * 0.11, 0.04, 0.03, 0.007, false); } }   // the directory
      }
      // Along the foot of a shop front: potted plants (the leafy ones that stand by the houses), and where bottles come and go, the plastic cases stacked by the door.
      if (shopFront && clear && e.len > 3.2) { const kp = b.seed >>> 12, dw = Math.min(doorW, 1.8);
        for (let k = 0, n = openF ? 0 : 1 + kp % 3; k < n; k++) { const sd = (kp >>> (k + 2)) & 1 ? 1 : -1, t = e.len / 2 + sd * (dw / 2 + 0.35 + ((kp >>> (k * 3 + 4)) & 7) / 7 * Math.max(0.1, e.len / 2 - dw / 2 - 0.8)), q = P(t, 0.34 + ((kp >>> k) & 1) * 0.1, 0);
          if (t > 0.3 && t < e.len - 0.3 && surface.classAt(q[0], q[2]) === C.LOT && standable(q[0], q[2], true)) planters.push([q[0], q[2], 0.45 + ((kp >>> (k * 2 + 6)) & 7) / 7 * 0.45]); }
        if ((tradeRow?.cooks || tradeRow?.cell === 12) && (kp >>> 9) % 3) { const t = (kp >>> 11) & 1 ? 0.5 : e.len - 0.5, col = ['#c8372b', '#e2b93b', '#2f6fb0'][(kp >>> 13) % 3], q0 = P(t, 0.3, 0);
          if (surface.classAt(q0[0], q0[2]) === C.LOT) {
            const baseY=detail?surface.heightAt(q0[0],q0[2]):base;
            for (let k = 0, n = 1 + (kp >>> 15) % 3; k < n; k++) { const y = baseY + 0.16 + k * 0.31, o = ((kp >>> (k + 17)) & 3) * 0.012;
              if(detail){
                const shell='c|'+shade(col,-.19),rib='c|'+shade(col,.05);
                boxAt(shell,t+o,.30,y,.214,.145,.16);
                for(const dy of [-.142,.053,.139])boxAt(rib,t+o,.30,y+dy,.22,.009,.17);
                for(let r=-3;r<=3;r++){
                  const u=t+o+r*.066;
                  boxAt('c|#242423',u,.462,y-.042,.024,.056,.002);
                  boxAt(rib,u-.032,.464,y,.004,.135,.005);
                }
                boxAt('c|#282627',t+o,.462,y+.096,.071,.021,.003);
                boxAt(rib,t+o,.465,y+.122,.079,.006,.006);
                boxAt('c|#282421',t+o,.3,y+.149,.201,.002,.147);
                continue;
              }
              boxAt(`c|${col}`, t + o, 0.3, y, 0.22, 0.15, 0.17); boxAt(`c|${shade(col, -0.45)}`, t + o, 0.472, y + 0.06, 0.16, 0.03, 0.002); boxAt(`c|${shade(col, -0.45)}`, t + o, 0.472, y - 0.07, 0.16, 0.02, 0.002); boxAt(`c|${shade(col, 0.25)}`, t + o, 0.3, y + 0.151, 0.22, 0.004, 0.17); }
            if(detail){
              const y=baseY+.315+(kp>>>15)%3*.31;
              for(let j=-1;j<=1;j++)for(const z of [.227,.372]){
                if(((kp>>>((j+2)*2+(z>.3?1:0)))&3)===0)continue;
                const [x,,pz]=P(t+j*.124,z,0);
                const glass=j===0?'c|#3a4e30':'c|#684126';
                fine.prism(glass,x,y-.006,y+.053,pz,.043,10);
                fine.prism('c|#b69a68',x,y+.004,y+.036,pz,.044,10);
                fine.prism(glass,x,y+.053,y+.091,pz,.043,10,.022);
                fine.prism(glass,x,y+.091,y+.158,pz,.019,7);
                fine.prism('c|#bca474',x,y+.158,y+.168,pz,.023,7);
              }
            }
            surface.solids.as('post').circle(q0[0], q0[2], 0.26, 0.9); } }
      }
      // The upper front of a shop is not a flat wall with windows in it. Three in four are built out, each in one of three ways seen on any old shopping
      // street: a timber front (posts between the bays, a beam under the eave) with a wooden rail on brackets before the windows; an iron flower-rail
      // under a tiled eave; or the timber rail alone. The eave is tiles on boards with a fascia and the rafter ends showing, as over a town house.
      if (facade === 'shop' && clear && levels >= 2 && e.len > 3.2 && H - g > 2.3) {
        const kt = (b.seed >>> 21) % 4, top = base + H, wood = `w|${['#4a3628', '#5a4030', '#3f2f24', '#63492f'][(b.seed >>> 23) % 4]}`, nb = Math.max(1, Math.round(e.len / bay)), bw2 = e.len / nb;
        if (kt === 1) { for (let k = 0; k <= nb; k++) boxAt(wood, Math.min(e.len - 0.07, Math.max(0.07, k * bw2)), 0.045, (base + g + 0.9 + top) / 2, 0.07, (top - base - g - 0.9) / 2, 0.045);
          boxAt(wood, e.len / 2, 0.05, top - 0.13, e.len / 2, 0.09, 0.05); boxAt(wood, e.len / 2, 0.05, base + g + 0.95, e.len / 2, 0.06, 0.05); }
        if (kt !== 0) { const y0 = base + g + 0.98, out = kt === 2 ? 0.3 : 0.46, iron = kt === 2, key = iron ? 'c|#2b2d2f' : wood, t0 = 0.14, L = e.len - 0.28, mid = e.len / 2, thin = iron ? 0.007 : 0.013;
          if (!iron) boxAt(key, mid, out / 2 + 0.02, y0, L / 2, 0.028, out / 2);                                                       // the boards of its floor
          for (let k = 0, n = Math.max(1, Math.round(L / 1.3)); k <= n; k++) { const t = t0 + L * k / n; boxAt(key, t, out / 2, y0 - (iron ? 0.0 : 0.1), 0.028, iron ? 0.012 : 0.07, out / 2); boxAt(key, t, out, y0 + 0.42, iron ? 0.014 : 0.03, 0.44, iron ? 0.014 : 0.03); }   // brackets and posts
          for (const [h, th] of [[0.1, 0.02], [0.52, 0.018], [0.84, iron ? 0.018 : 0.034]]) { boxAt(key, mid, out, y0 + h, L / 2 + 0.02, th, iron ? 0.014 : 0.028); for (const t of [t0, t0 + L]) boxAt(key, t, out / 2, y0 + h, iron ? 0.014 : 0.028, th, out / 2); }   // three rails, returned to the wall
          for (let k = 1, n = Math.round(L / (iron ? 0.11 : 0.085)); k < n; k++) boxAt(key, t0 + L * k / n, out, y0 + (iron ? 0.47 : 0.31), thin, iron ? 0.37 : 0.21, thin);                                        // the bars (iron: full height; timber: a lattice below the middle rail)
          if(iron && detail)stats.railPots+=flowerRail(P,boxAt,fine,t0,L,out,y0,b.seed);
          else if (iron) for (let k = 0, n = Math.max(2, Math.round(L / 0.9)); k < n; k++) { const t = t0 + L * (k + 0.5) / n, c2 = ['#b5623f', '#8a5a44', '#6f7a80'][(b.seed + k) % 3]; boxAt(`c|${c2}`, t, out - 0.13, y0 + 0.2, 0.09, 0.08, 0.09); boxAt(`c|${['#3f7a3a', '#5a9a4a', '#c0392b', '#e2617f', '#f0c53a'][(b.seed >>> 3 + k) % 5]}`, t, out - 0.13, y0 + 0.34, 0.11, 0.07, 0.11); } }   // pots along the flower rail
        if (kt === 1 || kt === 2) { const y0 = top + 0.3, y1 = top + 0.02, out = 0.8, th = 0.07, tiles = `r|kawara|${['#4a4d52', '#3b3d42', '#5b5e63', '#4c5868'][(b.seed >>> 25) % 4]}`, tw = 'w|#4a382b', dark = `c|${shade('#4a382b', -0.25)}`;
          batch.quad(tiles, P(0, 0.0, y0), P(e.len, 0.0, y0), P(e.len, out, y1), P(0, out, y1), [0, 0, e.len / 2, 0.5]);
          batch.quad(tw, P(e.len, 0.0, y0 - th), P(0, 0.0, y0 - th), P(0, out, y1 - th), P(e.len, out, y1 - th), [0, 0, e.len / 1.2, 0.8]);
          { const p = P(e.len / 2, out + 0.012, y1 - th / 2); fine.box(dark, p[0], p[1], p[2], e.dx, e.dz, e.len / 2 + 0.015, th / 2 + 0.012, 0.014); }
          for (const t of [0, e.len]) { batch.quad(dark, P(t, 0.0, y0), P(t, out, y1), P(t, out, y1 - th), P(t, 0.0, y0 - th)); batch.quad(dark, P(t, out, y1), P(t, 0.0, y0), P(t, 0.0, y0 - th), P(t, out, y1 - th)); }
          for (let k = 0, n = Math.max(2, Math.round(e.len / 0.42)); k <= n; k++) { const p = P(0.04 + (e.len - 0.08) * k / n, out - 0.22, y1 - th + 0.03); fine.box(tw, p[0], p[1], p[2], e.nx, e.nz, 0.22, 0.04, 0.026); } }
      }
      // Houses: a balcony (with posts) over the front door. It projects, so only where the lot has room
      let balcony = false;
      if (facade === 'house' && levels >= 2 && e.len >= 5 && clear && deep(1.6) && random() < 0.6) {
        balcony = true;
        const bw = Math.min(e.len * 0.36, 2.3), y = base + g, panel = `c|${shade(wall, random() < 0.5 ? -0.12 : 0.08)}`;
        boxAt(trimKey, e.len / 2, 0.5, y, bw, 0.07, 0.5);
        { // The front of the balcony as it is built: a panelled or a barred front between corner posts, returns at both ends, a rail on top, the pole for the washing on its two arms, and the air conditioner's outdoor unit on the floor
          const kb = b.seed >>> 11, mid = e.len / 2, alu = 'c|#d5d8d9', bars = kb % 3 === 0, postKey = bars ? 'c|#3a3d40' : alu;
          if (bars) { for (const h of [0.14, 1.0]) boxAt(postKey, mid, 0.97, y + h, bw, 0.016, 0.014); for (let i = 1, n = Math.round(bw * 2 / 0.11); i < n; i++) boxAt(postKey, mid - bw + bw * 2 * i / n, 0.97, y + 0.57, 0.008, 0.43, 0.008);
            for (const sg of [-1, 1]) { for (const h of [0.14, 1.0]) boxAt(postKey, mid + sg * bw, 0.5, y + h, 0.014, 0.016, 0.47); for (let i = 1; i < 8; i++) boxAt(postKey, mid + sg * bw, 0.03 + 0.94 * i / 8, y + 0.57, 0.008, 0.43, 0.008); } }
          else { boxAt(panel, mid, 0.97, y + 0.55, bw, 0.5, 0.035); if ((b.seed >>> 7) % 4 !== 0) { const uo = ((b.seed >>> 13) % 9) / 9; batch.quad('d|sill', P(mid - bw, 1.008, y + 1.03), P(mid + bw, 1.008, y + 1.03), P(mid + bw, 1.008, y + 0.3), P(mid - bw, 1.008, y + 0.3), [uo, 0, uo + bw * 2 / 3.4, 1]); }   // (rain off the rail has marked the panel)
            for (let i = 1, n = Math.max(2, Math.round(bw * 2 / 0.9)); i < n; i++) boxAt(`c|${shade(wall, -0.22)}`, mid - bw + bw * 2 * i / n, 1.007, y + 0.55, 0.006, 0.46, 0.003); }      // the joints between panels
          for (const sg of [-1, 1]) boxAt(postKey, mid + sg * bw, 0.97, y + 0.57, 0.022, 0.52, 0.022);
          boxAt(postKey, mid, 0.97, y + 1.09, bw + 0.03, 0.02, 0.045); for (const sg of [-1, 1]) boxAt(postKey, mid + sg * bw, 0.5, y + 1.09, 0.03, 0.02, 0.47);
          for (const sg of [-1, 1]) boxAt('c|#8d9296', mid + sg * bw * 0.82, 0.36, y + 1.82, 0.012, 0.012, 0.36); boxAt('c|#c9cdce', mid, 0.66, y + 1.8, bw * 0.95, 0.013, 0.013);
          if ((kb >>> 2) % 3) hangWashing(boxAt, mid - bw * 0.85, mid + bw * 0.85, 0.66, y + 1.8, kb >>> 3);
          if ((kb >>> 4) % 3) { const t = mid + (kb & 1 ? 1 : -1) * (bw - 0.5); { const q = P(t, 0.22, 0); acUnit(q[0], y + 0.07, q[2], e.nx, e.nz); } }
        }
        if (random() < 0.45) {                                                                                                          // a futon aired over the balcony rail: folded over it, quilted in squares, held by two big clips
          const fc = pick(['#f1ece2', '#dfe7f2', '#f2dfe0', '#e6efd9'], random), ft = e.len / 2 + (random() - 0.5) * bw, fw = Math.min(0.55, bw * 0.4), seam = `c|${shade(fc, -0.14)}`;
          boxAt(`c|${fc}`, ft, 0.98, y + 0.8, fw, 0.045, 0.1); boxAt(`c|${fc}`, ft, 1.07, y + 0.5, fw, 0.32, 0.035); boxAt(`c|${shade(fc, -0.05)}`, ft, 0.9, y + 0.62, fw, 0.2, 0.03);
          for (let k = 1; k < 4; k++) boxAt(seam, ft, 1.107, y + 0.18 + k * 0.16, fw, 0.004, 0.002); for (let k = -1; k <= 1; k++) boxAt(seam, ft + k * fw * 0.5, 1.107, y + 0.5, 0.004, 0.32, 0.002);
          boxAt(`c|${shade(fc, -0.2)}`, ft, 1.106, y + 0.19, fw, 0.012, 0.004);
          for (const sgn of [-1, 1]) { boxAt(`c|${pick(['#3d7fd9', '#e2617f', '#4fa35c'], random)}`, ft + sgn * fw * 0.6, 0.98, y + 0.83, 0.03, 0.06, 0.13); } }
        for (const s of [-1, 1]) { if ((b.seed >>> 11) % 3) boxAt(panel, e.len / 2 + s * (bw - 0.035), 0.5, y + 0.55, 0.47, 0.5, 0.035, false); const p = boxAt(trimKey, e.len / 2 + s * (bw - 0.07), 0.92, base + g / 2, 0.06, g / 2, 0.06); surface.solids.as('post').circle(p[0], p[2], 0.1); }
      }
      // A house of two storeys seldom rises sheer from the ground: over the ground floor, where no balcony stands, a skirt of roof runs the width of the
      // front. Tiles on boards, a fascia, the rafter ends, a flashing where it meets the wall, its gutter.
      if (facade === 'house' && levels >= 2 && !balcony && clear && e.len > 3.5 && (b.seed >>> 15) % 3 !== 0) { const y0 = base + g + 0.36, y1 = base + g + 0.04, out = 0.78, th = 0.07, tw = `w|${['#6b5a48', '#5a4333', '#8a7a66', '#4a3628'][(b.seed >>> 13) % 4]}`, dk = `c|${shade(roofColor, -0.42)}`, t0 = -0.25, t1 = e.len + 0.25;
        batch.quad(roofKey, P(t0, 0.0, y0), P(t1, 0.0, y0), P(t1, out, y1), P(t0, out, y1), [0, 0, (t1 - t0) / 2, 0.45]); batch.quad(tw, P(t1, 0.0, y0 - th), P(t0, 0.0, y0 - th), P(t0, out, y1 - th), P(t1, out, y1 - th), [0, 0, (t1 - t0) / 1.2, 0.7]);
        for (const t of [t0, t1]) { batch.quad(dk, P(t, 0.0, y0), P(t, out, y1), P(t, out, y1 - th), P(t, 0.0, y0 - th)); batch.quad(dk, P(t, out, y1), P(t, 0.0, y0), P(t, 0.0, y0 - th), P(t, out, y1 - th)); }
        { const q = P(e.len / 2, out + 0.012, y1 - th / 2); fine.box(dk, q[0], q[1], q[2], e.dx, e.dz, (t1 - t0) / 2 + 0.012, th / 2 + 0.012, 0.014); const f = P(e.len / 2, 0.035, y0 + 0.02); fine.box(dk, f[0], f[1], f[2], e.dx, e.dz, (t1 - t0) / 2, 0.035, 0.03);
          const gq = P(e.len / 2, out + 0.075, y1 - th - 0.03); fine.box('c|#8f9496', gq[0], gq[1], gq[2], e.dx, e.dz, (t1 - t0) / 2 + 0.03, 0.035, 0.05, { bottom: true }); }
        for (let k = 0, n = Math.max(3, Math.round((t1 - t0) / 0.455)); k <= n; k++) { const q = P(t0 + 0.04 + (t1 - t0 - 0.08) * k / n, out - 0.22, y1 - th + 0.02); fine.box(tw, q[0], q[1], q[2], e.nx, e.nz, 0.22, 0.04, 0.024); }
      }
      // Shops: side walls and a beam around the opening (the shop window looks recessed)
      if ((facade === 'shop' || facade === 'office') && e.len > 3.5) {
        for (const t of [0.11, e.len - 0.11]) boxAt(`c|${shade(wall, -0.1)}`, t, 0.09, base + g / 2, 0.11, g / 2, 0.11);
        boxAt(`c|${shade(wall, -0.16)}`, e.len / 2, 0.09, base + g - 0.16, e.len / 2, 0.16, 0.11);
      }
      // Ground floor of offices and shops: entrance canopy and doors, a colour band, shutters and posters, a standing sign and planters out front (the mix differs per building)
      // On the front of an office block, the sign of its tenants: a tall box standing out from the wall on two brackets, a panel for each floor's tenant, lettered on both faces.
      if (japanese && facade === 'office' && levels >= 3 && clear && e.len > 5 && (b.seed >>> 11) % 3 !== 0) { const kt = b.seed >>> 14, t = (kt & 1) ? 0.5 : e.len - 0.5, nP = Math.min(5, levels - 1), ph = 0.5, y0 = base + g + 0.5, words = OFFICE_TRADES.flatMap(r => r.words), cols = [['#ffffff', '#1f6fa8'], ['#27406b', '#ffffff'], ['#f4f4f1', '#2b2b2b'], ['#e8b53a', '#2b2622'], ['#ffffff', '#d1432f'], ['#2f5a44', '#f3efe2'], ['#eaf4fb', '#1f8a4c']];
        { const q = P(t, 0.42, y0 + nP * ph / 2); fine.box('c|#3a3d40', q[0], q[1], q[2], e.nx, e.nz, 0.34, nP * ph / 2 + 0.05, 0.07, { bottom: true }); }
        for (let k = 0; k < nP; k++) { const [bg, fg] = cols[(kt + k * 3) % cols.length], word = words[(kt + k * 5) % words.length], q = P(t, 0.42, y0 + (k + 0.5) * ph); fine.box(`s|${word}|${bg}|${fg}|h|HK Heavy`, q[0], q[1], q[2], e.nx, e.nz, 0.31, ph / 2 - 0.025, 0.078); }
        for (const yy of [y0 + 0.2, y0 + nP * ph - 0.2]) { const q = P(t, 0.06, yy); fine.box('c|#5f6366', q[0], q[1], q[2], e.nx, e.nz, 0.06, 0.03, 0.03); }
      }
      // The way in to a block of flats: a concrete canopy on two columns, thick, with a drip groove under its edge and the name of the block on its face;
      // a light in its soffit; the bank of letter boxes on the wall by the door, each with its slot and number plate; the name plate; a mat.
      if (facade === 'apartment' && !shopFront && e.len > 4.2 && clear && deep(1.9)) { const ka = b.seed >>> 6, mid = e.len / 2, cw = Math.min(2.1, e.len / 2 - 0.4), yc = base + Math.min(g - 0.25, 2.75), out = 1.5, conc = `c|${shade(wall, -0.12)}`, sg = e.nx * e.dz - e.nz * e.dx > 0 ? -1 : 1;
        const name = ['さくらハイツ', 'コーポみどり', 'メゾン青葉', 'ひかり荘', 'サンハイム', '第二コーポ', 'グリーンハイツ', 'ハイツ若葉'][ka % 8], [nbg, nfg] = [['#f4f1e6', '#27406b'], ['#3a2f25', '#f1ead8'], ['#ffffff', '#2f5a44'], ['#27406b', '#ffffff']][(ka >>> 3) % 4];
        boxAt(conc, mid, out / 2 + 0.02, yc + 0.08, cw, 0.085, out / 2); boxAt(`c|${shade(wall, -0.2)}`, mid, out + 0.03, yc + 0.14, cw + 0.02, 0.16, 0.035); for (const sd of [-1, 1]) boxAt(`c|${shade(wall, -0.2)}`, mid + sd * cw, out / 2 + 0.02, yc + 0.14, 0.035, 0.16, out / 2 + 0.03);   // the slab and its upstand
        boxAt(`c|${shade(wall, -0.4)}`, mid, out - 0.06, yc - 0.008, cw - 0.04, 0.004, 0.012); boxAt(detail?'entryLamp':'c|#fff4d6', mid, out * 0.5, yc - 0.01, 0.16, 0.006, 0.16); boxAt('c|#c9cdce', mid, out * 0.5, yc - 0.004, 0.19, 0.004, 0.19);                          // drip groove; the light
        for (const sd of [-1, 1]) { const q = boxAt(conc, mid + sd * (cw - 0.16), out - 0.2, (base + yc) / 2, 0.1, (yc - base) / 2, 0.1); boxAt(`c|${shade(wall, -0.3)}`, mid + sd * (cw - 0.16), out - 0.2, base + 0.06, 0.13, 0.06, 0.13); surface.solids.as('post').circle(q[0], q[2], 0.14); }
        if(detail || !japanese){
          // Recessed bronze trim, without inventing a residential address.
          boxAt('c|#464240',mid,out+.069,yc+.135,cw-.045,.098,.009);
          for(const dy of [-.064,0,.064])boxAt('c|#8c7c67',mid,out+.085,yc+.135+dy,cw-.055,.015,.017);
        }else{ const q = P(mid, out + 0.068, yc + 0.14); fine.box(`s|${name}|${nbg}|${nfg}|h|HK Round`, q[0], q[1], q[2], e.dx * sg, e.dz * sg, Math.min(cw - 0.25, 1.05), 0.13, 0.006); }
        { const t = mid - (ka & 16 ? 1 : -1) * Math.min(cw - 0.1, 1.55), n = 4, bwid = 0.24, bh2 = 0.11, y0 = base + 1.02;                                                                         // the letter boxes: two rows of four
          boxAt('c|#b9bdbf', t, 0.075, y0 + bh2, n * bwid / 2 + 0.015, bh2 + 0.015, 0.07);
          for (let r2 = 0; r2 < 2; r2++) for (let k = 0; k < n; k++) { const tt = t + (k - (n - 1) / 2) * bwid, yy = y0 + r2 * bh2 * 2 - 0.0 + bh2 * 0.0 + (r2 ? bh2 : 0) * 0 + bh2 * (r2 ? 1.5 : 0.5);
            boxAt('c|#d5d8d9', tt, 0.147, yy, bwid / 2 - 0.006, bh2 / 2 - 0.006, 0.003); boxAt('c|#1c1e20', tt, 0.151, yy + 0.025, bwid / 2 - 0.035, 0.007, 0.002); boxAt('c|#f4f4f1', tt - 0.04, 0.151, yy - 0.02, 0.04, 0.012, 0.002); boxAt('c|#8d9296', tt + 0.07, 0.152, yy - 0.02, 0.01, 0.01, 0.004); } }
        boxAt('c|#3a3d40', mid, 0.75, base + 0.012, 0.6, 0.012, 0.4); boxAt('c|#5a4636', mid, 0.75, base + 0.026, 0.52, 0.004, 0.32);                                                         // the mat
      }
      if ((facade === 'shop' || facade === 'office') && e.len > 4.2 && clear) {
        const accent = pick(signs.awnings, random), nb = Math.max(1, Math.round(e.len / bay)), bw = e.len / nb, mid = Math.floor(nb / 2), dark = 'c|#2b2f33';
        const tc = e.len / 2, dh = Math.min(2.25, g - 0.9);
        if (facade === 'office' && !shopFront) {
          if (!wantsAwning) {   // The canopy over an office door: a steel frame carrying a panel, hung by two rods from plates on the wall, lights in it; and by the door the building's name plate and the board of its tenants
            const cw = Math.min(bw * 0.5, 1.5), yc = base + dh + 0.42, out = 1.15, st = 'c|#5f6366';
            boxAt('c|#d9dcdc', tc, out / 2 + 0.03, yc, cw - 0.03, 0.018, out / 2 - 0.02); boxAt(st, tc, out + 0.01, yc, cw, 0.045, 0.03); boxAt(st, tc, 0.035, yc, cw, 0.045, 0.03); for (const sgn of [-1, 0, 1]) boxAt(st, tc + sgn * (cw - 0.03), out / 2 + 0.02, yc, 0.03, 0.045, out / 2);
            for (const sgn of [-1, 1]) { const t = tc + sgn * (cw - 0.2), a2 = P(t, 0.04, yc + 0.85), b2 = P(t, out - 0.1, yc + 0.05), r2 = 0.009; batch.quad(st, [a2[0], a2[1] + r2, a2[2]], [b2[0], b2[1] + r2, b2[2]], [b2[0], b2[1] - r2, b2[2]], [a2[0], a2[1] - r2, a2[2]]); batch.quad(st, [b2[0], b2[1] + r2, b2[2]], [a2[0], a2[1] + r2, a2[2]], [a2[0], a2[1] - r2, a2[2]], [b2[0], b2[1] - r2, b2[2]]);
              boxAt(st, t, 0.03, yc + 0.85, 0.035, 0.05, 0.02); boxAt('c|#fff4d6', tc + sgn * cw * 0.45, out * 0.55, yc - 0.022, 0.05, 0.004, 0.05); }
            const side = (b.seed >>> 5) & 1 ? 1 : -1, tp = tc + side * (Math.min(bw * 0.5, 1.5) + 0.3);
            boxAt('c|#b9bdbf', tp, 0.03, base + 1.5, 0.2, 0.13, 0.012); boxAt('c|#3a3d40', tp, 0.044, base + 1.53, 0.14, 0.022, 0.002); boxAt('c|#6d7275', tp, 0.044, base + 1.46, 0.1, 0.01, 0.002);                       // the name plate
            boxAt('c|#2f3336', tp, 0.03, base + 1.02, 0.2, 0.26, 0.012); for (let k = 0; k < 6; k++) { boxAt('c|#f1f1ee', tp, 0.044, base + 1.22 - k * 0.08, 0.17, 0.028, 0.002); boxAt('c|#6d7275', tp - 0.04, 0.047, base + 1.22 - k * 0.08, 0.09, 0.007, 0.001); } }   // the tenants' board
          if (random() < 0.55) boxAt(`c|${accent}`, e.len / 2, 0.115, base + g - 0.5, e.len / 2 - 0.24, 0.13, 0.012);                                // colour band
        }
        if (!openF && !e.entryDepth && tradeRow?.face !== 'brush') for (const sgn of [-1, 1]) boxAt('c|#c9cdd0', tc + sgn * 0.14, 0.1, base + 1.05, 0.015, 0.28, 0.015);                                         // handles
        for (let i = 0; i < nb; i++) {
          if (i === mid) continue; const roll0 = random(); if (openF) continue;
          const t = (i + 0.5) * bw, roll = roll0;
          if (roll < 0.16 && !e.open) {                                                                                                              // closed shutter
            boxAt('c|#b3b7b9', t, 0.07, base + dh / 2 + 0.1, bw * 0.42, dh / 2, 0.02);
            for (let k = 1; k < 6; k++) boxAt('c|#8f9496', t, 0.095, base + 0.1 + dh * k / 6, bw * 0.42, 0.012, 0.006);
          } else if (roll < 0.5) {                                                                                                                   // posters on the glass
            // each poster is a sheet with something on it: a coloured head, a picture, lines of print, and tape at the top corners
            for (let k = 0, m = 1 + Math.floor(random() * 3); k < m; k++) { const pt = t + (k - (m - 1) / 2) * 0.55, py = base + 1.0 + random() * 0.6, paper = pick(['#f4f1e6', '#f6ecc4', '#f4f1e6', '#e9eef2'], random), head = pick(['#d94b3d', '#3d7fd9', '#4fa35c', '#e8a53a', '#7a4fb0'], random), tall = random() < 0.5 ? 0.28 : 0.2;
              if(e.entryDepth && Math.abs(pt-e.len/2)<1.23) { random(); continue; }
              if(detail){
                random(); // consume the original paper colour draw
                const sign=e.dx*e.nz-e.dz*e.nx>0?1:-1;
                const kind=k===0 && noodles?0:k===0 && tradeRow?.cell===3?2:1+2*((k+b.seed)&1);
                const w=Math.min(.19,tall*.71);
                boxAt('c|#d9d0bc',pt,.068,py,w,tall,.002);
                printSheet(batch,(u,y)=>P(pt+sign*u,.071,y),0,py,w,tall,kind,b.seed,noodles?10:tradeRow?.cell,k,Math.round(t*10));
                for(const side of [-1,1])boxAt('c|#d5cfb8',pt+side*(w-.027),.073,py+tall-.013,.022,.011,.001);
                continue;
              }
              boxAt(`c|${paper}`, pt, 0.07, py, 0.19, tall, 0.004); boxAt(`c|${head}`, pt, 0.075, py + tall - 0.045, 0.19, 0.045, 0.003); boxAt(`c|${pick(['#8fb7d9', '#e9b4a0', '#b7d9a0', '#f1dc8a'], random)}`, pt, 0.075, py + tall * 0.3, 0.15, tall * 0.28, 0.003);
              for (let l = 0; l < 3; l++) boxAt('c|#3a3d40', pt - 0.03 * (l % 2), 0.075, py - tall * 0.25 - l * 0.045, 0.15 - 0.03 * (l % 2), 0.011, 0.003);
              for (const sgn of [-1, 1]) boxAt('c|#e9e3c8', pt + sgn * 0.17, 0.076, py + tall - 0.012, 0.025, 0.012, 0.003); }
          } else if (roll < 0.62) boxAt(`c|${shade(wall, -0.2)}`, t, 0.07, base + 0.32, bw * 0.42, 0.3, 0.03);                                         // low wall under the window
        }
        // out front (only where the lot has room; these are solid)
        const stand = (t, out, clear = 0) => { const q = P(t, out, 0); if (surface.classAt(q[0], q[2]) !== C.LOT || (clear && claimed(q[0], q[2], clear))) return null; claim(q[0], q[2], Math.max(0.4, clear), true); return q; };
        if (japanese && random() < 0.6) { const q = stand(tc + (random() < 0.5 ? -1 : 1) * (bw * 0.5 + 0.2), 0.75); if (q) { const y = surface.heightAt(q[0], q[2]), any = word(pick(signs.texts, random)), anyBoard = pick(signs.colors, random), text = tradeWord || any, [bg, fg] = tradeBoard || anyBoard;
          standBoard(q[0], y, q[2], e.dx, e.dz, `sb|${text}|${bg}|${fg}|${tradeFace}`); surface.solids.as('sign').circle(q[0], q[2], 0.27, 0.9); } }   // the board on the pavement
        for (const sgn of [-1, 1]) if (random() < 0.5) { const q = stand(tc + sgn * Math.min(bw * 0.5, 1.2), 0.42, 0.45); if (q) { const y = surface.heightAt(q[0], q[2]);
          planters.push([q[0], q[2]]); } }                                                                                          // a potted plant (the same leafy one as by the houses, not a green cone)
        // What the shop sells shows out front. Each shop is one of six trades, and sets out its own things on the pavement.
        if (facade === 'shop') { const trade = tradeRow ? (tradeRow.cell < 6 ? tradeRow.cell : -1) : (b.seed >>> 8) % 6, hsh = k => hash2(b.seed % 7919 + k * 53, k * 17 + 3), sideT = tc + ((b.seed >>> 11) % 2 ? 1 : -1) * Math.min(bw * 0.5 + 0.9, e.len / 2 - 0.7);
          const putAt = (keyName, q, y, hx, hy, hz, along = true) => fine.box(keyName, q[0], y, q[2], along ? e.dx : e.nx, along ? e.dz : e.nz, hx, hy, hz, { bottom: true });
          if (japanese && (trade === 0 || trade === 1) && !openF) {                                                             // a shop curtain over the door (indigo, white or brown), on its pole
            const cloth = ['c|#27406b', 'c|#f1eee4', 'c|#6b3f2a', 'c|#1f2a33', 'c|#7a2f2a'][(b.seed >>> 13) % 5], wN = Math.min(bw * 0.4, 0.95), y = base + dh - 0.02;
            boxAt('c|#5a4636', tc, 0.14, y + 0.02, wN + 0.08, 0.015, 0.015);
            for (let k = 0; k < 4; k++) { const t = tc - wN + (k + 0.5) * wN / 2; boxAt(cloth, t, 0.14, y - 0.2 - (hsh(k) % 3) * 0.015, wN / 4 - 0.012, 0.2, 0.006); if (k === 1 || k === 2) boxAt(cloth === 'c|#f1eee4' ? 'c|#27406b' : 'c|#f1eee4', t, 0.147, y - 0.2, 0.07, 0.07, 0.003); } }
          if (japanese && trade === 4) {                                                                                         // a paper lantern by the door, and crates of empties
            const q = P(tc + Math.min(bw * 0.45, 1.05), 0.32, 0), y = base + 1.55;
            if (detail) {
              const lit = preset.mood?.night || preset.conditions?.time === 'evening' || preset.mood?.precipitation;
              const paper = lit ? 'paperGlow|#992319' : 'c|#c8372b';
              const radius = i => .164 - .048 * ((i - 4) / 4) ** 4;
              for (let j = 0; j < 8; j++) {
                const h = y + j * .05;
                fine.prism(paper, q[0], h, h + .05, q[2], radius(j), 20, radius(j+1));
                if (j) fine.prism('c|#a03825', q[0], h-.002, h+.002, q[2], radius(j)+.0015, 20);
              }
              if (lit) frontageLot.lanternOffset = Math.min(bw * .45, 1.05);
            } else {
              fine.prism('c|#c8372b', q[0], y, y + 0.2, q[2], 0.13, 10, 0.17); fine.prism('c|#c8372b', q[0], y + 0.2, y + 0.4, q[2], 0.17, 10, 0.13);
            }
            fine.prism('c|#15171a', q[0], y - 0.03, y, q[2], 0.1, 8); fine.prism('c|#15171a', q[0], y + 0.4, y + 0.43, q[2], 0.1, 8); fine.box('c|#15171a', q[0], y + 0.53, q[2], e.dx, e.dz, 0.006, 0.1, 0.006); fine.box('c|#15171a', q[0], y + 0.2, q[2], e.nx, e.nz, 0.175, 0.07, 0.01);
            const c = stand(sideT, 0.45); if (c) { const y0 = surface.heightAt(c[0], c[2]); if(detail){
              const part=(key,u,v,h,x,y,z)=>putAt(key,[c[0]+u*e.dx+v*e.nx,0,c[2]+u*e.dz+v*e.nz],y0+h,x,y,z);
              for(let k=0;k<3;k++){
                const key=['c|#bd9228','c|#395e89','c|#a53b28'][k],h=k*.30;
                part(key,0,0,h+.107,.249,.107,.179);
                part('c|#2b2119',0,0,h+.216,.244,.003,.174);
                for(const side of [-1,1]){
                  part(key,.242*side,0,h+.25,.01,.036,.184);
                  for(const u of [-.171,.171])part(key,u,side*.174,h+.245,.066,.033,.01);
                  for(const u of [-.217,0,.217])part(key,u,side*.184,h+.114,.007,.106,.006);
                }
                for(const side of [-1,1]){
                  part(key,0,side*.179,h+.29,.26,.01,.011);
                  part(key,side*.249,0,h+.29,.011,.01,.168);
                }
              }
            }else for (let k = 0; k < 3; k++) { putAt(['c|#e8c53a', 'c|#3d7fd9', 'c|#c8372b'][k], c, y0 + 0.15 + k * 0.31, 0.26, 0.15, 0.19); putAt('c|#15171a', c, y0 + 0.27 + k * 0.31, 0.2, 0.03, 0.13); } surface.solids.as('other').circle(c[0], c[2], 0.3, 0.95); } }
          if (trade === 0) for (let k = 0; k < 3; k++) {                                                                // a greengrocer: sloping boxes of fruit and vegetables, each with its price card
            const c = stand(sideT + (k - 1) * 0.72, 0.5); if (!c) continue; const y0 = surface.heightAt(c[0], c[2]), tone = ['c|#e8862a', 'c|#5aa24a', 'c|#d94b3d', 'c|#e8c53a', 'c|#7a4a8a', 'c|#9ccf5a'][hsh(k) % 6];
            marketTray(produce,fine,putAt,c,e,y0,tone,k);
            surface.solids.as('planter').circle(c[0], c[2], 0.34, 0.8); }
          if (trade === 1) for (let k = 0; k < 4; k++) {                                                                // a florist: buckets of cut flowers on two steps
            const c = stand(sideT + (k % 2 - 0.5) * 0.5 + Math.floor(k / 2) * 0.1, 0.35 + Math.floor(k / 2) * 0.42); if (!c) continue; const y0 = surface.heightAt(c[0], c[2]) + (k < 2 ? 0.3 : 0), bloom = ['c|#e85a8a', 'c|#f2c53a', 'c|#f4f4f1', 'c|#d94b3d', 'c|#9a6ad0', 'c|#f29a4a'][hsh(k) % 6];
            if (k < 2) putAt('c|#8a6a48', c, y0 - 0.15, 0.24, 0.15, 0.2);
            fine.prism(['c|#5d6f7a', 'c|#3a3d40', 'c|#c9cccd'][hsh(k + 9) % 3], c[0], y0, y0 + 0.3, c[2], 0.11, 8, 0.14);
            for (let a = 0; a < 7; a++) { const an = a * 0.9, r = 0.03 + (a % 3) * 0.035, x = c[0] + Math.cos(an) * r, z = c[2] + Math.sin(an) * r; fine.box('c|#4f8a46', x, y0 + 0.42, z, e.dx, e.dz, 0.006, 0.14, 0.006); fine.prism(bloom, x, y0 + 0.54, y0 + 0.6, z, 0.035, 5, 0.012); }
            surface.solids.as('planter').circle(c[0], c[2], 0.2, 0.7); }
          if (trade === 2) { const c = stand(sideT, 0.5); if (c) { const y0 = surface.heightAt(c[0], c[2]);                 // a bookshop: a wagon of magazines and paperbacks
            putAt('c|#6b5140', c, y0 + 0.45, 0.6, 0.03, 0.28); putAt('c|#6b5140', c, y0 + 0.62, 0.6, 0.14, 0.02); for (const sgn of [-1, 1]) { const q2 = [c[0] + e.dx * sgn * 0.5, 0, c[2] + e.dz * sgn * 0.5]; putAt('c|#3a3d40', q2, y0 + 0.22, 0.02, 0.22, 0.24); fine.prism('c|#15171a', q2[0], y0, y0 + 0.08, q2[2], 0.05, 8); }
            for (let k = 0; k < 9; k++) putAt(['c|#d94b3d', 'c|#3d7fd9', 'c|#f4f1e6', 'c|#e8c53a', 'c|#4fa35c', 'c|#7a5ab0', 'c|#f29a4a'][hsh(k) % 7], [c[0] + e.dx * (k - 4) * 0.125 + e.nx * 0.05, 0, c[2] + e.dz * (k - 4) * 0.125 + e.nz * 0.05], y0 + 0.58 + (hsh(k + 5) % 3) * 0.012, 0.05, 0.1, 0.012 + (hsh(k) % 3) * 0.004);
            surface.solids.as('bench').segment(c[0] - e.dx * 0.5, c[2] - e.dz * 0.5, c[0] + e.dx * 0.5, c[2] + e.dz * 0.5, 0.3, 0.9); } }
          if (trade === 3) { const c = stand(sideT, 0.6); if (c) { const y0 = surface.heightAt(c[0], c[2]);                 // a café: a bench, a small table and the menu on an easel
            putAt('c|#8a6a48', c, y0 + 0.42, 0.55, 0.025, 0.17); for (const sgn of [-1, 1]) putAt('c|#3a3d40', [c[0] + e.dx * sgn * 0.45, 0, c[2] + e.dz * sgn * 0.45], y0 + 0.2, 0.02, 0.2, 0.15);
            const t2 = [c[0] + e.dx * 0.95, 0, c[2] + e.dz * 0.95]; fine.prism('c|#3a3d40', t2[0], y0, y0 + 0.66, t2[2], 0.025, 6); fine.prism('c|#d9d4c6', t2[0], y0 + 0.66, y0 + 0.69, t2[2], 0.27, 12); fine.prism('c|#3a3d40', t2[0], y0, y0 + 0.02, t2[2], 0.18, 8);
            fine.prism('c|#f4f4f1', t2[0] + 0.08, y0 + 0.69, y0 + 0.77, t2[2], 0.035, 8, 0.04);
            surface.solids.as('bicycle').segment(c[0] - e.dx * 0.5, c[2] - e.dz * 0.5, c[0] + e.dx * 1.1, c[2] + e.dz * 1.1, 0.22, 0.7); } }
          if (trade === 5) for (let k = 0; k < 2; k++) { const c = stand(sideT + k * 0.42, 0.34); if (!c) continue; const y0 = surface.heightAt(c[0], c[2]), tone = ['c|#c8372b', 'c|#2f66b0', 'c|#e8c53a', 'c|#4fa35c'][hsh(k) % 4];   // capsule-toy machines, two high
            for (let lv = 0; lv < 2; lv++) { const y = y0 + 0.08 + lv * 0.62; putAt(tone, c, y + 0.14, 0.17, 0.14, 0.16); putAt('c|#dfe9ee', c, y + 0.42, 0.16, 0.14, 0.15); putAt(tone, c, y + 0.575, 0.17, 0.015, 0.16);
              for (let a = 0; a < 5; a++) fine.prism(['c|#d94b3d', 'c|#3d7fd9', 'c|#e8c53a', 'c|#4fa35c', 'c|#f29a4a'][(a + hsh(k)) % 5], c[0] + e.dx * (a - 2) * 0.05 + e.nx * 0.155, y + 0.3 + (a % 2) * 0.05, y + 0.36 + (a % 2) * 0.05, c[2] + e.dz * (a - 2) * 0.05 + e.nz * 0.155, 0.03, 6);
              fine.prism('c|#c9cccd', c[0] + e.nx * 0.165, y + 0.12, y + 0.18, c[2] + e.nz * 0.165, 0.035, 8); fine.box('c|#15171a', c[0] + e.nx * 0.165, y + 0.04, c[2] + e.nz * 0.165, e.dx, e.dz, 0.06, 0.03, 0.006); }
            putAt('c|#3a3d40', c, y0 + 0.04, 0.18, 0.04, 0.17); surface.solids.as('other').circle(c[0], c[2], 0.24, 1.3); }
        }
      }
      // --- Breaking up the box ---------------------------------------------------------------
      // A map gives little more than a rectangle, and a rectangle pulled straight up reads as "a 3D box". Real houses have a
      // one-storey wing with its own lean-to roof, a bay window, an outside stair. These are added where the lot has room.
      const lotFree = (w, t0, t1, d0, d1) => { for (let t = t0; t <= t1 + 0.01; t += 0.6) for (const o of [d0, (d0 + d1) / 2, d1]) { const x = w.a[0] + w.dx * t + w.nx * o, z = w.a[1] + w.dz * t + w.nz * o; if (surface.classAt(x, z) !== C.LOT || surface.railAt(x, z) || surface.parkAt?.(x, z)) return false; } return true; };
      // In the yard of one house in three, a steel store shed: ribbed walls, two sliding doors with their recessed grips, a roof that oversails with a lip, on concrete blocks.
      if (facade === 'house' && outerEdges && (b.seed >>> 22) % 3 === 0) { const kd = b.seed >>> 24, col = ['#c9cfd2', '#b9c2b0', '#d9d2c2', '#8a9aa6'][kd % 4];
        for (const w of outerEdges.filter(w2 => w2 !== e && w2.len >= 2.6).sort((p2, q2) => p2.len - q2.len)) { const sw = 0.75, sd = 0.42, t0 = (kd >>> 2) & 1 ? 0.3 : w.len - 0.3 - sw * 2, o0 = 0.45;
          if (!lotFree(w, t0 - 0.15, t0 + sw * 2 + 0.15, 0.3, o0 + sd * 2 + 0.4)) continue;
          const bx3 = (key, t, out, y, hx, hy, hz) => { const q = [w.a[0] + w.dx * t + w.nx * out, y, w.a[1] + w.dz * t + w.nz * out]; fine.box(key, q[0], q[1], q[2], w.dx, w.dz, hx, hy, hz, { bottom: true }); return q; }, tc = t0 + sw, oc = o0 + sd, hS = 0.92;
          for (const [dt, do2] of [[-sw + 0.1, -sd + 0.1], [sw - 0.1, -sd + 0.1], [-sw + 0.1, sd - 0.1], [sw - 0.1, sd - 0.1]]) bx3('c|#9c998f', tc + dt, oc + do2, base + 0.05, 0.1, 0.05, 0.1);
          const q = bx3(`c|${col}`, tc, oc, base + 0.1 + hS, sw, hS, sd); bx3(`c|${shade(col, -0.22)}`, tc, oc, base + 0.1 + hS * 2 + 0.025, sw + 0.05, 0.03, sd + 0.06); bx3(`c|${shade(col, -0.35)}`, tc, oc + sd + 0.062, base + 0.1 + hS * 2 + 0.01, sw + 0.05, 0.02, 0.006);
          for (let k = 0; k < 9; k++) { bx3(`c|${shade(col, -0.12)}`, tc - sw + 0.08 + k * (sw * 2 - 0.16) / 8, oc - sd - 0.003, base + 0.1 + hS, 0.01, hS - 0.04, 0.002); }                                         // ribs on the back
          for (const sgn of [-1, 1]) { bx3(`c|${shade(col, 0.1)}`, tc + sgn * sw / 2, oc + sd + 0.006 + (sgn > 0 ? 0.012 : 0), base + 0.1 + hS - 0.03, sw / 2 - 0.02, hS - 0.07, 0.006); for (let k = 1; k < 4; k++) bx3(`c|${shade(col, -0.1)}`, tc + sgn * sw / 2 - sw / 2 + k * sw / 4, oc + sd + 0.014 + (sgn > 0 ? 0.012 : 0), base + 0.1 + hS - 0.03, 0.006, hS - 0.1, 0.002);
            bx3('c|#3a3d40', tc + sgn * 0.07, oc + sd + 0.016 + (sgn > 0 ? 0.012 : 0), base + 0.1 + hS, 0.014, 0.07, 0.003); }
          bx3('c|#6d7275', tc, oc + sd + 0.02, base + 0.13, sw, 0.012, 0.02); bx3('c|#6d7275', tc, oc + sd + 0.02, base + 0.1 + hS * 2 - 0.05, sw, 0.012, 0.02);                                                 // the door rails
          surface.solids.as('wall').circle(q[0], q[2], 0.72, 1.9); break; } }
      // A house is seldom one box. Against a side or the back, where the plot leaves room, stands a lean-to: a later room, a store, a wash place. Its own
      // walls (boards, or corrugated sheet, or the house's own finish a shade darker) on corner posts, a single slope of corrugated roof with boards under
      // it, a fascia and a gutter, a small window, a plank door.
      if (facade === 'house' && outerEdges && (b.seed >>> 18) % 4 !== 0) { const kl = b.seed >>> 19;
        const cand = outerEdges.filter(w => w !== e && w.len >= 3.6).sort((p2, q2) => ((kl & 1) ? p2.len - q2.len : q2.len - p2.len));
        for (const w of cand) { const Lw = Math.min(w.len - 0.7, 2.3 + (kl % 5) * 0.35), D = 1.5 + ((kl >>> 3) % 4) * 0.2, t0 = (kl >>> 5) & 1 ? 0.25 : w.len - 0.25 - Lw, t1 = t0 + Lw;
          if (!lotFree(w, t0 - 0.2, t1 + 0.2, 0.2, D + 0.5)) continue;
          const W = (t, out, y) => [w.a[0] + w.dx * t + w.nx * out, y, w.a[1] + w.dz * t + w.nz * out], yH = base + Math.min(g - 0.08, 2.7), yL = yH - D * 0.24, both = (key, a2, b2, c2, d2, uv) => { batch.quad(key, a2, b2, c2, d2, uv); batch.quad(key, d2, c2, b2, a2, uv); };
          const skin = [`w|${['#5a4333', '#6b5a48', '#4a3628'][kl % 3]}`, 'r|metal|#8a9498', 'r|metal|#7a5a48', `c|${shade(wall, -0.12)}`, 'r|metal|#5f7a72'][(kl >>> 6) % 5], roofK = `r|metal|${['#5f6a70', '#7a4a3a', '#3f5a52', '#8a8f92'][(kl >>> 9) % 4]}`, tw = 'w|#4a3628', dk = 'c|#2f2a26';
          both(skin, W(t0, D, yL), W(t1, D, yL), W(t1, D, base), W(t0, D, base), [0, 0, Lw / 1.2, (yL - base) / 1.2]);
          for (const t of [t0, t1]) { both(skin, W(t, 0, yL), W(t, D, yL), W(t, D, base), W(t, 0, base), [0, 0, D / 1.2, (yL - base) / 1.2]); batch.tri(skin, W(t, 0, yL), W(t, D, yL), W(t, 0, yH), [0, 0], [D / 1.2, 0], [0, 0.2]); batch.tri(skin, W(t, D, yL), W(t, 0, yL), W(t, 0, yH), [D / 1.2, 0], [0, 0], [0, 0.2]); }
          both(roofK, W(t0 - 0.18, 0, yH + 0.06), W(t1 + 0.18, 0, yH + 0.06), W(t1 + 0.18, D + 0.32, yL - 0.03), W(t0 - 0.18, D + 0.32, yL - 0.03), [0, 0, (Lw + 0.36) / 1.6, (D + 0.3) / 1.6]);
          both(tw, W(t0 - 0.16, 0, yH + 0.02), W(t1 + 0.16, 0, yH + 0.02), W(t1 + 0.16, D + 0.3, yL - 0.07), W(t0 - 0.16, D + 0.3, yL - 0.07), [0, 0, Lw / 1.2, D / 1.2]);
          const bx2 = (key, t, out, y, hx, hy, hz, along = true) => { const q = W(t, out, y); fine.box(key, q[0], q[1], q[2], along ? w.dx : w.nx, along ? w.dz : w.nz, hx, hy, hz, { bottom: true }); return q; };
          bx2(dk, (t0 + t1) / 2, D + 0.33, yL - 0.06, Lw / 2 + 0.19, 0.045, 0.014); bx2('c|#8f9496', (t0 + t1) / 2, D + 0.4, yL - 0.12, Lw / 2 + 0.2, 0.035, 0.045); bx2('c|#3f4346', (t0 + t1) / 2, D + 0.4, yL - 0.095, Lw / 2 + 0.19, 0.012, 0.03);
          bx2('c|#8f9496', t1 + 0.14, D + 0.36, (base + yL - 0.12) / 2 + 0.1, 0.025, (yL - 0.12 - base) / 2 - 0.1, 0.025); bx2(dk, (t0 + t1) / 2, 0.03, yH + 0.09, Lw / 2 + 0.18, 0.03, 0.03);                                             // its pipe down; the flashing against the house
          for (const t of [t0, t1]) bx2(tw, t, D, (base + yL) / 2, 0.05, (yL - base) / 2, 0.05); bx2('c|#a9a69d', (t0 + t1) / 2, D / 2, base + 0.06, Lw / 2 + 0.03, 0.06, D / 2 + 0.03);                                                    // corner posts; the footing
          for (let k = 0, n = Math.max(2, Math.round(Lw / 0.45)); k <= n; k++) bx2(tw, t0 - 0.1 + (Lw + 0.2) * k / n, D + 0.12, yL - 0.115 + 0.045, 0.2, 0.035, 0.022, false);                                                          // rafter ends
          { const tc = t0 + Lw * ((kl >>> 11) & 1 ? 0.3 : 0.7), ws = 0.36, wy = base + 1.5; bx2('c|#e9e6dc', tc, D + 0.012, wy, ws + 0.04, 0.3, 0.012); bx2('c|#8fa6b2', tc, D + 0.022, wy, ws, 0.26, 0.006); bx2('c|#e9e6dc', tc, D + 0.03, wy, 0.012, 0.26, 0.004); bx2('c|#c9c5ba', tc, D + 0.04, wy - 0.31, ws + 0.06, 0.015, 0.03);
            const td = t0 + Lw * ((kl >>> 11) & 1 ? 0.75 : 0.25), dw = 0.36, dh = Math.min(1.85, yL - base - 0.25); bx2('c|#3f2f24', td, D + 0.012, base + 0.12 + dh / 2, dw + 0.04, dh / 2 + 0.03, 0.012); bx2(`w|${['#6b5a48', '#5a4333', '#7a6a58'][kl % 3]}`, td, D + 0.024, base + 0.12 + dh / 2, dw, dh / 2, 0.008);
            for (let k = 1; k < 4; k++) bx2('c|#3f2f24', td - dw + dw * 2 * k / 4, D + 0.033, base + 0.12 + dh / 2, 0.004, dh / 2, 0.002); bx2('c|#8d9296', td + dw - 0.07, D + 0.04, base + 1.05, 0.012, 0.05, 0.012); bx2('c|#9c998f', td, D + 0.3, base + 0.05, dw + 0.1, 0.05, 0.2); }
          { const c0 = W(t0 + D / 2, D / 2, 0), c1 = W(t1 - D / 2, D / 2, 0); surface.solids.as('wall').segment(c0[0], c0[2], c1[0], c1[2], D / 2 + 0.05); }
          break; } }
      const wallTone = `c|${wall}`;
      if ((facade === 'house' || facade === 'townhouse') && levels >= 2 && outerEdges) {
        const sides = outerEdges.filter(w => w !== e && w.len >= 4.2).sort((p, q) => (b.seed * 13 + Math.round(p.len * 7)) % 5 - (b.seed * 13 + Math.round(q.len * 7)) % 5);
        for (const w of sides) {
          if (random() > 0.75) break;
          const depth = 1.7 + random() * 0.9, len = Math.min(w.len - 0.6, Math.max(3, w.len * (0.45 + random() * 0.3))), t0 = random() < 0.5 ? 0.3 : w.len - 0.3 - len, t1 = t0 + len, hA = g - 0.12, rise = depth * 0.34;
          if (!lotFree(w, t0 - 0.3, t1 + 0.3, 0.4, depth + 0.8)) continue;
          const W = (t, out, y) => [w.a[0] + w.dx * t + w.nx * out, y, w.a[1] + w.dz * t + w.nz * out], nb = Math.max(1, Math.round(len / bay)), yb = base, yt = base + hA;
          batch.quad(key('ground'), W(t0, depth, yt), W(t1, depth, yt), W(t1, depth, yb), W(t0, depth, yb), [0, 1 - hA / g, nb, 1], [0.92, 0.92, 0.8, 0.8]);
          for (const t of [t0, t1]) { batch.quad(wallTone, W(t, 0, yt), W(t, depth, yt), W(t, depth, yb), W(t, 0, yb), [0, 0, 1, 1], [0.84, 0.93, 0.8, 0.74]); batch.tri(wallTone, W(t, 0, yt), W(t, depth, yt), W(t, 0, yt + rise), [0, 0], [1, 0], [0, 1], [0.84, 0.93, 0.86]); }
          batch.quad(plain, W(t0, depth, yb), W(t1, depth, yb), W(t1, depth, low - 0.5), W(t0, depth, low - 0.5));
          batch.quad(roofKey, W(t0 - 0.25, 0, yt + rise), W(t1 + 0.25, 0, yt + rise), W(t1 + 0.25, depth + 0.35, yt - 0.1), W(t0 - 0.25, depth + 0.35, yt - 0.1), [0, 0, (len + 0.5) / 2, 0.6]);
          { const q = W((t0 + t1) / 2, depth + 0.33, yt - 0.17); fine.box(`c|${shade(roofColor, -0.38)}`, q[0], q[1], q[2], w.dx, w.dz, len / 2 + 0.25, 0.07, 0.04, { bottom: true }); }
          const s0 = W(t0, depth / 2, 0), s1 = W(t1, depth / 2, 0); surface.solids.as('other').segment(s0[0], s0[2], s1[0], s1[2], depth / 2 + 0.1);
          break;
        }
        // a bay window on an upper floor
        // A bay window, as a joiner builds one: a shelf carried on two brackets, corner posts and mullions, three lights in front and one in each cheek (all
        // real glass), the room's curtains and a pot plant seen behind them, and its own little roof of sheet metal with a fascia.
        if (random() < 0.45 && e.len > 4.5 && clear && H - g > 2.2) { const t = e.len * (random() < 0.5 ? 0.24 : 0.76), yb = base + g + 0.8, yt = yb + 1.1, ym = (yb + yt) / 2, hh2 = (yt - yb) / 2, bw2 = 0.85, d = 0.42, kb = b.seed >>> 9;
          const frame = `c|${['#f1efe9', '#3a3d40', '#6b5a48', '#d5d8d9', '#2f3a40'][kb % 5]}`, n3 = [e.nx, 0, e.nz], roofM = `r|metal|${['#5f6a70', '#7a4a3a', '#3f5a52', '#4a4d52'][(kb >>> 3) % 4]}`;
          boxAt(`c|${shade(wall, -0.1)}`, t, 0.07, ym, bw2 + 0.02, hh2 + 0.04, 0.07);                                                                  // what closes the wall behind it
          boxAt('c|#2a2f35', t, 0.145, ym, bw2 - 0.02, hh2 - 0.02, 0.004);                                                                         // the dark of the room
          for (const sd of [-1, 1]) { const cw = bw2 * (0.28 + ((kb >>> (sd + 4)) & 3) * 0.06), cc = ['#e9e2d0', '#d9c9a8', '#c9d3d9', '#e6d2cf', '#f2efe6'][(kb >>> 6) % 5]; boxAt(`c|${cc}`, t + sd * (bw2 - cw - 0.02), 0.17, ym, cw, hh2 - 0.03, 0.012);
            for (let k = 1; k < 5; k++) boxAt(`c|${shade(cc, -0.14)}`, t + sd * (bw2 - 0.02 - cw * 2 * k / 5), 0.184, ym, 0.005, hh2 - 0.03, 0.002); }                 // the curtains and their folds
          { const q = P(t + ((kb >>> 8) & 1 ? 0.2 : -0.2), 0.3, 0); fine.prism('c|#b5623f', q[0], yb + 0.02, yb + 0.12, q[2], 0.05, 7, 0.065); fine.prism('c|#3f7a3a', q[0], yb + 0.12, yb + 0.3, q[2], 0.09, 6, 0.03); }   // a pot plant on the shelf
          boxAt(frame, t, d / 2, yb - 0.035, bw2 + 0.05, 0.035, d / 2 + 0.04); boxAt(frame, t, d / 2, yt + 0.03, bw2 + 0.05, 0.03, d / 2 + 0.04);                       // the shelf and the head
          for (const sd of [-1, 1]) { boxAt(frame, t + sd * (bw2 - 0.2), d * 0.42, yb - 0.17, 0.022, 0.1, d * 0.42); boxAt(frame, t + sd * (bw2 - 0.2), d * 0.2, yb - 0.3, 0.022, 0.04, d * 0.2);   // brackets
            boxAt(frame, t + sd * bw2, d, ym, 0.03, hh2, 0.03); boxAt(frame, t + sd * bw2 / 3, d, ym, 0.016, hh2, 0.02); boxAt(frame, t + sd * bw2, 0.02, ym, 0.03, hh2, 0.03);
            for (const yy of [yb + 0.025, yt - 0.025]) boxAt(frame, t + sd * bw2, d / 2, yy, 0.025, 0.025, d / 2);
            const A = P(t + sd * bw2, 0.03, yb), B2 = P(t + sd * bw2, d, yb), C2 = P(t + sd * bw2, d, yt), D2 = P(t + sd * bw2, 0.03, yt); panes.quad(A, B2, C2, D2, [0, 0, 1, 1], [e.dx * sd, 0, e.dz * sd]); }
          for (const yy of [yb + 0.025, yt - 0.025]) boxAt(frame, t, d, yy, bw2, 0.025, 0.028); boxAt(frame, t, d, yb + (yt - yb) * 0.7, bw2, 0.012, 0.02);
          panes.quad(P(t - bw2, d - 0.004, yb), P(t + bw2, d - 0.004, yb), P(t + bw2, d - 0.004, yt), P(t - bw2, d - 0.004, yt), [0, 0, 1, 1], n3);
          { const y0 = yt + 0.26, y1 = yt + 0.08, o1 = d + 0.14; batch.quad(roofM, P(t - bw2 - 0.12, 0, y0), P(t + bw2 + 0.12, 0, y0), P(t + bw2 + 0.12, o1, y1), P(t - bw2 - 0.12, o1, y1), [0, 0, 1.2, 0.4]);
            for (const sd of [-1, 1]) batch.tri(`c|${shade(wall, -0.25)}`, P(t + sd * (bw2 + 0.1), 0, y0), P(t + sd * (bw2 + 0.1), o1, y1), P(t + sd * (bw2 + 0.1), 0, y1));
            boxAt('c|#3a3d40', t, o1 + 0.01, y1 - 0.02, bw2 + 0.13, 0.03, 0.012); }
        }
      }
      // Apartments: an open corridor along the back on every upper floor, and a steel stair at its end
      if (facade === 'apartment' && outerEdges && levels >= 2 && levels <= 6) {
        const back = outerEdges.filter(w => w !== e && w.len >= 8 && w.nx * e.nx + w.nz * e.nz < -0.7).sort((p, q) => q.len - p.len)[0];
        if (back && lotFree(back, 0.3, back.len - 0.3, 0.4, 1.9)) {
          const w = back, W = (t, out, y) => [w.a[0] + w.dx * t + w.nx * out, y, w.a[1] + w.dz * t + w.nz * out], floorH2 = (H - g) / Math.max(1, levels - 1), steel = 'c|#7d858a', slab = `c|${shade(wall, -0.16)}`;
          const put = (keyName, t, out, y, hx, hy, hz) => { const q = W(t, out, y); fine.box(keyName, q[0], q[1], q[2], w.dx, w.dz, hx, hy, hz, { bottom: true }); };
          for (let lv = 1; lv < levels; lv++) { const y = base + g + (lv - 1) * floorH2;
            put(slab, w.len / 2, 0.65, y - 0.08, w.len / 2, 0.08, 0.65); put(`c|${shade(wall, -0.06)}`, w.len / 2, 1.27, y + 0.5, w.len / 2, 0.5, 0.03);
            for (let t = 0.1; t <= w.len; t += Math.max(2.4, w.len / Math.round(w.len / 3.6))) put(steel, Math.min(w.len - 0.1, t), 1.25, y - floorH2 / 2 + 0.2, 0.05, floorH2 / 2 + 0.3, 0.05); }
          for (let t = 0.1; t <= w.len; t += Math.max(2.4, w.len / Math.round(w.len / 3.6))) { const q = W(Math.min(w.len - 0.1, t), 1.25, 0); surface.solids.as('post').circle(q[0], q[2], 0.1); }
          // the stair: flights zigzag up beside the end of the corridor
          const sLen = 3.6, sT = w.len + 0.15;
          if (lotFree(w, w.len + 0.2, w.len + 1.5, 0.2, sLen + 0.6)) for (let lv = 1; lv < levels; lv++) {
            const y0 = lv === 1 ? base : base + g + (lv - 2) * floorH2, y1 = base + g + (lv - 1) * floorH2, up = lv % 2 === 1, oA = up ? sLen : 0.2, oB = up ? 0.2 : sLen;
            // One flight of the steel stair: two stringers, a tread and a riser bar at every step, a handrail on each side on balusters, and the
            // landing's own rail. (It was a ramp with a solid side.)
            const lift = (p3, dy) => [p3[0], p3[1] + dy, p3[2]], strip = (k2, p3, q3, h0, h1) => batch.quad(k2, lift(p3, h1), lift(q3, h1), lift(q3, h0), lift(p3, h0)), nT = Math.max(6, Math.round((y1 - y0) / 0.19)), dk = 'c|#5f666a', rail = 'c|#8d9296';
            for (const tt of [sT, sT + 1.1]) { strip(dk, W(tt, oA, y0), W(tt, oB, y1), -0.2, 0.04); strip(rail, W(tt, oA, y0), W(tt, oB, y1), 0.92, 0.96); strip(rail, W(tt, oA, y0), W(tt, oB, y1), 0.5, 0.52);
              for (let k = 0; k <= nT; k += 2) { const f = k / nT; put(rail, tt, oA + (oB - oA) * f, y0 + (y1 - y0) * f + 0.48, 0.012, 0.48, 0.012); } }
            for (let k = 0; k < nT; k++) { const f = (k + 0.5) / nT, o = oA + (oB - oA) * f, y = y0 + (y1 - y0) * (k + 1) / nT; put('c|#9aa0a3', sT + 0.55, o, y - 0.014, 0.55, 0.014, Math.abs(oB - oA) / nT / 2 + 0.012); put(dk, sT + 0.55, o - Math.sign(oB - oA) * Math.abs(oB - oA) / nT / 2, y - 0.03, 0.55, 0.014, 0.008); }
            { const q = W(sT + 1.1, oB, y1 + 0.94), q2 = W(sT + 1.1, oB, y1 + 0.5); fine.box(rail, q[0], q[1], q[2], w.nx, w.nz, 0.5, 0.018, 0.018); fine.box(rail, q2[0], q2[1], q2[2], w.nx, w.nz, 0.5, 0.01, 0.01); for (const dO of [-0.48, 0, 0.48]) put(rail, sT + 1.1, oB + dO, y1 + 0.47, 0.012, 0.47, 0.012); }
            if (!up) for (const o of [oB + 0.48]) { put(rail, sT + 0.55, o, y1 + 0.94, 0.6, 0.018, 0.018); put(rail, sT + 0.55, o, y1 + 0.5, 0.6, 0.01, 0.01); for (let k = 0; k <= 6; k++) put(rail, sT + k * 1.1 / 6, o, y1 + 0.47, 0.01, 0.47, 0.01); }
            put(slab, sT + 0.55, oB, y1 - 0.08, 0.6, 0.08, 0.5);
            if (lv === 1) { const c0 = W(sT + 0.55, 0.3, 0), c1 = W(sT + 0.55, sLen, 0); surface.solids.as('stair').segment(c0[0], c0[2], c1[0], c1[2], 0.6); for (const o of [0.25, sLen]) put(steel, sT + 1.1, o, (base + top) / 2, 0.05, (top - base) / 2, 0.05); }
          }
        }
      }
      // Offices and apartments: vertical ribs (pilasters) on the front
      // --- Not a plain box ---------------------------------------------------------------
      // The map gives little more than a rectangle for most buildings. What makes them stop reading as boxes is what is added to that rectangle:
      // a set-back top, a stair core standing out from a side wall, rows of balconies, ledges and ribs, a false front above a shop.
      const floorUp = (H - g) / Math.max(1, levels - 1), look = (b.seed >>> 7) % 8;
      const onEdge = w => (keyName, t, out, y, hx, hy, hz, along = true) => { const q = [w.a[0] + w.dx * t + w.nx * out, y, w.a[1] + w.dz * t + w.nz * out]; fine.box(keyName, q[0], q[1], q[2], along ? w.dx : w.nx, along ? w.dz : w.nz, hx, hy, hz, { bottom: true }); return q; };
      if ((facade === 'office' || facade === 'public' || facade === 'tower') && H - g > 5 && e.len > 6) {
        const bays = Math.max(1, Math.round(e.len / bay));
        if (!e.articulated && look % 4 !== 1 && bays <= 16) for (let i = 0; i <= bays; i++) boxAt(trimKey, Math.min(e.len - 0.1, Math.max(0.1, i * e.len / bays)), 0.07, (base + g + top) / 2, 0.1, (top - base - g) / 2, 0.1);   // vertical ribs
        if (look % 4 >= 1 && levels <= 14) for (const w of outerEdges.filter(w => !w.articulated && w.len > 5)) for (let lv = 1; lv <= levels - 1; lv++) onEdge(w)(trimKey, w.len / 2, 0.1, base + g + (lv - 1) * floorUp - 0.1, w.len / 2 + 0.1, 0.11, 0.14);   // a ledge at every floor
      }
      // a stair and lift core standing out from a side wall, a little taller than the roof
      if ((facade === 'office' || facade === 'tower' || facade === 'apartment' || facade === 'public') && levels >= 4 && look < 6) {
        const side = outerEdges.filter(w => w !== e && w.len >= 6.5 && Math.abs(w.nx * e.nx + w.nz * e.nz) < 0.5).sort((p, q) => (b.seed + Math.round(p.len * 9)) % 7 - (b.seed + Math.round(q.len * 9)) % 7)[0];
        if (side) { const w = side, half = Math.min(2.1, w.len * 0.22), t = look % 2 ? half + 0.6 : w.len - half - 0.6, depth = 1.5 + (look % 3) * 0.3, rise = 1.3 + (look % 2) * 1.2;
          if (lotFree(w, t - half - 0.3, t + half + 0.3, 0.3, depth + 0.6)) {
            const core = `c|${shade(wall, look % 2 ? -0.14 : 0.06)}`, put = onEdge(w);
            if(detail&&levels<=9&&half>=1.8&&depth>=1.8&&floorUp<4.5&&w.doorBay==null&&
               !surface.solids.hit(w.a[0]+w.dx*t+w.nx,w.a[1]+w.dz*t+w.nz,null,half)){
              // The landing door needs a continuous backing even when
              // the normal facade has a ribbon window behind the stairs.
              put(core,t-half+.42,.105,(base+top)/2,.48,(top-base)/2,.075);
              fireStair(put,fine,w,t,half,depth,base,g,floorUp,levels);
              w.openStair=true;stats.stairs++;(stats.stairViews||=[]).push([w.a[0]+w.dx*t,w.a[1]+w.dz*t,w.nx,w.nz,index]);
            }else{
            put(core, t, depth / 2, (low - 0.4 + top + rise) / 2, half, (top + rise - low + 0.4) / 2, depth / 2);
            put(`c|${shade(wall, -0.3)}`, t, depth / 2, top + rise + 0.06, half + 0.08, 0.06, depth / 2 + 0.08);
            for (let lv = 1; lv <= levels - 1; lv++) put('c|#5d7482', t, depth + 0.005, base + g + (lv - 1) * floorUp + floorUp * 0.5, 0.32, floorUp * 0.3, 0.01);   // a slit window on each landing
            }
            const c0 = [w.a[0] + w.dx * (t - half) + w.nx * depth / 2, w.a[1] + w.dz * (t - half) + w.nz * depth / 2], c1 = [w.a[0] + w.dx * (t + half) + w.nx * depth / 2, w.a[1] + w.dz * (t + half) + w.nz * depth / 2];
            surface.solids.as('other').segment(c0[0], c0[1], c1[0], c1[1], depth / 2 + 0.1);
          } }
      }
      // Apartments: a row of balconies on every floor. The balustrade differs from building to building: solid, frosted glass, or bars
      if (facade === 'apartment' && levels >= 2) {
        const kindB = look % 3, rail = kindB === 0 ? `c|${shade(wall, 0.1)}` : kindB === 1 ? 'c|#b7ccd2' : 'c|#4a4f53', slabKey = `c|${shade(wall, -0.18)}`;
        const fronts = outerEdges.filter(w => !w.openStair && w.len >= 6 && (w === e || w.nx * e.nx + w.nz * e.nz > -0.7)).sort((p, q) => (q === e) - (p === e) || q.len - p.len).slice(0, look < 4 ? 1 : 2);
        for (const w of fronts) { const put = onEdge(w), n = Math.max(1, Math.round(w.len / bay)), step = w.len / n;
          for (let lv = (w !== e && lotFree(w, 0.3, w.len - 0.3, 0.3, 1.5) ? 0 : 1); lv <= levels - 1; lv++) { const y = lv === 0 ? base + 0.1 : base + g + (lv - 1) * floorUp;   // (lv 0: the terrace of the ground-floor flats, fenced like the balconies above)
            // One floor of balconies, as built: the slab with its screed and the drip under its edge; the front (a concrete parapet with an aluminium cap and
            // its joints, or frosted panels between posts under a rail, or bars); the boards between flats that stop short of the edge; the rain pipe at
            // every second board; and what the people there have put out: the outdoor unit, the washing on its pole in the hooks from the ceiling, a quilt over the rail.
            const D = 1.2, L2 = w.len - 0.3, mid = w.len / 2, alu = 'c|#cfd3d4';
            put(slabKey, mid, D / 2, y - 0.08, L2 / 2, 0.08, D / 2); put(`c|${shade(wall, -0.3)}`, mid, D + 0.012, y - 0.08, L2 / 2 + 0.01, 0.095, 0.014); put(`c|${shade(wall, -0.06)}`, mid, D / 2, y + 0.004, L2 / 2 - 0.02, 0.006, D / 2 - 0.02);
            if(detail){
              put('c|#454749',mid,D-.085,y-.186,L2/2,.026,.073);
              put('c|#c2c3bb',mid,D+.042,y-.025,L2/2,.023,.036);
            }
            if (kindB === 0 && (b.seed >>> 7) % 4 !== 0) { const S4 = (t, yy) => [w.a[0] + w.dx * t + w.nx * (D + 0.004), yy, w.a[1] + w.dz * t + w.nz * (D + 0.004)], uo = ((b.seed >>> 13) % 9 + lv * 2) / 9; batch.quad('d|cope', S4(0.15, y + 1.04), S4(w.len - 0.15, y + 1.04), S4(w.len - 0.15, y + 0.1), S4(0.15, y + 0.1), [uo, 0, uo + L2 / 3.4, 1]); }   // (the parapet is streaked under its cap)
            if (kindB === 0) { put(rail, mid, D - 0.045, y + 0.52, L2 / 2, 0.52, 0.045); put(alu, mid, D - 0.045, y + 1.06, L2 / 2 + 0.01, 0.022, 0.065);
              for (let i = 1; i < n; i++) put(`c|${shade(wall, -0.2)}`, i * step, D + 0.002, y + 0.52, 0.006, 0.5, 0.002); for (let i = 0; i < n; i++) put('c|#2b2d2f', (i + 0.5) * step, D + 0.002, y + 0.07, 0.05, 0.02, 0.002); }                     // joints; the weep holes
            else if (kindB === 1) { put(alu, mid, D - 0.03, y + 1.08, L2 / 2, 0.025, 0.035); put(alu, mid, D - 0.03, y + 0.12, L2 / 2, 0.018, 0.02); for (let t = 0.15, k = 0; t <= w.len - 0.14; t += Math.min(1.1, L2 / Math.max(1, Math.round(L2 / 1.0))), k++) put(alu, t, D - 0.03, y + 0.55, 0.02, 0.55, 0.02);
              put('c|#c9dde2', mid, D - 0.03, y + 0.6, L2 / 2 - 0.02, 0.44, 0.006); put('c|#e8f1f2', mid, D - 0.022, y + 0.6, L2 / 2 - 0.02, 0.44, 0.001); }
            else { put(rail, mid, D - 0.03, y + 1.08, L2 / 2, 0.028, 0.03); put(rail, mid, D - 0.03, y + 0.14, L2 / 2, 0.018, 0.018); for (let t = 0.17; t <= w.len - 0.15; t += 0.11) put(rail, t, D - 0.03, y + 0.6, 0.008, 0.46, 0.008); for (let t = 0.15; t <= w.len - 0.14; t += 1.2) put(rail, t, D - 0.03, y + 0.55, 0.02, 0.55, 0.02); }
            if (n <= 14) for (let i = 0; i <= n; i++) { const t = Math.min(w.len - 0.18, Math.max(0.18, i * step)); put('c|#e6e3da', t, D / 2 - 0.08, y + floorUp / 2 - 0.08, 0.014, floorUp / 2 - 0.09, D / 2 - 0.1); put('c|#b9bdbf', t, D / 2 - 0.08, y + floorUp / 2 - 0.08, 0.018, 0.02, D / 2 - 0.1);
              if (i % 2 === 0 && lv === 1) { put('c|#9aa0a3', t + 0.07, D - 0.11, base + (y - base + (levels - 1 - lv + 1) * floorUp) / 2, 0.035, (y - base + (levels - lv) * floorUp) / 2, 0.035); for (let yy = base + 1.2; yy < y + (levels - lv) * floorUp; yy += 1.4) put('c|#6d7275', t + 0.07, D - 0.11, yy, 0.042, 0.015, 0.042); } }
            if (n <= 14) for (let i = 0; i < n; i++) { const hh = hash2(Math.round(w.a[0] * 7) + i * 13, Math.round(w.a[1] * 7) + lv * 29), t = (i + 0.5) * step;
              if (hh % 100 < 62) { const tt = t - step * 0.3; acUnit(w.a[0] + w.dx * tt + w.nx * 0.27, y, w.a[1] + w.dz * tt + w.nz * 0.27, w.nx, w.nz); }
              const screen=detail && lv>0 && step>2.1 && floorUp>2.45 && (hh>>>11)%7===1;
              if(screen){
                // Roll-down fabric under the slab, with a weighted lower rail.
                const width=Math.min(1.68,step*.68), upper=y+floorUp-.22;
                const drop=Math.min(1.62,.55+((hh>>>4)%10)*.117);
                const cloth=['#b5ab90','#92836d','#737f77','#c8c4ac'][(hh>>>24)%4];
                put(rail,t,D-.27,upper,width*.5+.06,.049,.053);
                put('c|'+cloth,t,D-.27,upper-drop*.5,width*.5,drop*.5,.012);
                put('c|#64635e',t,D-.27,upper-drop,width*.5+.015,.022,.026);
                for(let j=1;j<=4;j++)put('c|'+shade(cloth,-.08),t,D-.254,upper-j*drop/5,width*.5,.01,.004);
                stats.balconyShades++;
              }
              if (!screen && (hh >>> 8) % 100 < (detail?39:58)) { const p0 = t - step * 0.1, p1 = t + step * 0.42, yP = y + Math.min(1.95, floorUp - 0.55); put('c|#c9cdce', (p0 + p1) / 2, D - 0.32, yP, (p1 - p0) / 2 + 0.06, 0.013, 0.013);
                for (const tt of [p0 + 0.05, p1 - 0.05]) { put('c|#8d9296', tt, D - 0.32, (yP + y + floorUp - 0.16) / 2, 0.008, (y + floorUp - 0.16 - yP) / 2, 0.008); put('c|#8d9296', tt, D - 0.32, yP - 0.02, 0.012, 0.012, 0.03); }
                hangWashing(put, p0, p1, D - 0.32, yP, hh >>> 3); }
              if ((hh >>> 16) % 100 < 16) { const tt = t + step * 0.15, col = ['#f4f1e8', '#c9d8e8', '#f0d9d2', '#e9e2b8'][(hh >>> 20) & 3]; put(`c|${col}`, tt, D - 0.03, y + 0.85, 0.5, 0.28, 0.085); put(`c|${shade(col, -0.1)}`, tt, D - 0.03, y + 1.12, 0.5, 0.035, 0.1); put(`c|${shade(col, -0.25)}`, tt, D + 0.057, y + 0.62, 0.5, 0.012, 0.002); }   // a quilt airing over the rail
            }
          } }
      }
      // Shops: a false front standing above the roof line, each a different height and colour, so a row of shops has a broken skyline
      if (facade === 'shop' && shape === 'flat' && e.len > 3 && look < 5) {
        const h = 0.5 + (look % 3) * 0.45 + ((b.seed >>> 11) % 5) * 0.08, tone = [shade(wall, -0.12), shade(wall, 0.08), '#6f9488', '#a8703f', '#3f4347', '#b9a36a', '#8b3f35', '#d9d4c6'][(b.seed >>> 9) % 8];
        boxAt(`c|${tone}`, e.len / 2, -0.08, top + parapet + h / 2 - 0.05, e.len / 2, h / 2 + 0.05, 0.1);
        boxAt(`c|${shade(tone, -0.25)}`, e.len / 2, -0.06, top + parapet + h + 0.03, e.len / 2 + 0.06, 0.04, 0.16);
      }
      // A small building with a flat roof is not a box with a lid. Something comes up through the roof (the head of the stair, with its steel door and
      // its lamp), something stands on it (the water tank on its frame, the aerial on its mast, on a house the poles for the washing), and the water that
      // falls on it leaves by spouts through the parapet, each with its stain down the wall.
      if (shape === 'flat' && levels >= 2 && levels < 7 && facade !== 'tower' && facade !== 'shed' && box.short > 4.2 && !mirror) {
        const kr = b.seed >>> 3, at = (u, v) => [box.cx + box.ux * u - box.uz * v, box.cz + box.uz * u + box.ux * v], onRoof = (u, v, r = 0.3) => [[r, r], [-r, r], [r, -r], [-r, -r]].every(([a, c]) => pointInPolygon(...at(u + a, v + c), b.rings));
        const hl = box.long / 2, hs = box.short / 2, su = kr & 4 ? 1 : -1, sv = kr & 8 ? 1 : -1, steel = 'c|#8d9296';
        let headAt = null;
        if (levels >= 3 && kr % 2 === 0 && onRoof(su * (hl - 1.5), sv * (hs - 1.4), 1.3)) { const u = su * (hl - 1.5), v = sv * (hs - 1.4), q = at(u, v), hk = `c|${shade(wall, -0.05)}`; headAt = [u, v];     // the head of the stair
          fine.box(hk, q[0], top + 1.15, q[1], box.ux, box.uz, 1.15, 1.15, 1.0, { bottom: true }); fine.box(`c|${shade(wall, -0.32)}`, q[0], top + 2.36, q[1], box.ux, box.uz, 1.3, 0.06, 1.15);
          const d = at(u - su * 1.165, v), l = at(u - su * 1.19, v), lv2 = at(u - su * 1.17, v + 0.62);
          fine.box('c|#6f777c', d[0], top + 1.0, d[1], -box.uz, box.ux, 0.42, 0.98, 0.02); fine.box('c|#4f565a', d[0], top + 1.0, d[1], -box.uz, box.ux, 0.46, 1.02, 0.012); fine.box('c|#c9cdce', l[0] - box.uz * 0.3, top + 1.0, l[1] + box.ux * 0.3, -box.uz, box.ux, 0.02, 0.06, 0.02);
          fine.box('c|#f4ecd0', l[0], top + 2.12, l[1], -box.uz, box.ux, 0.1, 0.05, 0.05); for (let k = 0; k < 4; k++) fine.box('c|#5f666a', lv2[0], top + 1.7 + k * 0.06, lv2[1], -box.uz, box.ux, 0.14, 0.012, 0.02); }
        if (facade !== 'house' && levels >= 3 && kr % 3 !== 1) { const u = -su * (hl - 1.4), v = sv * (hs - 1.3); if (onRoof(u, v, 0.9)) { const q = at(u, v), tk = ['#e6dfc8', '#d9dcd8', '#c9d3d6'][(kr >>> 5) % 3];                       // the water tank on its frame, the ladder up it
            for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const f = at(u + a * 0.6, v + c * 0.6); fine.box(steel, f[0], top + 0.6, f[1], box.ux, box.uz, 0.04, 0.6, 0.04, { bottom: true }); }
            for (const c of [-1, 1]) { const f = at(u, v + c * 0.6), g2 = at(u + c * 0.6, v); fine.box(steel, f[0], top + 1.16, f[1], box.ux, box.uz, 0.66, 0.04, 0.04); fine.box(steel, g2[0], top + 1.16, g2[1], -box.uz, box.ux, 0.66, 0.04, 0.04); fine.box(steel, f[0], top + 0.5, f[1], box.ux, box.uz, 0.62, 0.02, 0.02); }
            batch.prism(`c|${tk}`, q[0], top + 1.2, top + 2.5, q[1], 0.72, 14); batch.prism(`c|${shade(tk, -0.12)}`, q[0], top + 2.5, top + 2.62, q[1], 0.72, 14, 0.3); for (const y of [1.55, 2.15]) batch.prism(`c|${shade(tk, -0.2)}`, q[0], top + y, top + y + 0.04, q[1], 0.735, 14);
            const ld = at(u + 0.76, v); for (const c of [-1, 1]) fine.box(steel, ld[0] - box.uz * c * 0.15, top + 1.35, ld[1] + box.ux * c * 0.15, box.ux, box.uz, 0.012, 1.3, 0.012); for (let k = 1; k < 9; k++) fine.box(steel, ld[0], top + k * 0.29, ld[1], -box.uz, box.ux, 0.15, 0.01, 0.01);
            const pp = at(u, v - sv * 0.9); fine.prism('c|#6d7275', pp[0], top + 0.05, top + 1.3, pp[1], 0.035, 6); } }
        if (facade === 'house' || (facade === 'shop' && kr % 2)) { const u = su * (headAt ? -0.2 : 0.3) * hl, v = -sv * (hs - 1.0), span = Math.min(1.5, hl * 0.5); if (onRoof(u - span, v) && onRoof(u + span, v)) {                     // the washing on the roof: two posts with their arms, the poles across, what hangs today
            const put2 = (k2, t, o, y, hx, hy, hz) => { const q = at(u + t, v + o); fine.box(k2, q[0], y, q[1], box.ux, box.uz, hx, hy, hz); return [q[0], y, q[1]]; };
            for (const sgn of [-1, 1]) { put2(steel, sgn * span, 0, top + 0.9, 0.022, 0.9, 0.022); const q = at(u + sgn * span, v); fine.box(steel, q[0], top + 1.72, q[1], -box.uz, box.ux, 0.4, 0.018, 0.018); fine.box('c|#9a968c', q[0], top + 0.08, q[1], box.ux, box.uz, 0.14, 0.08, 0.14); }
            for (const o of [-0.3, 0.3]) put2('c|#d9dcdc', 0, o, top + 1.76, span + 0.15, 0.012, 0.012); if (kr % 4) hangWashing(put2, -span + 0.1, span - 0.1, -0.3, top + 1.76, b.seed >>> 6); } }
        { const u = -su * (hl - 0.8), v = -sv * (hs - 0.8); if (onRoof(u, v, 0.3) && kr % 5 !== 0) { const q = at(u, v); fine.prism('c|#9aa0a3', q[0], top, top + 2.6, q[1], 0.022, 6); fine.box('c|#6d7275', q[0], top + 0.06, q[1], box.ux, box.uz, 0.12, 0.06, 0.12);                             // the aerial: mast, boom, the elements across it
            fine.box('c|#c9cdce', q[0], top + 2.5, q[1], box.ux, box.uz, 0.55, 0.01, 0.01); for (let k = 0; k < 7; k++) fine.box('c|#c9cdce', q[0] + box.ux * (-0.5 + k * 0.165), top + 2.5, q[1] + box.uz * (-0.5 + k * 0.165), -box.uz, box.ux, 0.3 - k * 0.025, 0.006, 0.006);
            for (const g2 of [0.9, -0.9]) { const f = at(u + g2, v + g2 * 0.6); batch.quad(steel, [q[0], top + 2.0, q[1]], [q[0], top + 1.985, q[1]], [f[0], top + 0.015, f[1]], [f[0], top + 0.03, f[1]]); } } }
        for (const w of outerEdges) if (w.len > 3 && w !== e) { const t = w.len * (0.25 + ((kr >>> 7) % 5) * 0.12), px = w.a[0] + w.dx * t, pz = w.a[1] + w.dz * t, ys = top - 0.1;                                                              // the spouts through the parapet, and what they have done to the wall
          fine.box(steel, px + w.nx * 0.07, ys, pz + w.nz * 0.07, w.nx, w.nz, 0.08, 0.028, 0.028); fine.box('c|#2b2d2f', px + w.nx * 0.152, ys, pz + w.nz * 0.152, w.nx, w.nz, 0.002, 0.02, 0.02);
          const S5 = (dt, y) => [px + w.dx * dt + w.nx * 0.019, y, pz + w.dz * dt + w.nz * 0.019], uo = ((kr >>> 9) % 13) / 13, hS = Math.min(H * 0.55, 1.8 + (kr % 3) * 0.5); batch.quad('d|cope', S5(-0.22, ys - 0.03), S5(0.22, ys - 0.03), S5(0.22, ys - hS), S5(-0.22, ys - hS), [uo, 0, uo + 0.13, 1]); }
      }
      // --- Tall buildings, part by part --------------------------------------------------------------
      if (shape === 'flat' && rectish && levels >= 7 && facade !== 'shop') {
        const at = (u, v) => [box.cx + box.ux * u - box.uz * v, box.cz + box.uz * u + box.ux * v], hl = box.long / 2, hs = box.short / 2, ry = top + parapet;
        const onRoof = (u, v) => pointInPolygon(...at(u, v), b.rings), along = (keyName, u, v, y, hx, hy, hz, lengthwise = true) => { const q = at(u, v); fine.box(keyName, q[0], y, q[1], lengthwise ? box.ux : -box.uz, lengthwise ? box.uz : box.ux, hx, hy, hz, { bottom: true }); };
        // the coping on the parapet, and a crown band under it
        for (const w of outerEdges) { const put = onEdge(w); put(`c|${shade(wall, -0.32)}`, w.len / 2, 0.02, ry + 0.05, w.len / 2 + 0.06, 0.05, 0.16); put(`c|${shade(wall, -0.2)}`, w.len / 2, 0.06, top - 0.5, w.len / 2 + 0.06, 0.07, 0.07); put(`c|${shade(wall, 0.1)}`, w.len / 2, 0.05, top - 0.75, w.len / 2 + 0.05, 0.03, 0.05); }
        // red aircraft warning lights on the corners, each on its little post, and a lightning rod
        for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const u = a * (hl - 0.25), v = c * (hs - 0.25); if (!onRoof(a * (hl - 0.6), c * (hs - 0.6))) continue; const q = at(u, v);
          fine.prism('c|#8d9294', q[0], ry + 0.1, ry + 0.5, q[1], 0.03, 6); fine.prism('c|#ff4a3a', q[0], ry + 0.5, ry + 0.66, q[1], 0.07, 8, 0.05); fine.prism('c|#5a1612', q[0], ry + 0.46, ry + 0.5, q[1], 0.08, 8); }
        { const q = at(hl * 0.7 * (look % 2 ? 1 : -1), hs * 0.6); if (onRoof(hl * 0.7 * (look % 2 ? 1 : -1), hs * 0.6)) { fine.prism('c|#9aa0a3', q[0], top, top + 4.5, q[1], 0.035, 6, 0.012); fine.prism('c|#6f7477', q[0], top, top + 0.25, q[1], 0.16, 6, 0.1); } }
        // the rails round the roof for the window-cleaning cradle, the trolley on them with its arm, and the cradle hanging down one side
        if (hs > 5 && hl > 6) {
          for (const v of [-(hs - 0.9), hs - 0.9]) for (const dv of [-0.25, 0.25]) along('c|#6f7477', 0, v + dv, top + 0.14, hl - 0.9, 0.035, 0.03);
          for (const u of [-(hl - 0.9), hl - 0.9]) for (const du of [-0.25, 0.25]) along('c|#6f7477', u + du, 0, top + 0.14, hs - 0.9, 0.035, 0.03, false);
          const cu = hl * (0.2 + (look % 3) * 0.2) * (look % 2 ? 1 : -1), cv = hs - 0.9, tone = ['c|#e3a21a', 'c|#d5d8d9', 'c|#3f7fb5'][look % 3];
          along(tone, cu, cv, top + 0.55, 0.7, 0.4, 0.45); along('c|#3a3d40', cu, cv, top + 0.2, 0.75, 0.06, 0.5);
          { const q = at(cu, cv + 0.9), o = at(cu, hs + 0.55); fine.box(tone, q[0], top + 1.05, q[1], -box.uz, box.ux, 1.3, 0.07, 0.07); fine.box('c|#3a3d40', o[0], ry - 1.5, o[1], box.ux, box.uz, 0.9, 0.5, 0.3); fine.box(tone, o[0], ry - 1.02, o[1], box.ux, box.uz, 0.95, 0.03, 0.34);
            for (const du of [-0.8, 0.8]) { const c2 = at(cu + du, hs + 0.55); fine.box('c|#22262a', c2[0], (top + 1.05 + ry - 1.0) / 2, c2[1], box.ux, box.uz, 0.006, (top + 1.05 - ry + 1.0) / 2, 0.006); } }
        }
        // cooling towers and a louvred screen round the plant, on the part of the roof the set-back top leaves free
        { // (where a set-back top stands on the roof, the plant goes on top of that; otherwise along one side of the roof)
          const cr = b.crown, sb = !cr && look !== 3 && look !== 7 && box.short > 8, fl = spec.floor || 3, nf = levels >= 8 && look % 2 ? 2 : 1;
          const L = cr ? box.long * cr.k : sb ? box.long * (0.5 + (look % 3) * 0.12) : box.long, S2 = cr ? box.short * cr.k : sb ? box.short * (0.58 + (look % 2) * 0.16) : box.short, ou = sb ? (box.long - L) / 2 * (look % 2 ? 0.75 : -0.75) : 0, ov = sb ? (box.short - S2) / 2 * (look < 4 ? 0.6 : -0.6) : 0;
          const py = cr ? top + cr.ch + 0.02 : sb ? top + nf * fl + 0.12 : top, side = look < 4 ? -1 : 1, v0 = ov + side * Math.max(0, S2 / 2 - 2.0), n = Math.max(1, Math.min(4, Math.floor((L - 3) / 2.3)));
          for (let k = 0; k < n; k++) { const u = ou - L / 2 + 1.7 + k * 2.3; if (!onRoof(u, v0)) continue; const q = at(u, v0);
            fine.prism('c|#c9cdce', q[0], py + 0.3, py + 1.5, q[1], 0.85, 10, 0.8); fine.prism('c|#8d9294', q[0], py + 1.5, py + 1.75, q[1], 0.6, 10, 0.55); fine.prism('c|#2c3034', q[0], py + 1.75, py + 1.78, q[1], 0.5, 10); fine.prism('c|#5d6266', q[0], py + 0.05, py + 0.3, q[1], 0.6, 6);
            for (let j = 0; j < 4; j++) fine.box('c|#9aa0a3', q[0], py + 0.55 + j * 0.24, q[1], box.ux, box.uz, 0.86, 0.02, 0.86);
            fine.box('c|#6f7477', q[0] - box.uz * side * -1.1, py + 0.25, q[1] + box.ux * side * -1.1, -box.uz, box.ux, 0.5, 0.06, 0.06); }                         // the pipe from each tower
          if (S2 > 6) { const half = Math.min(L / 2 - 0.8, n * 1.15 + 0.4), uc = ou - L / 2 + 1.7 + (n - 1) * 1.15; for (let j = 0; j < 7; j++) along('c|#b4b9ba', uc, v0 - side * 1.4, py + 0.25 + j * 0.27, half, 0.1, 0.03);
            for (const du of [-half, half]) along('c|#8d9294', uc + du, v0 - side * 1.4, py + 1.0, 0.04, 1.0, 0.04); } }
        // a helicopter landing mark where the roof is clear
        if ((b.crown || look === 3 || look === 7) && hs > 7 && hl > 7) { const kk = b.crown ? b.crown.k * 0.9 : 1, r = Math.min(hs, hl) * 0.55 * kk * (b.crown ? 0.7 : 1), y = top + (b.crown ? b.crown.ch : 0) + 0.03; if (b.crown) { /* most crowns carry plant, not a landing mark */ } else {
          for (let k = 0; k < 28; k++) { const a0 = k / 28 * Math.PI * 2, q = at(Math.cos(a0) * r, Math.sin(a0) * r); fine.box('c|#e9c01f', q[0], y, q[1], -Math.sin(a0) * box.ux - Math.cos(a0) * box.uz, -Math.sin(a0) * box.uz + Math.cos(a0) * box.ux, r * 0.115, 0.01, 0.12); }
          along('c|#f4f4f1', -r * 0.3, 0, y, r * 0.42, 0.01, 0.13, false); along('c|#f4f4f1', r * 0.3, 0, y, r * 0.42, 0.01, 0.13, false); along('c|#f4f4f1', 0, 0, y, r * 0.3, 0.01, 0.13); } }
        // At street level: stone-faced columns along the front, a glass canopy on steel arms over the door, and the building's name plate
        if (e && e.len > 9) { const put = onEdge(e), n = Math.max(2, Math.round(e.len / 5)), stone = `c|${shade(wall, -0.22)}`;
          for (let i = 0; i <= n; i++) { const t = Math.min(e.len - 0.35, Math.max(0.35, i * e.len / n)); put(stone, t, 0.12, base + g / 2, 0.32, g / 2, 0.16); put(`c|${shade(wall, -0.36)}`, t, 0.14, base + 0.12, 0.36, 0.12, 0.2); put(`c|${shade(wall, -0.1)}`, t, 0.14, base + g - 0.1, 0.36, 0.08, 0.2); }
          put(`c|${shade(wall, -0.28)}`, e.len / 2, 0.14, base + g + 0.12, e.len / 2 + 0.05, 0.14, 0.18);
          const mid = e.len / 2, cw = Math.min(3.2, e.len * 0.22);
          put('c|#a9c6d2', mid, 1.1, base + g * 0.8, cw, 0.025, 1.1); put('c|#5a5f64', mid, 2.2, base + g * 0.8, cw, 0.05, 0.04); for (const dt of [-cw, 0, cw]) put('c|#5a5f64', mid + dt, 1.1, base + g * 0.8 + 0.05, 0.03, 0.04, 1.1);
          for (const dt of [-cw * 0.7, cw * 0.7]) { const q = [e.a[0] + e.dx * (mid + dt) + e.nx * 1.05, e.a[1] + e.dz * (mid + dt) + e.nz * 1.05]; fine.box('c|#5a5f64', q[0], base + g * 0.8 + 0.5, q[1], e.nx, e.nz, 1.15, 0.012, 0.012); }
          put('c|#2c3034', mid + cw + 0.9, 0.3, base + 1.5, 0.45, 0.28, 0.02); put('c|#d5b46a', mid + cw + 0.9, 0.325, base + 1.55, 0.34, 0.035, 0.004); put('c|#d5b46a', mid + cw + 0.9, 0.325, base + 1.42, 0.22, 0.02, 0.004);
        }
        // Red triangles on the windows the fire brigade can enter by (third floor and up, every few bays): a small thing every Japanese office building has
        if (japanese && e && levels <= 16) { const n = Math.max(1, Math.round(e.len / bay)), step = e.len / n;
          for (let lv = 2; lv <= levels - 1; lv++) for (let i = (lv * 2) % 3; i < n; i += 3) { const t = (i + 0.5) * step, y = base + g + (lv - 1) * floorUp + floorUp * 0.42, q = [e.a[0] + e.dx * t + e.nx * 0.03, e.a[1] + e.dz * t + e.nz * 0.03];
            fine.box('c|#d8261c', q[0], y, q[1], e.dx, e.dz, 0.085, 0.018, 0.004); fine.box('c|#d8261c', q[0], y - 0.045, q[1], e.dx, e.dz, 0.055, 0.02, 0.004); fine.box('c|#d8261c', q[0], y - 0.09, q[1], e.dx, e.dz, 0.025, 0.02, 0.004); }
        }
      }
      // A set-back top: one or two smaller floors on the roof of a taller building, off-centre
      if (!b.crown && shape === 'flat' && rectish && levels >= 4 && box.short > 8 && facade !== 'shop' && look !== 3 && look !== 7) {
        const fl = spec.floor || 3, nf = levels >= 8 && look % 2 ? 2 : 1, ch = nf * fl, L = box.long * (0.5 + (look % 3) * 0.12), S2 = box.short * (0.58 + (look % 2) * 0.16);
        const ou = (box.long - L) / 2 * (look % 2 ? 0.75 : -0.75), ov = (box.short - S2) / 2 * (look < 4 ? 0.6 : -0.6), y0 = top + 0.02, y1 = top + ch;
        const C4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => { const u = ou + a * L / 2, v = ov + c * S2 / 2; return [box.cx + box.ux * u - box.uz * v, box.cz + box.uz * u + box.ux * v]; });
        if (C4.every(([x, z]) => pointInPolygon(x, z, b.rings))) {
          for (let i = 0; i < 4; i++) { const A = C4[i], B = C4[(i + 1) % 4], len = Math.hypot(B[0] - A[0], B[1] - A[1]);
            batch.quad(key('upper'), [A[0], y1, A[1]], [B[0], y1, B[1]], [B[0], y0, B[1]], [A[0], y0, A[1]], [0, 0, Math.max(1, Math.round(len / bay)), nf], [0.95 * aged, 0.95 * aged, 0.84 * aged, 0.84 * aged]);
            fine.box(`c|${shade(wall, -0.25)}`, (A[0] + B[0]) / 2, y1 + 0.12, (A[1] + B[1]) / 2, (B[0] - A[0]) / len, (B[1] - A[1]) / len, len / 2 + 0.12, 0.14, 0.12); }
          batch.quad(roofKey, [C4[0][0], y1 + 0.1, C4[0][1]], [C4[1][0], y1 + 0.1, C4[1][1]], [C4[2][0], y1 + 0.1, C4[2][1]], [C4[3][0], y1 + 0.1, C4[3][1]], [0, 0, L / 4, S2 / 4]);
        }
      }
      // Houses: a carport (where the front of the lot has room)
      if (facade === 'house' && e.len > 6.5 && random() < 0.4 && [1.2, 3.0, 5.2].every(o => deep(o, 1.5) && deep(o, 0.3) && deep(o, 2.8))) {
        const roofY = base + 2.25, c = P(1.55, 3.0, roofY);
        fine.box('c|#c7d2d6', c[0], c[1], c[2], e.nx, e.nz, 2.5, 0.04, 1.4, { bottom: true });
        fine.box('c|#8d9497', c[0], c[1] - 0.07, c[2], e.nx, e.nz, 2.5, 0.03, 0.05);
        for (const [t, o] of [[0.25, 0.7], [0.25, 5.3], [2.85, 0.7], [2.85, 5.3]]) { const p = P(t, o, 0), gy = surface.heightAt(p[0], p[2]); fine.box('c|#8d9497', p[0], (gy + roofY) / 2, p[2], e.dx, e.dz, 0.045, (roofY - gy) / 2, 0.045); surface.solids.as('post').circle(p[0], p[2], 0.08); }
      }
      if ((facade === 'shop' || facade === 'office') && clear) {                                                              // a glass shop door needs handles, and a mat lies in front of it
        const mid = e.len / 2, mat = ['#5d2f2a', '#2f4a3d', '#3a3d40', '#6b5a3c', '#2c3a52'][(b.seed >>> 5) % 5];
        if (!openF && !e.entryDepth && tradeRow?.face !== 'brush') for (const sgn of [-1, 1]) { boxAt('c|#d5d8d9', mid + sgn * 0.09, 0.07, base + 1.1, 0.014, 0.2, 0.012); for (const dy of [-0.17, 0.17]) boxAt('c|#d5d8d9', mid + sgn * 0.09, 0.045, base + 1.1 + dy, 0.012, 0.012, 0.025); }
        if (!e.entryDepth && deep(0.9)) { boxAt(`c|${mat}`, mid, 0.62, base + 0.012, 0.55, 0.012, 0.36); boxAt(`c|${shade(mat, 0.25)}`, mid, 0.62, base + 0.026, 0.42, 0.002, 0.24); }
      }
      // Around the front door: door frame, porch lamp, letterbox
      const door = { house: [0.2, 0.83], apartment: [0.36, 0.87], public: [0.3, 0.8], townhouse: [0.34, 0.89] }[facade];
      if (door && clear && !shopFront) {
        { const q = P(e.len / 2, 0.55, 0); claim(q[0], q[2], 0.65, true); }
        const hw = doorW * door[0], dh = g * door[1], frame = `c|${shade(wall, facade === 'townhouse' ? -0.45 : -0.32)}`;
        for (const s of [-1, 1]) boxAt(frame, e.len / 2 + s * (hw + 0.05), 0.05, base + dh / 2, 0.06, dh / 2, 0.07);
        boxAt(frame, e.len / 2, 0.05, base + dh + 0.05, hw + 0.11, 0.06, 0.08);
        if (facade === 'house') {
          // The door itself, in relief: one of four kinds (a slit of glass, two panels, slats, or a latticed sliding door), each house its own colour,
          // with a long handle, a sill plate and an intercom beside it.
          const mid = e.len / 2, kindD = (b.seed >>> 4) % 4, col = ['#6b4a35', '#3b2f2a', '#2f4a3d', '#2c3a52', '#e8e4da', '#1f2226', '#8a5a3c', '#5d2f2a'][(b.seed >>> 6) % 8], leaf = `c|${col}`, lite = `c|${shade(col, 0.16)}`, metal = 'c|#c9cccd';
          // The doorway is a hole in the wall with the leaf standing back in it: linings down both jambs and across the head, a stone threshold, and the
          // shadow the reveal throws on the door.
          const rec = front.recess ? front.recess.d : 0, dAt = (k2, t2, o2, ...r2) => boxAt(k2, t2, o2 - rec, ...r2), lining = `c|${shade(col, -0.25)}`;
          if (rec) { for (const s2 of [-1, 1]) boxAt(lining, mid + s2 * (hw + 0.008), -rec / 2 + 0.01, base + dh / 2, 0.014, dh / 2, rec / 2 + 0.02); boxAt(lining, mid, -rec / 2 + 0.01, base + dh + 0.008, hw + 0.02, 0.014, rec / 2 + 0.02);
            boxAt('c|#8f8b82', mid, -rec / 2 + 0.03, base + 0.022, hw + 0.02, 0.022, rec / 2 + 0.05); boxAt('c|#1d1b19', mid, -rec + 0.062, base + dh - 0.03, hw, 0.03, 0.002); }
          dAt(leaf, mid, 0.03, base + dh / 2, hw, dh / 2, 0.03);
          if (kindD === 0) { dAt('c|#8fb0c2', mid - hw * 0.55, 0.062, base + dh * 0.55, hw * 0.13, dh * 0.33, 0.004); dAt(lite, mid + hw * 0.2, 0.062, base + dh / 2, hw * 0.5, dh * 0.44, 0.003); }
          else if (kindD === 1) { for (const [y, h] of [[0.7, 0.2], [0.3, 0.16]]) { dAt(lite, mid, 0.062, base + dh * y, hw * 0.7, dh * h, 0.004); dAt(leaf, mid, 0.066, base + dh * y, hw * 0.56, dh * h - 0.08, 0.003); } }
          else if (kindD === 2) { for (let k = 0; k < 5; k++) dAt(lite, mid, 0.062, base + dh * (0.2 + k * 0.15), hw * 0.8, 0.02, 0.004); dAt('c|#8fb0c2', mid, 0.062, base + dh * 0.9, hw * 0.5, dh * 0.035, 0.004); }
          else { dAt('c|#d9dedb', mid, 0.062, base + dh * 0.55, hw * 0.86, dh * 0.36, 0.004); for (let k = -3; k <= 3; k++) dAt(leaf, mid + k * hw * 0.25, 0.068, base + dh * 0.55, 0.012, dh * 0.36, 0.004); for (const y of [0.4, 0.55, 0.7]) dAt(leaf, mid, 0.068, base + dh * y, hw * 0.86, 0.012, 0.004); dAt(leaf, mid, 0.07, base + dh / 2, 0.02, dh / 2, 0.006); }
          if (kindD !== 3) { dAt(metal, mid + hw * 0.68, 0.1, base + 1.08, 0.014, 0.24, 0.012); for (const dy of [-0.2, 0.2]) dAt(metal, mid + hw * 0.68, 0.075, base + 1.08 + dy, 0.012, 0.012, 0.025); dAt('c|#3a3d40', mid + hw * 0.68, 0.064, base + 0.92, 0.02, 0.03, 0.004); }
          else dAt(metal, mid + 0.07, 0.072, base + 1.0, 0.015, 0.07, 0.006);
          dAt('c|#9a9ea0', mid, 0.06, base + 0.025, hw + 0.02, 0.025, 0.07);                                                     // sill plate
          boxAt('c|#ecebe6', mid - hw - 0.32, 0.03, base + 1.38, 0.05, 0.085, 0.02); boxAt('c|#22262a', mid - hw - 0.32, 0.052, base + 1.42, 0.022, 0.022, 0.003); boxAt('c|#8d9294', mid - hw - 0.32, 0.052, base + 1.34, 0.03, 0.012, 0.003);   // intercom
          boxAt('c|#2f3336', mid - hw - 0.32, 0.03, base + 1.62, 0.09, 0.045, 0.008); boxAt('c|#f1efe6', mid - hw - 0.32, 0.04, base + 1.62, 0.075, 0.03, 0.003);                                                                   // name plate
        }
        if (facade === 'house' || facade === 'townhouse') { boxAt('c|#3a3d40', e.len / 2 + hw + 0.32, 0.07, base + g * 0.68, 0.05, 0.03, 0.07); boxAt((detail||!japanese)?'entryLamp':'s|灯|#fff3cf|#fff3cf|h', e.len / 2 + hw + 0.32, 0.12, base + g * 0.68 - 0.1, 0.06, 0.08, 0.05); }
        if ((facade === 'house' || facade === 'townhouse') && random() < 0.6) {                                              // meter boxes on the wall, and gas cylinders standing beside it
          const t = random() < 0.5 ? 0.45 : e.len - 0.45;
          for (const dt of [-0.38, -0.02, 0.36]) { const q = P(t + (t < e.len / 2 ? -dt : dt), 0.24, 0); claim(q[0], q[2], 0.2, true); }
          // The electricity meter: a grey back box, the meter under its clear cover with the dial strip and the turning disc showing, and the conduit running up to the eaves.
          boxAt('c|#c9cbc6', t, 0.035, base + 1.5, 0.11, 0.16, 0.035); boxAt('c|#e9ebe8', t, 0.085, base + 1.53, 0.085, 0.105, 0.03); boxAt('c|#f6f6f1', t, 0.118, base + 1.56, 0.06, 0.022, 0.003);
          boxAt('c|#2b2e31', t, 0.119, base + 1.56, 0.05, 0.012, 0.003); boxAt('c|#b23a32', t, 0.118, base + 1.49, 0.045, 0.004, 0.003); boxAt('c|#8d9294', t, 0.06, base + 1.37, 0.06, 0.035, 0.04);
          { const q = P(t, 0.03, 0); fine.prism('c|#b9bdb8', q[0], base + 1.66, Math.max(base + 1.9, top - 0.15), q[2], 0.018, 6); }
          const m = t < e.len / 2 ? -1 : 1;
          // The gas meter, lower down: a cream box with its counter window, on two pipes that go down into the ground, one with a red shut-off handle.
          boxAt('c|#e6e0cf', t + m * 0.36, 0.1, base + 0.62, 0.1, 0.11, 0.06); boxAt('c|#2b2e31', t + m * 0.36, 0.162, base + 0.67, 0.05, 0.016, 0.003); boxAt('c|#f6f6f1', t + m * 0.36, 0.164, base + 0.67, 0.042, 0.009, 0.003);
          for (const sgn of [-1, 1]) { const q = P(t + m * 0.36 + sgn * 0.065, 0.1, 0), gq = surface.heightAt(q[0], q[2]); fine.prism('c|#8f9496', q[0], gq, base + 0.52, q[2], 0.016, 6); }
          boxAt('c|#c5392f', t + m * 0.36 - 0.065, 0.13, base + 0.3, 0.035, 0.008, 0.012);
          if (deep(0.45, t) && random() < 0.6) {
            // Gas cylinders: a foot ring, the body with its label, the rounded shoulder, a guard collar round the valve, the hose to the regulator on the wall, and a chain holding the pair.
            for (const k of [0, 1]) {
              const tk = t - m * (0.02 + k * 0.36), q = P(tk, 0.24, 0), gy2 = surface.heightAt(q[0], q[2]);
              fine.prism('c|#6f7477', q[0], gy2, gy2 + 0.05, q[2], 0.16, 12); fine.prism('c|#b9bdbf', q[0], gy2 + 0.05, gy2 + 0.98, q[2], 0.15, 12);
              fine.prism('c|#b0b4b6', q[0], gy2 + 0.98, gy2 + 1.07, q[2], 0.15, 12, 0.11); fine.prism('c|#a5a9ab', q[0], gy2 + 1.07, gy2 + 1.12, q[2], 0.11, 12, 0.05);
              fine.prism('c|#7d8284', q[0], gy2 + 1.12, gy2 + 1.24, q[2], 0.085, 10); fine.prism('c|#c9a03a', q[0], gy2 + 1.14, gy2 + 1.28, q[2], 0.028, 6); boxAt('c|#2b2e31', tk, 0.24, gy2 - base + base + 1.29, 0.04, 0.008, 0.04);
              boxAt('c|#f1efe6', tk, 0.392, base + (gy2 - base) + 0.62, 0.07, 0.09, 0.003); boxAt('c|#c5392f', tk, 0.394, base + (gy2 - base) + 0.67, 0.055, 0.018, 0.003);
              boxAt('c|#d18a2c', tk, 0.12, base + (gy2 - base) + 1.2, 0.008, 0.008, 0.12);                                                        // hose to the wall
              surface.solids.as('gas_cylinder').circle(q[0], q[2], 0.18, 1.2);
            }
            const gyc = surface.heightAt(...[P(t - m * 0.2, 0.24, 0)].flatMap(q => [q[0], q[2]])) - base;
            boxAt('c|#8d9294', t - m * 0.2, 0.03, base + gyc + 1.2, 0.3, 0.012, 0.012); boxAt('c|#6f7477', t - m * 0.2, 0.03, base + gyc + 1.32, 0.05, 0.04, 0.03);        // manifold and regulator
            boxAt('c|#9a9ea0', t - m * 0.2, 0.4, base + gyc + 0.78, 0.34, 0.006, 0.004); for (const sgn of [-1, 1]) boxAt('c|#9a9ea0', t - m * 0.2 + sgn * 0.34, 0.2, base + gyc + 0.78, 0.004, 0.006, 0.2);   // chain
          }
        }
        if (facade === 'house' && deep(1.5, e.len / 2 + 1.2) && random() < 0.7) {
          const p = P(e.len / 2 + Math.min(1.2, e.len / 2 - 0.3), 1.35, 0), gy = surface.heightAt(p[0], p[2]);
          claim(p[0], p[2], 0.3, true);
          // A letterbox on its post: a foot plate, the post, the box with a lid that overhangs, the dark slot, a newspaper holder under it and the name strip.
          const rr = random(), lb = rr < 0.15 ? '#a8443c' : ['#c9cccd', '#2f4a3d', '#2b2e31', '#3d5a80', '#6b4a35', '#e6e2d6', '#8d9296'][(b.seed >>> 9) % 7], F = (keyName, y, hx, hy, hz, out = 0) => fine.box(keyName, p[0] + e.nx * out, gy + y, p[2] + e.nz * out, e.dx, e.dz, hx, hy, hz);
          const dk = `c|${shade(lb, -0.25)}`, lt = `c|${shade(lb, 0.18)}`;
          F('c|#55595c', 0.01, 0.085, 0.01, 0.085); for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fine.box('c|#8d9296', p[0] + e.dx * sx * 0.06 + e.nx * sz * 0.06, gy + 0.024, p[2] + e.dz * sx * 0.06 + e.nz * sz * 0.06, e.dx, e.dz, 0.012, 0.006, 0.012);   // the foot plate and its four bolts
          F('c|#6d7275', 0.5, 0.02, 0.48, 0.02); F('c|#55595c', 0.985, 0.05, 0.008, 0.05);                                                                    // the post and the plate the box sits on
          F(`c|${lb}`, 1.115, 0.155, 0.12, 0.062); F(dk, 1.115, 0.158, 0.123, 0.004, -0.06);                                                                  // the body and its back
          F(dk, 1.245, 0.168, 0.008, 0.074, 0.006); F(`c|${lb}`, 1.26, 0.15, 0.008, 0.055, -0.006); F(dk, 1.236, 0.168, 0.006, 0.004, 0.082);                       // the lid in two steps, and the lip that throws the rain clear of the slot
          F('c|#141516', 1.2, 0.125, 0.011, 0.003, 0.0625); F(lt, 1.207, 0.128, 0.006, 0.004, 0.066); F(lt, 1.176, 0.13, 0.003, 0.002, 0.0635);                    // the slot, its flap, the seam under it
          F(lt, 1.09, 0.135, 0.07, 0.002, 0.0635); F(dk, 1.09, 0.137, 0.072, 0.001, 0.063); { const q = [p[0] + e.dx * 0.09 + e.nx * 0.066, p[2] + e.dz * 0.09 + e.nz * 0.066]; fine.prism('c|#c9cccd', q[0], gy + 1.075, gy + 1.105, q[1], 0.014, 8); }   // the door below, with its lock
          F('c|#f4f1e6', 1.13, 0.07, 0.016, 0.002, 0.0655, ); F('c|#3a3d40', 1.13, 0.05, 0.004, 0.001, 0.0668);                                                  // the name strip
          for (const sgn of [-1, 1]) { fine.box('c|#c9cccd', p[0] + e.dx * sgn * 0.11 + e.nx * 0.03, gy + 0.955, p[2] + e.dz * sgn * 0.11 + e.nz * 0.03, e.dx, e.dz, 0.005, 0.04, 0.005); fine.box('c|#c9cccd', p[0] + e.dx * sgn * 0.11 + e.nx * 0.03, gy + 0.915, p[2] + e.dz * sgn * 0.11 + e.nz * 0.03, e.dx, e.dz, 0.005, 0.005, 0.07); }
          F('c|#c9cccd', 0.915, 0.115, 0.005, 0.005, 0.1); F('c|#c9cccd', 0.915, 0.115, 0.005, 0.005, -0.04); if ((b.seed >>> 12) % 3 === 0) F('c|#e9e6dc', 0.945, 0.085, 0.022, 0.05, 0.03);                    // the holder for the newspaper (and sometimes the paper in it)
          surface.solids.as('other').circle(p[0], p[2], 0.14, 1.2);
        }
      }
      // An engawa: on some tiled wooden houses, beside the front door, a run of paper screens (shoji) opens onto a narrow veranda of boards under its
      // own small roof, with a stepping stone before it. One screen stands slid open. (Only where the plot leaves room for it.)
      if (clear && facade === 'house' && spec.roofTexture === 'kawara' && shape !== 'flat' && !balcony && e.len >= 7.2 && (b.seed >>> 7) % 100 < 45) {
        const L = Math.min(3.6, e.len / 2 - doorW / 2 - 0.8), side = (b.seed >>> 3) & 1 ? 1 : -1, tc = e.len / 2 + side * (doorW / 2 + 0.55 + L / 2);
        const free = t => { const q = P(t, 0.6, 0); return !claimed(q[0], q[2], 0.75); };                         // nothing already stands there (a gas cylinder, a meter, an air conditioner)
        if (L >= 2.2 && deep(1.7, tc) && deep(1.7, tc - L / 2) && deep(1.7, tc + L / 2) && [-0.5, -0.25, 0, 0.25, 0.5].every(f => free(tc + f * L))) {
          const wood = 'c|#6e5238', pale = 'c|#8d6f4d', paper = (b.seed >>> 13) % 10 < 6 ? 'l|#f0ebdf' : 'c|#f0ebdf',   // in six houses of ten someone is at home in the evening
             y0 = base + 0.42, y1 = Math.min(base + g - 0.35, base + 2.15), hh = (y1 - y0) / 2, n = 4, w = (L - 0.12) / n, open = (b.seed >>> 11) % n;
          boxAt('c|#3a3028', tc, 0.03, y0 + hh, L / 2, hh, 0.004);                                                    // the room behind, in shadow
          boxAt('c|#a89f72', tc, 0.045, y0 + 0.05, L / 2 - 0.05, 0.05, 0.02);                                         // the edge of the tatami
          for (let k = 0; k < n; k++) { const t = tc - L / 2 + 0.06 + w * (k + 0.5); if (k === open) continue; const o = k % 2 ? 0.075 : 0.055;
            { const q = P(t, o, y0 + hh); (paper[0] === 'l' ? batch : fine).box(paper, q[0], q[1], q[2], e.dx, e.dz, w / 2 - 0.02, hh - 0.03, 0.008); }
            for (const sg of [-1, 1]) boxAt(wood, t + sg * (w / 2 - 0.02), o + 0.006, y0 + hh, 0.02, hh, 0.012); boxAt(wood, t, o + 0.006, y0 + 0.03, w / 2, 0.03, 0.012); boxAt(wood, t, o + 0.006, y1 - 0.03, w / 2, 0.03, 0.012);
            boxAt(wood, t, o + 0.008, y0 + hh, 0.006, hh, 0.004); for (const f of [0.25, 0.5, 0.75]) boxAt(wood, t, o + 0.008, y0 + (y1 - y0) * f, w / 2 - 0.02, 0.006, 0.004);
            boxAt('c|#d9d1bf', t, o + 0.004, y0 + 0.22, w / 2 - 0.03, 0.17, 0.006); }                                 // the wooden board at the foot of each screen
          { const to = tc - L / 2 + 0.06 + w * (open + 0.5);                                                         // seen through the open screen: a low table with a teapot, a cushion, a hanging scroll in the alcove
            boxAt('c|#e6dfcb', to + w * 0.18, 0.036, y0 + 1.05, 0.11, 0.42, 0.004); boxAt('c|#3b4a3a', to + w * 0.18, 0.038, y0 + 1.1, 0.07, 0.2, 0.004);
            boxAt('c|#5a3d26', to - w * 0.05, 0.04, y0 + 0.3, w * 0.3, 0.025, 0.006); for (const sg of [-1, 1]) boxAt('c|#4a3220', to - w * 0.05 + sg * w * 0.26, 0.04, y0 + 0.19, 0.02, 0.09, 0.006);
            boxAt('c|#2f5d57', to - w * 0.1, 0.042, y0 + 0.37, 0.05, 0.045, 0.006); boxAt('c|#a8322b', to + w * 0.3, 0.042, y0 + 0.14, 0.11, 0.035, 0.006); }
          // on the veranda: a cushion, a potted plant, and a pair of sandals on the stepping stone
          boxAt(`c|${['#a8322b', '#2f4a6b', '#6b5a3c'][(b.seed >>> 9) % 3]}`, tc + side * L * 0.22, 0.45, base + 0.435, 0.2, 0.028, 0.2);
          { const q = P(tc - side * (L / 2 - 0.25), 0.72, base + 0.407); fine.prism('c|#9a5b3c', q[0], q[1], q[1] + 0.2, q[2], 0.1, 8, 0.13); fine.prism('c|#3f7a3a', q[0], q[1] + 0.2, q[1] + 0.5, q[2], 0.17, 7, 0.06); fine.prism('c|#4d8f45', q[0], q[1] + 0.32, q[1] + 0.62, q[2], 0.1, 6, 0.02); }
          for (const sg of [-1, 1]) boxAt('c|#3a2a1c', tc + side * -0.3 + sg * 0.09, 1.3, base + 0.175, 0.045, 0.012, 0.11);
          boxAt(wood, tc, 0.07, y1 + 0.05, L / 2 + 0.06, 0.05, 0.07); boxAt(wood, tc, 0.07, y0 - 0.035, L / 2 + 0.06, 0.035, 0.07);                  // lintel and sill
          for (const sg of [-1, 1]) boxAt(wood, tc + sg * (L / 2 + 0.03), 0.07, (y0 + y1) / 2, 0.045, hh + 0.08, 0.07);
          boxAt(pale, tc, 0.52, base + 0.385, L / 2 + 0.12, 0.022, 0.5); for (let o = 0.16; o < 1; o += 0.14) boxAt('c|#6f5539', tc, o, base + 0.409, L / 2 + 0.12, 0.002, 0.006);   // the boards of the veranda
          boxAt(wood, tc, 1.0, base + 0.33, L / 2 + 0.12, 0.05, 0.025); for (const f of [-1, 0, 1]) boxAt(wood, tc + f * (L / 2 - 0.05), 0.92, base + 0.15, 0.04, 0.15, 0.04);          // its edge, on short posts
          const ey = Math.min(base + g * 0.97, y1 + 0.5);                                                             // the small roof over it, on two posts
          batch.quad(roofKey, P(tc - L / 2 - 0.3, 0.02, ey), P(tc + L / 2 + 0.3, 0.02, ey), P(tc + L / 2 + 0.3, 1.35, ey - 0.28), P(tc - L / 2 - 0.3, 1.35, ey - 0.28), [0, 0, (L + 0.6) / 2, 0.7]);
          batch.quad(`c|${shade(wall, -0.25)}`, P(tc - L / 2 - 0.3, 1.33, ey - 0.32), P(tc + L / 2 + 0.3, 1.33, ey - 0.32), P(tc + L / 2 + 0.3, 0.02, ey - 0.04), P(tc - L / 2 - 0.3, 0.02, ey - 0.04));
          boxAt(wood, tc, 1.3, ey - 0.33, L / 2 + 0.3, 0.04, 0.035);
          for (const sg of [-1, 1]) { const q = boxAt(wood, tc + sg * (L / 2 + 0.05), 0.97, (base + 0.4 + ey - 0.3) / 2, 0.045, (ey - 0.3 - base - 0.4) / 2, 0.045); surface.solids.as('post').circle(q[0], q[2], 0.08); }
          (scene.verandas ||= []).push({ x: P(tc, 0.5, 0)[0], z: P(tc, 0.5, 0)[2], nx: e.nx, nz: e.nz, length: L });
          boxAt('c|#8c877d', tc + side * -0.3, 1.32, base + 0.08, 0.42, 0.08, 0.24);                                    // the stepping stone
          { const A = P(tc - L / 2 - 0.1, 0.5, 0), B = P(tc + L / 2 + 0.1, 0.5, 0); surface.solids.as('other').segment(A[0], A[2], B[0], B[2], 0.5, 0.5); const q = P(tc, 0.7, 0); pad(q[0], q[2], e.dx, e.dz, L / 2 + 0.4, 0.9); claim(q[0], q[2], L / 2 + 0.5, true); }
        }
      }
      if (clear && DOOR_CANOPY[facade] && !wantsAwning && !spec.pent && !balcony) {
        if (facade === 'house' && deep(1.5) && random() < 0.75) {                                                                               // a porch: a small lean-to roof on two posts
          // The porch of a house, built as carpenters or sash-makers build one. Two in three are timber: a lean-to of tiles on boards over rafters, a beam on two
          // posts that stand on stones, a fascia, the gutter under the edge with its pipe down one post. The third is the aluminium canopy of a newer house: a thin
          // tray with an upturned lip, hung on two rods from the wall. Under either, a step of tiles with its nosing and a lower tread.
          const hw = doorW * 0.5 + 0.3, mid = e.len / 2, kp = b.seed >>> 10, alu = kp % 3 === 2, y1 = base + g * 0.98, y0 = alu ? y1 - 0.06 : base + g * 0.84, out = alu ? 0.95 : 1.3, th = 0.06;
          if (!alu) { const tw = `w|${['#5a4333', '#4a3628', '#6b5a48', '#3f2f24'][kp % 4]}`, dk = `c|${shade(roofColor, -0.38)}`;
            batch.quad(roofKey, P(mid - hw, 0.02, y1), P(mid + hw, 0.02, y1), P(mid + hw, out, y0), P(mid - hw, out, y0), [0, 0, hw, 0.6]);                                   // tiles
            batch.quad(tw, P(mid + hw, 0.02, y1 - th), P(mid - hw, 0.02, y1 - th), P(mid - hw, out, y0 - th), P(mid + hw, out, y0 - th), [0, 0, hw, 0.8]);                    // the boards under them
            for (const t of [mid - hw, mid + hw]) { batch.quad(dk, P(t, 0.02, y1), P(t, out, y0), P(t, out, y0 - th), P(t, 0.02, y1 - th)); batch.quad(dk, P(t, out, y0), P(t, 0.02, y1), P(t, 0.02, y1 - th), P(t, out, y0 - th)); }
            boxAt(dk, mid, out + 0.012, y0 - th / 2, hw + 0.015, th / 2 + 0.012, 0.014); boxAt(dk, mid, 0.04, y1 + 0.02, hw + 0.02, 0.035, 0.03);                              // fascia; flashing at the wall
            for (let k = 0, n = Math.max(2, Math.round(hw * 2 / 0.4)); k <= n; k++) { const q = P(mid - hw + 0.04 + (hw * 2 - 0.08) * k / n, out - 0.2, y0 - th - 0.012); fine.box(tw, q[0], q[1], q[2], e.nx, e.nz, 0.2, 0.035, 0.024); }   // rafter ends
            boxAt(tw, mid, out - 0.18, y0 - th - 0.11, hw - 0.03, 0.055, 0.05);                                                                                                // the beam
            for (const sgn of [-1, 1]) { const t = mid + sgn * (hw - 0.12), q = boxAt(tw, t, out - 0.18, (base + 0.3 + y0 - th - 0.16) / 2, 0.055, (y0 - th - 0.16 - base - 0.3) / 2, 0.055); boxAt('c|#9c998f', t, out - 0.18, base + 0.21, 0.1, 0.1, 0.1); surface.solids.as('post').circle(q[0], q[2], 0.1);
              boxAt(tw, t, (out - 0.18) / 2, y0 - th - 0.11 + (y1 - y0) * 0.35, 0.04, 0.045, (out - 0.18) / 2); }                                                              // posts on their stones, and the ties back to the wall
            boxAt('c|#6b6f72', mid, out + 0.07, y0 - th - 0.03, hw + 0.05, 0.03, 0.045); boxAt('c|#3f4346', mid, out + 0.07, y0 - th - 0.012, hw + 0.04, 0.012, 0.03);         // the gutter (and the dark of its hollow)
            { const t = mid + (kp & 8 ? 1 : -1) * (hw - 0.12); boxAt('c|#6b6f72', t, out - 0.07, (base + 0.4 + y0 - th) / 2, 0.022, (y0 - th - base - 0.4) / 2, 0.022); boxAt('c|#6b6f72', t, out, y0 - th - 0.09, 0.022, 0.022, 0.08); } }
          else { const al = 'c|#c9cdce', dk = 'c|#8d9296';
            boxAt(al, mid, out / 2 + 0.02, y0, hw, 0.022, out / 2); boxAt(al, mid, out + 0.012, y0 + 0.03, hw + 0.008, 0.05, 0.012); for (const sgn of [-1, 1]) boxAt(al, mid + sgn * hw, out / 2 + 0.02, y0 + 0.02, 0.01, 0.04, out / 2);   // the tray and its lips
            boxAt(dk, mid, 0.03, y0 + 0.01, hw + 0.01, 0.05, 0.025); boxAt('c|#fff4d6', mid, out * 0.55, y0 - 0.026, 0.06, 0.004, 0.06);                                         // the rail on the wall; a downlight
            for (const sgn of [-1, 1]) { const t = mid + sgn * (hw - 0.08), a = P(t, 0.03, Math.min(y0 + 0.55, base + g + 0.5)), bq = P(t, out - 0.08, y0 + 0.03), r2 = 0.008; batch.quad(dk, [a[0], a[1] + r2, a[2]], [bq[0], bq[1] + r2, bq[2]], [bq[0], bq[1] - r2, bq[2]], [a[0], a[1] - r2, a[2]]);
              batch.quad(dk, [bq[0], bq[1] + r2, bq[2]], [a[0], a[1] + r2, a[2]], [a[0], a[1] - r2, a[2]], [bq[0], bq[1] - r2, bq[2]]); boxAt(dk, t, 0.03, Math.min(y0 + 0.55, base + g + 0.5), 0.02, 0.03, 0.02); boxAt(dk, t, out - 0.08, y0 + 0.03, 0.015, 0.015, 0.015); } }   // the two rods
          { const tile = ['#b9b5aa', '#a39a8c', '#8f8a80', '#c2b8a6'][(kp >>> 4) % 4], d = 0.7;
            boxAt(`c|${tile}`, mid, d, base + 0.06, hw, 0.07, d); boxAt(`c|${shade(tile, -0.12)}`, mid, d * 2 + 0.16, base + 0.025, hw - 0.06, 0.035, 0.17); boxAt(`c|${shade(tile, 0.12)}`, mid, d * 2 + 0.012, base + 0.118, hw + 0.01, 0.014, 0.022);   // the step, the lower tread, the nosing
            for (let k = 1, n = Math.round(hw * 2 / 0.3); k < n; k++) boxAt(`c|${shade(tile, -0.25)}`, mid - hw + hw * 2 * k / n, d, base + 0.131, 0.004, 0.001, d); for (let k = 1; k < 5; k++) boxAt(`c|${shade(tile, -0.25)}`, mid, d * 2 * k / 5, base + 0.131, hw, 0.001, 0.004);   // the joints of the tiles
            const q = P(mid, d, 0); pad(q[0], q[2], e.dx, e.dz, hw, d + 0.2); }
        } else { const p = P(e.len / 2, 0.3, base + g * DOOR_CANOPY[facade]); fine.box(`c|${shade(wall, -0.28)}`, p[0], p[1], p[2], e.dx, e.dz, doorW * 0.45, 0.045, 0.3, { bottom: true }); }
      }
      if (H < 14 && e.len > 3 && random() < 0.7) {                                                                                             // downpipe: clipped to the wall every metre or so, with a shoe at the foot that kicks the water away
        const p = P(0.14, 0.07, 0), pc = ['#8f9496', '#e9e6dc', '#6b5a4a', '#3a3d40'][(b.seed >>> 11) % 4], gq = surface.heightAt(p[0], p[2]);
        { const q = P(0.14, 0.2, 0); claim(q[0], q[2], 0.22, true); }                                                                  // nothing is parked on the downpipe's foot
        fine.prism(`c|${pc}`, p[0], Math.min(base, gq) + 0.12, top - 0.1, p[2], 0.04, 8);
        for (let y = base + 0.5; y < top - 0.3; y += 1.15) boxAt(`c|${shade(pc, -0.25)}`, 0.14, 0.04, y, 0.052, 0.014, 0.045);
        boxAt(`c|${pc}`, 0.14, 0.13, Math.min(base, gq) + 0.09, 0.04, 0.04, 0.1); boxAt(`c|${shade(pc, -0.2)}`, 0.14, 0.07, top - 0.13, 0.06, 0.05, 0.07);
      }
      if ((facade === 'house' || facade === 'apartment' || facade === 'shop') && e.len > 4 && random() < 0.55) {                                  // outdoor unit
        let tu = e.len - 0.7; for (const cand of [e.len - 0.7, 0.75, e.len - 1.7, 1.7]) { const q = P(cand, 0.24, 0); if (cand > 0.6 && cand < e.len - 0.6 && !claimed(q[0], q[2], 0.45)) { tu = cand; break; } tu = null; }
        const p = tu == null ? null : P(tu, 0.24, 0), gy3 = p ? surface.heightAt(p[0], p[2]) : 0;
        if (p && surface.classAt(p[0], p[2]) !== C.BUILDING) {
          claim(p[0], p[2], 0.45, true);
          // An air-conditioner's outdoor unit as it really sits by a wall: on two plastic blocks, its round fan behind a grille, fins down one side,
          // and the pipes in their white cover running up the wall to the room it serves, with the drain hose hanging beside them.
          const U = (keyName, t, out, y, hx, hy, hz, along = true) => { const q = P(tu + t, out, 0); fine.box(keyName, q[0], gy3 + y, q[2], along ? e.dx : e.nx, along ? e.dz : e.nz, hx, hy, hz, { bottom: true }); return q; };
          if(detail){
            acUnit(p[0],gy3,p[2],e.nx,e.nz,{W:.82,Hh:.55,D:.30});
          }else{
          for (const t of [-0.26, 0.26]) U('c|#4a4d50', t, 0.24, 0.045, 0.05, 0.045, 0.17);
          U('c|#e3e5e2', 0, 0.24, 0.37, 0.4, 0.28, 0.15); U('c|#cfd2cf', 0, 0.24, 0.66, 0.41, 0.012, 0.16);
          { const q = P(tu - 0.08, 0.396, 0); const c = [q[0], gy3 + 0.37, q[2]];
            fine.box('c|#1b1d20', c[0], c[1], c[2], e.dx, e.dz, 0.215, 0.215, 0.004); for (let k = -3; k <= 3; k++) { fine.box('c|#aeb2b3', c[0], c[1] + k * 0.06, c[2] + 0, e.dx, e.dz, 0.21, 0.004, 0.008); fine.box('c|#aeb2b3', c[0] + e.dx * k * 0.06, c[1], c[2] + e.dz * k * 0.06, e.dx, e.dz, 0.004, 0.21, 0.008); }
            fine.box('c|#8d9294', c[0], c[1], c[2], e.dx, e.dz, 0.04, 0.04, 0.012); }
          for (let k = 0; k < 7; k++) U('c|#b9bdbf', 0.3, 0.392, 0.16 + k * 0.065, 0.07, 0.006, 0.004);                                          // fins
          }
          U('c|#f1f0ea', 0.33, 0.04, (Math.min(2.6, H * 0.6)) / 2 + 0.3, 0.035, Math.min(2.6, H * 0.6) / 2, 0.03); U('c|#f1f0ea', 0.33, 0.14, 0.34, 0.035, 0.03, 0.12, true);   // pipe cover up the wall, and its elbow
          U('c|#c9c5b8', 0.42, 0.05, 0.5, 0.008, 0.45, 0.008);                                                                                 // drain hose
          surface.solids.as('outdoor_unit').segment(p[0] - e.dx * 0.3, p[2] - e.dz * 0.3, p[0] + e.dx * 0.3, p[2] + e.dz * 0.3, 0.2, 0.7);
        }
      }
      if ((b.tags?.includes('shop') || kind === 'shop') && clear && random() < preset.props.vending.perShop && e.len > 4 && !(e.open && !e.open.glazed)) {
        // The machine and the bin beside it both need free ground to stand on: try both ends of the wall and take the first place that is clear
        const r0 = e.len * (0.15 + random() * 0.1), variant = Math.floor(random() * 3), sx = Math.sign(e.nz * e.dx - e.nx * e.dz) || 1, D = [-0.5, 0, 0.5, 1.0].map(d => d * sx);
        for (const t of [r0, e.len - r0, 0.7, e.len - 0.7]) {
          if (t < 0.6 || t > e.len - 0.6) continue;
          const p = P(t, 0.42, 0), at = d => [p[0] + e.dx * d, p[2] + e.dz * d];
          if (!D.every(d => { const q = at(d); return standable(q[0], q[1]) && standable(q[0] + e.nx * 0.3, q[1] + e.nz * 0.3) && !onPad(q[0], q[1], 0.15) && !claimed(q[0], q[1], 0.25); })) continue;
          for (const d of D) { const q = at(d); claim(q[0], q[1], 0.25, true); }
          vending.push({ x: p[0], y: surface.heightAt(p[0], p[2]), z: p[2], rot: Math.atan2(e.nx, e.nz), variant }); break;
        }
      }
      if (spec.planters && clear && random() < spec.planters) {
        for (let k = 0, count = 1 + Math.floor(random() * 3); k < count; k++) { const r0 = random(); for (let tries = 0; tries < 8; tries++) { const p = P(0.4 + ((r0 + tries * 0.13) % 1) * (e.len - 0.8), 0.32, 0); if (standable(p[0], p[2], true) && [[e.nx, e.nz], [e.dx, e.dz], [-e.dx, -e.dz]].every(([i, j]) => standable(p[0] + i * 0.25, p[2] + j * 0.25, true)) && !onPad(p[0], p[2], 0.3) && claim(p[0], p[2], 0.44)) { planters.push([p[0], p[2]]); break; } } }
      }
      if (spec.bikes && clear && e.len > 3 && random() < spec.bikes) {
        const r0 = random(), lean = random() < 0.5, a = Math.atan2(e.dx, e.dz) + (lean ? 0.35 : Math.PI - 0.35), along = [-0.85, -0.42, 0, 0.42, 0.85];
        for (let tries = 0; tries < 8; tries++) {
          const p = P(0.6 + ((r0 + tries * 0.13) % 1) * (e.len - 1.2), 0.5, 0), at = d => [p[0] + Math.sin(a) * d, p[2] + Math.cos(a) * d];
          if (along.some(d => { const q = at(d); return !standable(q[0], q[1]) || onPad(q[0], q[1], 0.2) || claimed(q[0], q[1], 0.25); })) continue;
          for (const d of along) { const q = at(d); claim(q[0], q[1], 0.25, true); } bikes.push([p[0], p[2], a]); break;
        }
      }
      if (spec.lantern && clear && e.len > 2.4 && random() < spec.lantern) {                                  // paper lantern
        const t = Math.max(0.35, (e.len - Math.min(bay, e.len)) / 2 - 0.25), color = pick(spec.lanternColors || ['#c8402d', '#efe6cf'], random);
        const p = P(t, 0.3, base + g - 0.85);
        fine.prism(`c|${color}`, p[0], p[1], p[1] + 0.5, p[2], 0.17, 8, 0.17);
        fine.prism('c|#2b2b2b', p[0], p[1] + 0.5, p[1] + 0.56, p[2], 0.1, 8, 0.1); fine.prism('c|#2b2b2b', p[0], p[1] - 0.06, p[1], p[2], 0.1, 8, 0.1);
        fine.box('c|#3a3a3a', p[0] - e.nx * 0.15, p[1] + 0.62, p[2] - e.nz * 0.15, e.nx, e.nz, 0.2, 0.02, 0.02);
      }
      }
      if (spec.torii && localJapanese && !surface.landmarkWalk?.(mx,mz) && !mappedGates.some(g=>Math.hypot(g.x-mx,g.z-mz)<60) &&
          !torii.some(g=>Math.hypot(g.x-mx,g.z-mz)<36)) {
        // The gate stands on the shrine's own ground in front of the hall, never out in the road: as far forward as the plot allows, both posts on open ground.
        const free = (t, out) => { const q = P(t, out, 0), c = surface.classAt(q[0], q[2]); return !surface.landmarkWalk?.(q[0],q[2]) && c !== C.BUILDING && c !== C.WATER && !(c >= C.ALLEY && c <= C.ARTERIAL) && c !== C.SIDEWALK && !surface.railAt(q[0], q[2]); };
        // (only where there is room to spare on both sides: a looser fit put the gate hard against the house next door, which is worse than no gate)
        let placed = false; for (const span of [[-3.6, -2.7, -1.9, 0, 1.9, 2.7, 3.6]]) for (let out = 10; out >= 2.5 && !placed; out -= 0.5) if (span.every(dt => free(e.len / 2 + dt, out) && free(e.len / 2 + dt, out + 0.9) && free(e.len / 2 + dt, out - 0.9) ) && [-2.4, 0, 2.4].every(dt => free(e.len / 2 + dt, out + 1.8) && free(e.len / 2 + dt, out + 2.8)))   /* (open ground for nearly three metres beyond the gate too, so it never stands against the house opposite, and a clear way from it to the hall) */   /* the lintel reaches 2.9 m to each side, and a neighbour's eaves stand out past its wall: the gate keeps clear of both */ { const p = P(e.len / 2, out, 0); placed = true; torii.push({ x: p[0], y: surface.heightAt(p[0], p[2]), z: p[2], rot: Math.atan2(e.dx, e.dz) + Math.PI / 2 }); break; }
      }
    }
    // --- The sides and back of a shop or an office block ---
    // Only the front had anything on it; seen across an empty lot, the rest of the building was a bare box with windows. On every other wall
    // that faces open ground: a back door with a step and a lamp over it, outdoor units in a row with their pipes run up the wall in a duct, a
    // kitchen exhaust duct to above the roof, a gas meter and its pipe, a downpipe, stacked crates and a bin, and a low concrete apron along the foot.
    if (outerEdges && (facade === 'shop' || facade === 'office') && !style.hide) outerEdges.forEach((e, ei) => {
      if (e === front || e.len < 4.5) return;
      const open = [0.25, 0.5, 0.75].every(f => { const x = e.a[0] + e.dx * e.len * f + e.nx * 1.3, z = e.a[1] + e.dz * e.len * f + e.nz * 1.3; return standable(x, z, true) && surface.classAt(x, z) < C.SIDEWALK; });
      if (!open) return;
      let sd = (b.seed ^ (ei * 2654435761)) >>> 0; const rnd = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
      const P = (t, out, y) => [e.a[0] + e.dx * t + e.nx * out, y, e.a[1] + e.dz * t + e.nz * out];
      const gAt = t => { const q = P(t, 0.3, 0); return surface.heightAt(q[0], q[2]); };
      const B = (keyName, t, out, y, hx, hy, hz) => { const q = P(t, out, 0); fine.box(keyName, q[0], gAt(t) + y, q[2], e.dx, e.dz, hx, hy, hz, { bottom: true }); return q; };
      const free = (t, r) => { const q = P(t, 0.35, 0); return t > r + 0.2 && t < e.len - r - 0.2 && standable(q[0], q[2], true) && !claimed(q[0], q[2], r); };
      const take = (t, r) => { const q = P(t, 0.35, 0); claim(q[0], q[2], r, true); };
      const metal = 'c|#b9bdbe', dark = 'c|#3a3d40', cream = 'c|#e4e0d4';
      // the apron
      for (let t = 0; t < e.len - 0.01; t += 2) { const t1 = Math.min(e.len, t + 2), a = P(t, 0, 0), c = P(t1, 0, 0), a2 = P(t, 0.75, 0), c2 = P(t1, 0.75, 0);
        batch.quad('c|#b3b0a7', [a[0], gAt(t) + 0.05, a[2]], [c[0], gAt(t1) + 0.05, c[2]], [c2[0], surface.heightAt(c2[0], c2[2]) + 0.045, c2[2]], [a2[0], surface.heightAt(a2[0], a2[2]) + 0.045, a2[2]]); }
      // the back door: a steel door in a frame, a step, a lamp and a little canopy
      const guess = e.len * (0.22 + rnd() * 0.2);
      const td=e.serviceDoor?.t??guess;
      // A steel doorway already chosen when subdividing the facade takes
      // precedence over a second, independent guess for this same wall.
      const existing=e.serviceDoor, hasDoor=!!existing||free(td,.6);
      if(hasDoor)take(td,existing?existing.half+.52:.6);
      if(existing){
        const q=P(td,.8,0);
        (scene.simEntrances ||= []).push({building:index,x:q[0],z:q[2],facing:[e.nx,e.nz],main:false,width:existing.half*2});
      }else if(hasDoor){ { const q = P(td, 0.8, 0); (scene.simEntrances ||= []).push({ building: index, x: q[0], z: q[2], facing: [e.nx, e.nz], main: false, width: 0.86 }); }
        // B uses centre heights; keep the bottom of the leaf on the step.
        B(dark,td,.043,1.065,.455,1.01,.043);
        B('c|#777f81',td,.095,1.065,.414,.973,.022);
        B(metal,td,.124,1.545,.17,.255,.012);
        B('c|#394850',td,.139,1.545,.148,.231,.005);
        B(metal,td+.285,.134,1.05,.04,.094,.02);
        B(metal,td+.23,.167,1.05,.08,.016,.018);
        for(const h of [.31,.36,.41,.46])B(dark,td,.123,h,.244,.011,.01);
        B(metal,td-.192,.124,1.96,.128,.036,.034);
        B('c|#a9a69c', td, 0.38, 0, 0.6, 0.06, 0.38); B(`c|${shade(wall, -0.3)}`, td, 0.3, 2.25, 0.6, 0.03, 0.3); B(cream, td, 0.12, 2.38, 0.09, 0.05, 0.07);
        const q = P(td, 0.38, 0); pad(q[0], q[2], e.dx, e.dz, 0.6, 0.38); }
      // outdoor units, two to four side by side on a steel rack, pipes gathered into a cover that runs up the wall
      { const n = 2 + Math.floor(rnd() * 3), t0 = e.len * (0.55 + rnd() * 0.15); let done = 0;
        for (let k = 0; k < n; k++) { const t = t0 + k * 0.95; if (!free(t, 0.42)) break; take(t, 0.42); done++;
          if(detail){
            const a=P(t,.3,0);
            acUnit(a[0],gAt(t),a[2],e.nx,e.nz,{W:.8,Hh:.6,D:.32});
            // Drain line, protective duct and retaining clips on the service side.
            B(metal,t+.399,.18,.14,.016,.223,.017);
            B(cream,t+.399,.103,.55,.018,.022,.09);
            B(dark,t+.399,.18,.35,.02,.012,.023);
          }else{
            B(dark, t, 0.3, 0, 0.4, 0.04, 0.18); B(cream, t, 0.3, 0.08, 0.4, 0.3, 0.16); B('c|#2a2d30', t - 0.08, 0.465, 0.16, 0.22, 0.22, 0.004); B('c|#8f9698', t - 0.08, 0.47, 0.365, 0.2, 0.012, 0.004); B('c|#8f9698', t - 0.08, 0.47, 0.25, 0.012, 0.2, 0.004); B('c|#cfcabb', t + 0.3, 0.3, 0.1, 0.05, 0.26, 0.15);
          }
          const q = P(t, 0.3, 0); surface.solids.as('outdoor_unit').segment(q[0] - e.dx * 0.35, q[2] - e.dz * 0.35, q[0] + e.dx * 0.35, q[2] + e.dz * 0.35, 0.2, 0.7); }
        if (done) { const t = t0 - 0.55; B(cream, t, 0.05, 0.3, 0.045, Math.min(H, 9) / 2 - 0.3, 0.04); B(cream, t + (done * 0.95) / 2, 0.05, 0.62, (done * 0.95) / 2, 0.04, 0.035); } }
      // the kitchen exhaust (a shop that cooks has one): a square stainless duct from above the door height to over the parapet, with a cowl
      if (facade === 'shop' && rnd() < 0.6) { const t = e.len * (0.08 + rnd() * 0.08); if (free(t, 0.3)) { const top = H + 0.9;
          B(metal, t, 0.2, 2.3, 0.17, (top - 2.3) / 2, 0.17); B('c|#9da2a3', t, 0.2, top, 0.24, 0.1, 0.24); B(metal, t, 0.1, 2.5, 0.19, 0.19, 0.1);
          for (let y = 3.4; y < top - 0.4; y += 1.5) B('c|#8a9092', t, 0.2, y, 0.185, 0.02, 0.185); } }
      // --- the big things, which are what stop it reading as a box from across a lot ---
      const Y = (keyName, t, out, y, hx, hy, hz) => { const q = P(t, out, 0); fine.box(keyName, q[0], base + y, q[2], e.dx, e.dz, hx, hy, hz, { bottom: true }); return q; };   // (heights from the building's floor, not the ground outside)
      const steel = 'c|#6d7477', fh = levels > 1 ? (H - g) / (levels - 1) : H;
      // a lean-to over the back door of a small shop: a tin roof on two posts, sloping away from the wall
      if (hasDoor && facade === 'shop' && H < 10 && td > 1.6 && td < e.len - 1.6) { const hw = 1.5, dep = 1.35, y1 = 2.55, y0 = 2.2, tin = `c|${['#7f8f9a', '#8a8f86', '#9a6f5f', '#6f7f74'][b.seed % 4]}`;
        const a1 = P(td - hw, 0.02, base + y1), b1 = P(td + hw, 0.02, base + y1), b0 = P(td + hw, dep, base + y0), a0 = P(td - hw, dep, base + y0);
        batch.quad(tin, a1, b1, b0, a0); for (let r = -hw; r <= hw + 0.01; r += 0.25) { const q1 = P(td + r, 0.02, base + y1 + 0.012), q0 = P(td + r, dep, base + y0 + 0.012); fine.box('c|#5d6a73', (q1[0] + q0[0]) / 2, (q1[1] + q0[1]) / 2, (q1[2] + q0[2]) / 2, e.nx, e.nz, dep / 2, 0.012, 0.012); }
        Y(steel, td, dep, y0 - 0.06, hw, 0.03, 0.03);
        for (const sg of [-1, 1]) { const q = Y(steel, td + sg * (hw - 0.06), dep - 0.06, 0, 0.03, (y0 - 0.06) / 2, 0.03); surface.solids.as('post').circle(q[0], q[2], 0.06); } }
      // upstairs, where the family lives: a balcony with a panelled front, a pole and the washing on it
      if (facade === 'shop' && levels >= 2) { const tb = e.len * (0.62 + rnd() * 0.1), hw = Math.min(1.7, e.len * 0.22), dep = 0.95, y = g - 0.05;
        if (tb - hw > 0.4 && tb + hw < e.len - 0.4) { Y('c|#bdb9ae', tb, dep / 2, y, hw, 0.05, dep / 2); Y('c|#d9d5ca', tb, dep - 0.03, y + 0.1, hw, 0.5, 0.025);
          for (const sg of [-1, 1]) { Y('c|#d9d5ca', tb + sg * (hw - 0.025), dep / 2, y + 0.1, 0.025, 0.5, dep / 2); Y(steel, tb + sg * (hw - 0.12), dep - 0.25, y + 0.1, 0.015, 0.95, 0.015); }
          Y('c|#aeb4b6', tb, dep - 0.03, y + 1.1, hw + 0.02, 0.022, 0.03); Y('c|#c9cdce', tb, dep - 0.25, y + 1.95, hw - 0.05, 0.012, 0.012);
          for (let k = 1, n = Math.round(hw * 2 / 0.6); k < n; k++) Y('c|#b9b5aa', tb - hw + hw * 2 * k / n, dep - 0.003, y + 0.1, 0.004, 0.48, 0.002);                                    // the joints of the panels
          rnd(); if ((b.seed >>> 5) % 4) hangWashing(Y, tb - hw + 0.2, tb + hw - 0.2, dep - 0.25, y + 1.95, b.seed >>> 4); } }
      // a steel fire stair up the back of a building of three storeys or more: landings at each floor, flights between, posts and rails
      if (levels >= 3 && e.len >= 7 && !b._stair && rnd() < 0.8) { const ts = e.len * (0.3 + rnd() * 0.25), run = 2.6, dep = 1.05, o0 = 0.08; b._stair = true;
        const foot = P(ts, o0 + dep / 2, 0); if (standable(foot[0], foot[2], true)) {
          for (let k = 1; k < levels; k++) { const y = g + (k - 1) * fh, dir = k % 2 ? 1 : -1, tl = ts + dir * (run / 2 + 0.45);
            Y(steel, tl, o0 + dep / 2, y - 0.04, 0.5, 0.02, dep / 2); Y('c|#3d4245', tl, o0 + 0.02, y, 0.36, 1.0, 0.02);                           // landing, and the door on to it
            Y(steel, tl, o0 + dep - 0.02, y + 1.0, 0.5, 0.015, 0.015); Y(steel, tl, o0 + dep - 0.02, y + 0.5, 0.5, 0.01, 0.01); Y(steel, tl + dir * 0.48, o0 + dep / 2, y + 1.0, 0.015, 0.015, dep / 2);
            const yb = k === 1 ? 0 : g + (k - 2) * fh, A = (t, out, yy) => P(t, o0 + out, base + yy), t1 = ts + dir * run / 2, t0 = ts - dir * run / 2;   // the flight below it
            batch.quad(steel, A(t1, 0.05, y - 0.04), A(t1, dep - 0.05, y - 0.04), A(t0, dep - 0.05, yb), A(t0, 0.05, yb));
            for (const out of [0.03, dep - 0.03]) { const lift2 = (p3, dy) => [p3[0], p3[1] + dy, p3[2]], q1 = A(t1, out, y - 0.04), q0 = A(t0, out, yb), strip = (k2, h0, h1) => batch.quad(k2, lift2(q0, h1), lift2(q1, h1), lift2(q1, h0), lift2(q0, h0));   // (the rails were stepped blocks: a string under the treads, a handrail and a mid rail that slope with the flight, a baluster at every other tread)
              strip('c|#4b5053', -0.2, 0.03); if (out > 0.5 || k > 1) { strip(steel, 0.93, 0.97); strip(steel, 0.48, 0.5); for (let i2 = 0; i2 <= 8; i2 += 2) { const f = i2 / 8; fine.box(steel, q0[0] + (q1[0] - q0[0]) * f, q0[1] + (q1[1] - q0[1]) * f + 0.48, q0[2] + (q1[2] - q0[2]) * f, e.dx, e.dz, 0.012, 0.48, 0.012); } } }
            for (let i2 = 1; i2 < 9; i2++) { const f = i2 / 9, q = A(t0 + (t1 - t0) * f, dep / 2, yb + (y - 0.04 - yb) * f); fine.box('c|#565c5f', q[0], q[1] + 0.005, q[2], e.dx, e.dz, 0.13, 0.012, dep / 2 - 0.06); } }
          for (const tt of [ts - run / 2 - 0.9, ts - run / 2, ts + run / 2, ts + run / 2 + 0.9]) { const q = Y(steel, tt, o0 + dep, 0, 0.035, (g + (levels - 2) * fh + 1.0) / 2, 0.035); surface.solids.as('post').circle(q[0], q[2], 0.07); }
          surface.solids.as('stair').segment(foot[0] - e.dx * (run / 2 + 0.9), foot[2] - e.dz * (run / 2 + 0.9), foot[0] + e.dx * (run / 2 + 0.9), foot[2] + e.dz * (run / 2 + 0.9), dep / 2, 2.2);
          for (let t = ts - run / 2 - 1; t <= ts + run / 2 + 1; t += 0.8) take(t, 0.6); } }
      // a painted board high on the wall: what the shop is, for those coming from this side
      if ((japanese || style.sign || mappedName) && H > 6.5 && e.len >= 6 && rnd() < 0.55) { const randomWord = word(pick(signs.texts, rnd)), text = style.sign || mappedName || tradeWord || randomWord, [bg, fg] = pick(signs.colors, rnd), tw = e.len * (rnd() < 0.5 ? 0.24 : 0.76), hw = Math.min(1.5, e.len * 0.18), q = P(tw, 0.05, base + Math.min(H - 1.2, g + fh * 0.55));
        signPanel(batch, `s|${text}|${bg}|${fg}|h|${tradeFace}`, q[0], q[1], q[2], e.nz, -e.nx, hw, 0.55, 0.03); fine.box('c|#2f3336', q[0] - e.nx * 0.012, q[1], q[2] - e.nz * 0.012, e.dx, e.dz, hw + 0.05, 0.6, 0.025); }
      // gas meter and pipe; downpipe; crates and a bin
      { const t = e.len * (0.44 + rnd() * 0.06); if (free(t, 0.25)) { take(t, 0.25); B('c|#b8b29c', t, 0.1, 0.55, 0.11, 0.13, 0.07); B('c|#d9c24a', t - 0.07, 0.07, 0.05, 0.014, 0.25, 0.014); B('c|#d9c24a', t + 0.07, 0.07, 0.8, 0.014, 0.5, 0.014); } }
      if (H < 16) { const t = e.len - 0.22; B('c|#8a8f8f', t, 0.06, 0.1, 0.035, (H - 0.2) / 2, 0.035); for (let y = 1; y < H - 0.5; y += 1.4) B(dark, t, 0.06, y, 0.05, 0.015, 0.045); }
      { const t = e.len * (0.8 + rnd() * 0.1), cols = ['#d9b93a', '#3f6fb0', '#c9482f', '#d9b93a']; if (free(t, 0.5)) { take(t, 0.5); const n = 2 + Math.floor(rnd() * 3);
          for (let k = 0; k < n; k++) B(`c|${cols[(k + ei) % 4]}`, t - 0.2, 0.28, 0.02 + k * 0.31, 0.23, 0.15, 0.17);
          if (rnd() < 0.7) { B('c|#5f8fb8', t + 0.42, 0.3, 0, 0.19, 0.4, 0.19); B('c|#4a769c', t + 0.42, 0.3, 0.8, 0.2, 0.025, 0.2); }
          const q = P(t, 0.3, 0); surface.solids.as('other').segment(q[0] - e.dx * 0.4, q[2] - e.dz * 0.4, q[0] + e.dx * 0.6, q[2] + e.dz * 0.6, 0.25, 0.9); } }
    });
  });

  if(detail){
    planApproaches(scene,surface,lots);
    stats.deliveries=dressApproaches(scene,surface,lots,fine,claimed,onPad,claim);
  }
  const group = new THREE.Group(); group.name = 'Buildings';
  if(detail) {
    group.userData.architecturalDetail=stats;
    const parts=detail.meshes();
    if(parts.length)group.add(...parts);
  }
  const glazing = detail ? { meshes:[], uniforms:{
    uSurvey:{value:null},uSurveyWeight:{value:0},uSurveyInfo:{value:new THREE.Vector3()},
    uStreet:{value:null}, uStreetProject:{value:new THREE.Matrix4()},
    uStreetBounds:{value:new THREE.Vector4()},uStreetPlane:{value:new THREE.Vector4()}, uStreetOn:{value:0}
  }} : null;
  stats.interiorFloors=floors.count;
  const wallMaterial=materialFactory(!!preset.mood?.night,shopDusk);
  const walls = mergeFacades(batch.meshes(key=>key.startsWith('shopFloor|') ? floors.material(Number(key.split('|')[1])) : wallMaterial(key)));
  if (walls.length) group.add(...(detail ? batchSigns(walls).flatMap(cityBlocks) : walls));
  { const atlas = windowAtlasTexture(), room = name => { const m = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); m.name = name; return addRoomDepth(m, { depth: name === 'Shop rooms' ? 4.2 : 2.8, shop: name === 'Shop rooms', reveals:!!detail }); };
    // The pane: glass seen from the street is mostly a pale reflection of the sky across its upper part, fading down to clear, with a faint streak of light.
    // (A true mirror of the surroundings turned the lower half of every window a deep blue, because below the horizon there is nothing to mirror.)
    const sheen = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, 'rgba(176,200,222,0.66)'); g.addColorStop(0.28, 'rgba(96,118,140,0.5)'); g.addColorStop(0.6, 'rgba(38,48,58,0.46)'); g.addColorStop(1, 'rgba(22,28,34,0.52)');   // (by day a window is dark: the room behind is far dimmer than the street, and only the top of the glass carries the sky)
      if(detail){x.globalAlpha=.32;x.fillStyle=g;x.fillRect(0,0,64,256);x.globalAlpha=1;}
      const d = x.createLinearGradient(0, 40, 64, 150); d.addColorStop(0.35, 'rgba(255,255,255,0)'); d.addColorStop(0.5, 'rgba(255,255,255,0.16)'); d.addColorStop(0.62, 'rgba(255,255,255,0)'); x.fillStyle = d; x.fillRect(0, 0, 64, 256);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const glass = new THREE.MeshStandardMaterial({ map: sheen, roughness: 0.25, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }); glass.name = 'Window glass';
    const clear = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, 'rgba(190,210,228,0.42)'); g.addColorStop(0.22, 'rgba(150,170,188,0.16)'); g.addColorStop(0.6, 'rgba(120,135,150,0.07)'); g.addColorStop(1, 'rgba(90,100,112,0.12)'); x.fillStyle = g; x.fillRect(0, 0, 64, 256);
      const d = x.createLinearGradient(0, 30, 64, 170); d.addColorStop(0.3, 'rgba(255,255,255,0)'); d.addColorStop(0.47, 'rgba(255,255,255,0.2)'); d.addColorStop(0.55, 'rgba(255,255,255,0.05)'); d.addColorStop(0.62, 'rgba(255,255,255,0.14)'); d.addColorStop(0.7, 'rgba(255,255,255,0)'); x.fillStyle = d; x.fillRect(0, 0, 64, 256);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const glassClear = glass.clone(); glassClear.map = clear; glassClear.name = 'Window glass';
    if(detail) for(const pane of [glass,glassClear]){
      pane.customProgramCacheKey=()=> 'street-glazing-v5'+(pane===glassClear?'clear':'');
      pane.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,glazing.uniforms,{shopDusk});
        shader.fragmentShader='uniform float shopDusk; uniform sampler2D uStreet,uSurvey; uniform vec3 uSurveyInfo; uniform float uSurveyWeight; uniform mat4 uStreetProject; uniform vec4 uStreetPlane,uStreetBounds; uniform float uStreetOn;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
// Schlick reflection of a sky gradient. Use view direction so the highlight moves with the camera.
vec3 eyeDir=normalize(vViewPosition);
vec3 ray=inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
float incidence=clamp(abs(dot(normal,eyeDir)),0.,1.);
float grazing=pow(1.-incidence,5.);
${pane===glassClear?`
  vec2 uvBorder=min(vMapUv,1.-vMapUv);
  float border=1.-smoothstep(0.,.026,min(uvBorder.x,uvBorder.y));
  diffuseColor.a=diffuseColor.a*.52+.105*border;
  outgoingLight*=mix(vec3(1.),vec3(.41,.65,.61),border);
`:''}
float skyWeight=smoothstep(-.08,.4,ray.y);
float dayLight=clamp(length(reflectedLight.indirectDiffuse + reflectedLight.directDiffuse)*.26,0.,1.);
vec3 skyLight=mix(vec3(.055,.061,.066),vec3(.46,.56,.68),skyWeight)*dayLight;
// The outer gasket shades the room through the glass. Use pane UVs,
// independent of the atlas used to render the interior behind it.
vec2 gasket=min(vMapUv,1.-vMapUv);
float seal=(1.-smoothstep(.004,.047,min(gasket.x,gasket.y)))*(1.-smoothstep(18.,60.,length(vViewPosition)));
diffuseColor.a=mix(diffuseColor.a,.81,seal);
outgoingLight=mix(outgoingLight,vec3(.018,.024,.03)*dayLight,seal);
float reflected=.07+.7*grazing;
${paneLight}
if(uStreetOn>.5){
  vec3 site=cameraPosition-inverseTransformDirection(eyeDir,viewMatrix)*length(vViewPosition);
  float alignment=abs(dot(inverseTransformDirection(normal,viewMatrix),uStreetPlane.xyz));
  float offset=dot(vec4(site,1.),uStreetPlane);
  float weight=smoothstep(.97,.998,alignment)*(1.-smoothstep(.12,.87,abs(offset)));
  // Reproject onto the parallel, recessed door. Reuse the street pass,
  // approximating the opposite facade by a plane nine metres away.
  float shift=18.*offset/(9.+abs(dot(vec4(cameraPosition,1.),uStreetPlane)));
  vec4 proj=uStreetProject*vec4(site-uStreetPlane.xyz*shift,1.);
  vec2 st=proj.xy/max(.001,proj.w);
  weight*=smoothstep(.0,.04,min(min(st.x,st.y),min(1.-st.x,1.-st.y)));
  // Subtle variations in pane angle along a long storefront.
  vec2 planeUV=vec2(dot(site.xz,uStreetPlane.zx*vec2(1.,-1.)),site.y);
  vec2 bend=sin(planeUV*vec2(4.3,2.1)+planeUV.yx*.4)*.00083;
  vec2 inset=min(st-uStreetBounds.xy,uStreetBounds.zw-st);
  weight*=smoothstep(.001,.012,min(inset.x,inset.y))*step(.001,proj.w);
  vec3 street=texture2D(uStreet,clamp(st+bend,uStreetBounds.xy,uStreetBounds.zw)).rgb;
  skyLight=mix(skyLight,street*vec3(.89,.97,1.),weight);
  float angle=1.-incidence;
  reflected+=(.092+.32*angle*angle)*weight*(1.-grazing);
  diffuseColor.a*=1.-.65*weight*(1.-seal);
}
${pane===glassClear?`
  // Thin return at the edge of plate glass. Retain street reflections
  // at oblique angles, with clearer views into lit rooms head-on.
  float lip=smoothstep(.009,.019,min(gasket.x,gasket.y))*(1.-smoothstep(.019,.031,min(gasket.x,gasket.y)));
  float local=shopDusk*(1.-seal)*(1.-smoothstep(8.,28.,length(vViewPosition)));
  diffuseColor.a*=1.-.42*local*incidence;
  skyLight+=vec3(.16,.23,.21)*lip*(.25+.75*local);
  reflected+=local*(1.-reflected)*(.035+.14*lip)*(1.-incidence);
`:''}
float coverage=diffuseColor.a*(1.-reflected)+reflected;
outgoingLight=mix(outgoingLight,skyLight,reflected/coverage);
diffuseColor.a=coverage;
#include <opaque_fragment>`);
      };
    }
    let landmarkGlass=glass;
    if(preset.architecturalDetail)templeLight(group,surface.landmarkSites,preset.mood||{});
    if(surface.rotunda)weatherRotunda(group,surface.rotunda,!!preset.mood?.night);
    if(glazing&&surface.courtVista){
      weatherCourt(group,surface.courtVista,!!preset.mood?.night);
      const vista=glazing.vista=courtVista(surface.courtVista);
      landmarkGlass=glass.clone();landmarkGlass.onBeforeCompile=glass.onBeforeCompile;
      landmarkGlass.customProgramCacheKey=glass.customProgramCacheKey;
      vista.pane(landmarkGlass);
      const door=group.getObjectByName('cg|#86a39e');
      if(door)vista.pane(door.material,true);
    }
    const shopMat = room('Shop rooms'); shopMat.map = shopAtlasTexture();
    const units = [...shopRooms.meshes(shopMat, 'Shop rooms'), ...roomsDark.meshes(room('Window rooms'), 'Window rooms'), ...roomsLit.meshes(room('Window rooms lit'), 'Window rooms lit'), ...panes.meshes(glass, 'Window glass'), ...shopPanes.meshes(glassClear, 'Window glass'), ...lmDark.meshes(room('Window rooms'), 'Window rooms'), ...lmLit.meshes(room('Window rooms lit'), 'Window rooms lit'), ...lmPanes.meshes(landmarkGlass, 'Window glass')];
    for (const m of units) { if (m.name === 'Window glass') { glazing?.meshes.push(m); m.receiveShadow = false; m.renderOrder = 2; } group.add(m); } }
  if(furnishings){
    const stock=litFurnishings(furnishings,shopDusk);
    if(stock.length)group.add(...stock);
  }
  addProduce(fine,produce,group);
  const details = fine.meshes(); if (details.length) group.add(...details);   // small parts, hidden when far away                              // a block with no buildings adds nothing
  const freePlanters = planters.filter(([x, z]) => !onPad(x, z, 0.3));
  const freeBikes = bikes.filter(([x, z, a]) => ![-0.85, -0.42, 0, 0.42, 0.85].some(d => onPad(x + Math.sin(a) * d, z + Math.cos(a) * d, 0.2)));
  return { sillLights, shopDusk, group, glazing, vending, torii, planters: freePlanters, bikes: freeBikes, lots, pads, roofTowers };
}
