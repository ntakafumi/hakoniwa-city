import * as THREE from 'three';

// Locate the two actual triangles under a point on the square apron.
// Using raw DEM heights at every tree left detached crowns on ridges
// where the simplification had skipped the summit.
export function rimHeight(positions,ringDistances,perRing,half) {
  const bearing=new Float64Array(perRing);
  for(let i=0;i<perRing;i++)bearing[i]=Math.atan2(positions[3*i+2],positions[3*i]);
  function onFace(x,z,a,b,c){
    const ax=positions[a],az=positions[a+2],bx=positions[b]-ax,bz=positions[b+2]-az;
    const cx=positions[c]-ax,cz=positions[c+2]-az,det=bx*cz-bz*cx;
    if(Math.abs(det)<1e-6)return;
    const u=((x-ax)*cz-(z-az)*cx)/det,v=(bx*(z-az)-bz*(x-ax))/det;
    if(u<-.0001||v<-.0001||u+v>1.0001)return;
    return positions[a+1]*(1-u-v)+positions[b+1]*u+positions[c+1]*v;
  }
  return (x,z,original)=>{
    const d=Math.max(Math.abs(x),Math.abs(z))-half;
    if(d<0||d>ringDistances.at(-1))return original;
    let layer=0;
    while(ringDistances[layer+1]<d)layer++;
    const t=Math.atan2(z,x);
    let l=0,r=perRing;
    while(l<r){
      const mid=(l+r)>>1;
      if(bearing[mid]<=t)l=mid+1;else r=mid;
    }
    const a=3*(perRing*layer+(l+perRing-1)%perRing),b=3*(perRing*layer+l%perRing);
    const c=a+perRing*3,e=b+perRing*3;
    return onFace(x,z,a,b,c)??onFace(x,z,b,e,c)??original;
  };
}

function crownShape(level){
  const crown=new THREE.IcosahedronGeometry(1,level);
  const p=crown.attributes.position,n=crown.attributes.normal,colors=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const width=1-.13*y+.11*Math.sin(8*x+5*y+z*2)+.09*Math.sin(14*z+8*x);
    p.setXYZ(i,x*width,y*(.97+.08*Math.sin(x*5+z*2)),z*width);
    // Preserve the round silhouette in the light without a normal-map pass.
    n.setXYZ(i,x,y,z);
    const a=.71+.38*y+.09*Math.sin(13*z+7*x);
    colors.push(a*.98,a,a*.965);
  }
  crown.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  return crown;
}

// Nearby belts keep their original vertex density. The outside of the
// map is sectioned into sectors so both the mirror and the main camera
// can discard forests behind them without testing individual trees.
export function hillsideTrees(environment,trees,half,reach,haze,floor) {
  if(!trees.length)return;
  const shape=[],bins=new Map(),M=new THREE.Matrix4(),scale=new THREE.Vector3();
  const material=new THREE.MeshLambertMaterial({vertexColors:true,map:crownDetail(),alphaTest:.61});
  hillAir(material);
  const sectorCount=trees.length<200?1:trees.length<2800?6:12;
  for(let i=0;i<trees.length;i++){
    const p=trees[i],d=Math.max(Math.abs(p.x),Math.abs(p.z))-half;
    const level=d<100?1:0;
    const sector=(Math.floor((Math.atan2(p.z,p.x)/Math.PI*.5+.5)*sectorCount))%sectorCount;
    const key=level*sectorCount+sector;
    if(!bins.has(key))bins.set(key,[]);
    const y=floor(p.x,p.z,p.ground);
    bins.get(key).push({p,i,y,d});
  }
  const color=new THREE.Color();
  for(const [key,bin] of bins){
    const level=key>=sectorCount?1:0;
    const mesh=new THREE.InstancedMesh(shape[level]||=(crownShape(level)),material,bin.length);
    mesh.name='Park beyond';
    for(let j=0;j<bin.length;j++){
      const {p,i,y,d}=bin[j],sy=p.sy*(level?1:1.12),k=level?1:1.21;
      scale.set(p.sx*k,sy,p.sz*k);
      M.makeRotationY(i*4.121).scale(scale).setPosition(p.x,y+.48*sy,p.z);
      mesh.setMatrixAt(j,M);
      // The scene already applies atmospheric extinction. Avoid bleaching
      // the crowns a second time, particularly over a sunlit slope.
      const a=Math.min(1,Math.max(0,(d-70)/reach));
      mesh.setColorAt(j,color.set(p.color).multiplyScalar(1.13-.23*a).lerp(haze,.037*a*a));
    }
    mesh.computeBoundingSphere();
    environment.add(mesh);
  }
}

// One small repeating leaf cluster. Colour, occlusion and tiny gaps are
// independent of lighting. The mip chain keeps the silhouette stable
// while walking and when the reflection target is downscaled.
function crownDetail(){
  const n=256,data=new Uint8Array(n*n*4);
  let seed=67543;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const layers=[4,9,19,37,77,141].map(w=>({w,a:Float32Array.from({length:w*w},random)}));
  function bilinear(x,y,l){
    const {w,a}=layers[l];
    x=x*w/n;y=y*w/n;
    const i=Math.floor(x),j=Math.floor(y),r=j*w,s=(j+1)%w*w,h=(i+1)%w,u=x-i,v=y-j;
    return (a[r+i]*(1-u)+a[r+h]*u)*(1-v)+(a[s+i]*(1-u)+a[s+h]*u)*v;
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const a=bilinear(i,j,0)*.16+bilinear(i,j,1)*.22+bilinear(i,j,2)*.28+
      bilinear(i,j,3)*.22+bilinear(i,j,4)*.17+bilinear(i,j,5)*.09;
    const k=(j*n+i)*4,t=Math.min(255,Math.max(16,139+727*(a-.57)));
    data[k]=Math.round(t*.96);
    data[k+1]=Math.round(t);
    data[k+2]=Math.round(23+t*.84);
    data[k+3]=Math.min(255,Math.max(0,Math.round(230+780*(a-.57))));
  }
  const texture=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

// The tone mapper applies aerial perspective in a later pass as well.
// Keep the distant mountains visible behind the first belt of trees.
export function hillAir(material,ground=false){
  const factor=ground?'.52':'.75';
  material.onBeforeCompile=shader=>{
    const v=ground?'varying vec3 vHillside;\n':'';
    if(ground)shader.vertexShader=v+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vHillside=position;');
    shader.fragmentShader=v+shader.fragmentShader.replace('#include <fog_fragment>',[
      '#ifdef USE_FOG',
      'float hillDistance = vFogDepth * '+factor+';',
      ground?
        'float bank=smoothstep(250.,600.,vFogDepth)*smoothstep(15.,95.,vHillside.y);'+
        'vec2 p=vHillside.xz*.119+vec2(.23,.12)*vHillside.y;'+
        'float detail=.12*sin(p.x*.24+p.y)*cos(p.y*.73)+.09*cos(2.13*p.x+.97*p.y);'+
        'gl_FragColor.rgb*=mix(vec3(1.),vec3(.43,.63,.56)*(1.+detail),bank);':'',
      '#ifdef FOG_EXP2',
      'float hillFog = 1.-exp(-fogDensity*fogDensity*hillDistance*hillDistance);',
      '#else',
      'float hillFog=smoothstep(fogNear,fogFar,hillDistance);',
      '#endif',
      'gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,hillFog);',
      '#endif'
    ].join('\n'));
  };
  material.customProgramCacheKey=()=>ground?'ridge-soil':'ridge-wood';
}
