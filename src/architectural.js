// Extra surfaces use the existing material names and buffers, preserving GLB export,
// weather, night light lookup and the default scene/physics data.
import { Batch } from './mesh.js';
const profiles = {
  steel: ['lattice-tower','round-tower','suspension-bridge','sky-ring'],
  stone: ['stone-palace','castle-grounds','brick-station','ruin-dome'],
  timber: ['temple-hall','temple-gate','castle-keep','great-torii','torii-path','pagoda','tiered-pavilion'],
  panel: ['skyscraper','prism-tower','candle-tower']
};
export function finishOf(m) {
  if (m.visualDetail === false) return null;
  const name = m.visualDetail?.material;
  if (Object.hasOwn(profiles,name)) return name;
  return Object.keys(profiles).find(k=>profiles[k].includes(m.kind)) || null;
}
function finishMaterial(mat,profile) {
  if (!mat.isMeshStandardMaterial || mat.transparent || mat.map) return;
  const metal=profile==='steel', wood=profile==='timber';
  mat.roughness=metal ? .42 : wood ? .73 : profile === "panel" ? .48 : .84;
  mat.metalness=metal ? .23 : .015;
  mat.customProgramCacheKey=()=> 'architecture-'+profile;
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 surfaceP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsurfaceP=position;');
    s.fragmentShader=`varying vec3 surfaceP;
      float surfaceNoise(vec3 p){
        p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
      }
      float surfaceGrain(vec3 p){
        vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(mix(surfaceNoise(i),surfaceNoise(i+vec3(1,0,0)),f.x),
          mix(surfaceNoise(i+vec3(0,1,0)),surfaceNoise(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(surfaceNoise(i+vec3(0,0,1)),surfaceNoise(i+vec3(1,0,1)),f.x),
          mix(surfaceNoise(i+vec3(0,1,1)),surfaceNoise(i+vec3(1,1,1)),f.x),f.y),f.z);
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float footprint=max(length(dFdx(surfaceP)),length(dFdy(surfaceP)));
      float closeDetail=1.-smoothstep(.025,.18,footprint);
      float wear=surfaceGrain(surfaceP*vec3(1.7,.58,1.7))-.5;
      if(closeDetail>0.) wear+=closeDetail*(surfaceGrain(surfaceP*vec3(36.,${wood?'3.':'36.'},36.))-.5);
      diffuseColor.rgb*=1.+wear*${profile==='stone'?'.27':wood?'.21':'.108'};
    `).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+wear*.13,.12,1.);');
  };
}
export function architecturalBatches(factory, merge=meshes=>meshes) {
  const batches=new Map();
  const get=name=>{
    if(!batches.has(name)) { const b=new Batch(); b.architecturalDetail=true; batches.set(name,b); }
    return batches.get(name);
  };
  return { get, forLandmark(m){
    const name=finishOf(m);
    // A very detailed exterior has its own bounding sphere. Adjacent
    // buildings must not keep it visible or share its local weathering.
    const group=m.visualDetail?.separate&&m.id?name+'/'+m.id:name;
    return name ? {batch:get(group),detailed:true} : {};
  }, meshes(){
    const out=[];
    for (const [group,batch] of batches) {
      const [profile,landmark]=group.split('/');
      const meshes=merge(batch.meshes(factory()));
      for(const mesh of meshes) {
        finishMaterial(mesh.material,profile);
        mesh.userData.architecture=profile;
        if(landmark){
          mesh.userData.landmarkId=landmark;
          mesh.frustumCulled=true;
        }
        if(mesh.name.startsWith('cg|'))mesh.castShadow=false;
      }
      out.push(...meshes);
    }
    return out;
  }};
}

