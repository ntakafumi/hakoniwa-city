import * as THREE from 'three';
import {rng} from '../geo.js';

// Repeating construction modules, in UV metres. No photographs or downloaded
// surface samples. The two faces of a mortar joint have opposing bevel normals.
const recipes={
  limestone:[6,3,[224,205,177],5.8,1.38,.48,.79],
  terracotta:[28,9,[207,180,143],8.3,1.12,.66,.84],
  plinth:[5,3,[166,157,145],20,1.04,.39,.81],
  dressed:[7,3,[232,217,194],5.4,.93,.32,.76],
  copestone:[1,1,[174,166,147],24,1.3,.53,.8],
  pearl:[6,3,[211,206,197],13.8,1.55,.45,.79],
  verdigris:[1,1,[101,145,136],10,1.25,.18,.59],
  statuary:[1,1,[86,105,92],13,.3,.06,.43],
  bronze:[1,1,[94,75,52],9.4,.85,.15,.47]
};
export function masonryPixels(kind,size=384){
  const [rows,cols,base,grain,joint,bevel,roughness]=recipes[kind];
  const random=rng(712+rows*3+cols),pixels=new Uint8Array(size*size*4);
  const normal=new Uint8Array(pixels.length);
  const variations=Array.from({length:rows*cols},()=>[random()-.5,random()-.5,random()]);
  // A tileable pigment field, independent of individual block boundaries.
  function field(n){
    const v=Array.from({length:n*n},()=>random()-.5);
    return (u,w)=>{
      const a=u*n,b=w*n,i=Math.floor(a),j=Math.floor(b);
      const m=i%n,p=j%n*n,o=(i+1)%n,q=(j+1)%n*n;
      let f=a-i,g=b-j;
      f=f*f*(3-2*f);g=g*g*(3-2*g);
      return (v[p+m]*(1-f)+v[p+o]*f)*(1-g)+(v[q+m]*(1-f)+v[q+o]*f)*g;
    };
  }
  const broad=field(5),cloud=field(23),fleck=field(81);
  const tile=kind==='terracotta',grainy=kind==='plinth'||kind==='copestone',copper=kind==='verdigris'||kind==='statuary',metal=copper||kind==='bronze';
  const clamp=x=>Math.max(0,Math.min(255,Math.round(x)));
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=(i+.5)/size,v=(j+.5)/size,p=4*(j*size+i);
    const row=Math.floor(v*rows),w=u*cols+(rows===1?0:(row%2)*.5);
    const col=Math.floor(w)%cols;
    const a=w%1,b=v*rows%1;
    const X=(a<.5?a:a-1)*size/cols,Y=(b<.5?b:b-1)*size/rows;
    const d=Math.min(Math.abs(X),Math.abs(Y));
    const [tint,iron,c]=variations[row*cols+col];
    const n=random()-.5,rock=cloud(u,v),pin=fleck(u,v),haze=broad(u,v);
    const pore=n>.479?(grainy?41:14):n<-.478?(grainy?-38:-22):0;
    const dust=haze*11+rock*7+pin*(grainy?20:7)+n*grain+pore;
    const damp=(1-b)**6*(7+c*6)+(1-a)**11*3;
    const shade=metal?12*haze:Math.max(0,1-d/joint)*(tile?53:64)+damp;
    const patina=copper?Math.max(-1,Math.min(1,haze*2+rock*1.7+pin*.69)):0;
    const f=dust-shade+tint*(grainy?23:tile?23:18)+patina*14;
    pixels[p]=clamp(base[0]+f+iron*4-patina*9);
    pixels[p+1]=clamp(base[1]+f+rock*2);
    pixels[p+2]=clamp(base[2]+f-iron*6);
    if(copper){
      // Cupped standing seams, a dark trough and a narrow reflected edge.
      // Vary the copper oxide independently of the microsurface.
      const seam=kind==='verdigris'?Math.min(u,1-u)*size:size;
      const ox=Math.max(-1,Math.min(1,haze*.88+rock*.63+pin*.45));
      const crease=seam<2?-36:seam<3?10:0;
      pixels[p]=clamp(base[0]+f+16*ox+crease);
      pixels[p+1]=clamp(base[1]+f+36*ox+crease);
      pixels[p+2]=clamp(base[2]+f+31*ox+crease);
    }
    pixels[p+3]=255;
    const edge=(q)=>Math.sign(q)*Math.max(0,1-Math.abs(q)/(joint+1))*bevel;
    const nx=edge(X)+n*grain*.006,ny=edge(Y)+(random()-.5)*grain*.006;
    const length=127/Math.hypot(nx,ny,1);
    normal[p]=clamp(128-nx*length);normal[p+1]=clamp(128-ny*length);
    normal[p+2]=clamp(128+length);normal[p+3]=255;
  }
  return {pixels,normal,size,roughness};
}

export function dressedStone(kind,night=false){
  const {pixels,normal,size,roughness}=masonryPixels(kind,kind==='terracotta'||kind==='limestone'?512:kind==='bronze'?128:256);
  function tex(bytes,srgb){
    const t=new THREE.DataTexture(bytes,size,size);
    if(srgb)t.colorSpace=THREE.SRGBColorSpace;
    t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
    t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;t.needsUpdate=true;return t;
  }
  const map=tex(pixels,true),copper=kind==='verdigris'||kind==='statuary',metal=copper||kind==='bronze';
  // Approximate diffuse interreflection from the pale paving. The same
  // texture modulates the bounce and the direct light. No extra light pass.
  const bounce=night?0x120d08:copper?0x426666:kind==='pearl'?0x706757:metal?0x865f38:kind==='copestone'?0x433824:0x876e53;
  return new THREE.MeshStandardMaterial({map,normalMap:tex(normal,false),roughness,
    metalness:copper?(kind==='statuary'?.37:.26):metal?.43:0,envMapIntensity:metal?1.23:.76,
    emissive:bounce,emissiveMap:map,side:THREE.DoubleSide});
}