// Two-storey courtyard facade. The recessed entrance and balcony remain inside
// the original footprint, so they do not narrow the walkable street.
export function courtyard({e,depth,H,base,low,b,batch,fine,glaze,panes}) {
  const w=e.len, u=e.nz, v=-e.nx;
  const mx=(e.a[0]+e.b[0])/2, mz=(e.a[1]+e.b[1])/2;
  const P=(x,y,z)=>[mx+u*x+e.nx*z,base+y,mz+v*x+e.nz*z];
  function box(key,x,y,z,l,h,d,detail=false) {
    const p=P(x,y,z);
    (detail?fine:batch).box(key,...p,u,v,l/2,h/2,d/2,{bottom:true,uvScale:key.startsWith('litwood|')||key==='alcove'?null:2});
  }
  const white=['c|#dfdad0','c|#e8e3db','c|#b8afa2'][b.seed%3], dark='c|#29282a', led='nl|#ffd19d|1.65|#f3e7cd';
  const wood=['w|#9d6036','w|#815137','w|#a67146'][(b.seed>>>5)%3];
  const floor=H/2, recess=.92, h=floor-.3;
  box('cn|#a39e95',0,(.26+low-base)/2-.1,-depth/2,w,.46+base-low,depth);
  box(white,0,H/2,-(depth+recess)/2,w,H,depth-recess);
  for(const y of [floor-.09,H-.12]){
    box(white,0,y,-.38,w,.25,1.1);
    box(wood,0,y-.138,-.38,w-.02,.025,1.09);
    box(dark,0,y+.11,-.38,w+.06,.048,1.18);
  }
  box(b.roofSample ? `c|${b.roofSample}` : dark,0,H-.035,-depth/2,w+.08,.083,depth+.08);
  for(const sign of [-1,1])box(white,sign*(w/2-.1),H/2,-.46,.2,H,.92);
  // Cut a real opening through each front bay. Rear walls stay inside the footprint.
  function room(x,y,sill,width,height,upper) {
    const span=w/2, bottom=y+sill, top=bottom+height;
    const side=(span-width)/2;
    box(white,x,y+sill/2,-.46,span,sill,.92);
    box(white,x,(top+y+floor-.19)/2,-.46,span,y+floor-.19-top,.92);
    for(const k of [-1,1]) {
      box(white,x+k*(width+side)/2,bottom+height/2,-.46,side,height,.92);
      for(let j=0;j<(upper?6:10);j++){
        const fold=j%2;
        box(fold?'c|#bdb4a6':'c|#e0d6c5',x+k*(width/2-.05-j*.059),bottom+height/2,-.19-fold*.045,.064,height,.066,true);
      }
    }
    const mid=bottom+height/2;
    box('alcove',x,mid,-.898,width,height,.033);
    box(wood,x,bottom+.14,-.67,width-.1,.27,.41);
    const sx=x+width*.22;
    for(const off of [.31,.69,1.07])box(wood,sx,bottom+off,-.747,width*.32,.036,.24,true);
    for(let j=0;j<8;j++){
      const tall=.18+((b.seed+j*19)%11)*.012;
      box(['c|#714635','c|#b39a74','c|#384844'][j%3],sx-.32+.061*j,bottom+.33+tall/2,-.72,.054,tall,.16,true);
    }
    box(dark,x-width*.23,mid,-.845,.53,.74,.033,true);
    box('c|#d8c9ac',x-width*.23,mid,-.822,.46,.66,.023,true);
    const lamp=P(x,top-.55,-.46);
    batch.prism(dark,lamp[0],lamp[1],lamp[1]+.56,lamp[2],.009,6);
    batch.prism(led,lamp[0],lamp[1]-.16,lamp[1],lamp[2],.19,16,.052);
    const pane=(a,h)=>P(x+a,bottom+h,-.065);
    panes.quad(pane(-width/2,0),pane(width/2,0),pane(width/2,height),pane(-width/2,height),[0,0,1,1],[e.nx,0,e.nz]);
    for(let i=0;i<=3;i++)box(dark,x+width*(i/3-.5),mid,-.04,.047,height,.096,true);
    for(const yy of [top,bottom])box(dark,x,yy,-.013,width+.12,.072,.22);
    for(let j=1;j<6;j++){
      const sy=y+j*(floor-.2)/6;
      if(sy<bottom || sy>top)box('c|#9b9489',x,sy,.002,span,.009,.006,true);
      else for(const k of [-1,1])box('c|#9b9489',x+k*(side+width)/2,sy,.002,side,.009,.006,true);
    }
  }
  room(-w*.25,0,.49,w*.36,floor-.94,false);
  room(w*.25,floor,.75,w*.326,floor-1.36,true);
  box(white,0,floor/2,-.47,.34,floor-.2,.94);
  function window(x,y,z,width,height,count,dx=u,dz=v,nx=e.nx,nz=e.nz) {
    const q=P(x,y,z),at=(t,j,r)=>[q[0]+dx*t+nx*r,q[1]+j,q[2]+dz*t+nz*r];
    for(let i=0;i<count;i++){
      const l=width*(i/count-.5),r=l+width/count;
      glaze(at(l,0,0),at(r,0,0),at(r,height,0),at(l,height,0),[nx,0,nz],{seed:b.seed+i,sort:'home',share:68});
    }
    for(let i=0;i<=count;i++)fine.box(dark,...at(width*(i/count-.5),height/2,.053),dx,dz,.026,height/2,.047);
    for(const j of [0,height])fine.box(dark,...at(0,j,.051),dx,dz,width/2+.05,.036,.071,{bottom:true});
  }
  window(-w*.25,floor+.18,-.91,w*.39,h-.27,3);
  box(dark,w*.245,H-.54,.145,w*.36,.072,.35);
  const count=Math.floor((w*.5-.25)/.103);
  for(let j=0;j<count;j++){
    const full=j<count*.21;
    box(['c|#78452a','c|#764026','c|#925630'][j%3],-w/2+.22+j*.103,floor+(full?h/2:.565),-.075,.039,full?h:1.12,.085,true);
  }
  box(dark,-w*.25,floor+1.14,-.075,w*.48,.047,.13);
  box('litwood|wall|'+wood.slice(2),w*.25,floor/2,-.894,w*.49,h,.047);
  box(dark,w*.25,1.34,-.83,1.39,2.29,.1);
  box('litwood|door|'+wood.slice(2),w*.25,1.34,-.759,1.21,2.22,.06);
  for(let j=-5;j<=5;j++)box('c|#593a28',w*.25+j*.104,1.34,-.726,.006,2.2,.008,true);
  box(dark,w*.25+.48,1.39,-.67,.036,.78,.065,true);
  box(dark,w*.25+.94,1.9,-.834,.115,.465,.08);
  box(led,w*.25+.94,1.9,-.774,.072,.37,.07);
  for(const t of [.12,.38]){
    box(dark,w*t,floor-.233,-.51,.19,.028,.19,true);
    box(led,w*t,floor-.253,-.51,.136,.028,.136);
  }
  box('c|#67625d',w*.25+.48,1.39,-.624,.024,.74,.032,true);
  for(const y of [.195,.265])box('c|#847e73',w*.25,y,-.55,2.66,.013,.72,true);
  for(let j=0;j<3;j++){
    box('cn|#a39e95',w*.25,.035+j*.07,-.31-j*.12,2.61,.07,1.1-j*.24);
    box(dark,w*.25,.044+j*.07,.24-j*.24,2.61,.018,.013,true);
  }
  box('c|#393839',w*.25+.76,1.38,-.835,.14,.23,.08,true);
  box('c|#cfcbc3',w*.25+.76,1.41,-.787,.09,.08,.02,true);
  for(let i=0;i<4;i++)box(led,w*(i-1.5)/4,floor-.24,-.08,.12,.025,.12,true);
  for(const side of [-1,1]){
    for(let i=0;i<2;i++)window(w/2*side,1.09+i*floor,-depth/2,1.65,1.14,2,-e.nx*side,-e.nz*side,u*side,v*side);
    for(let i=0;i<2;i++)window(side*w*.24,.91+i*floor,-depth,2.19,1.33,2,-u,-v,-e.nx,-e.nz);
    box('c|#615950',side*(w/2-.11),H/2,.042,.071,H-.2,.08,true);
  }
  return P(w*.25,.03,.16);
}
