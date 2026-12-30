// Seamless, exportable PBR materials, built once per active scene.
// Local board UVs run along the grain. Grain, salt stains, latewood,
// chipped vermilion and layered bark each have distinct physical scale.
import * as THREE from 'three';

function texture(a,w,h,colour=false){
  const t=new THREE.DataTexture(a,w,h,THREE.RGBAFormat);
  t.colorSpace=colour?THREE.SRGBColorSpace:THREE.NoColorSpace;
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.magFilter=THREE.LinearFilter;
  t.minFilter=THREE.LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.anisotropy=6;t.needsUpdate=true;
  return t;
}

export function harbourFinish(type,night){
  if(type==='lantern')return new THREE.MeshStandardMaterial({
    side:THREE.DoubleSide,color:'#dfc589',emissive:'#ffaf56',emissiveIntensity:night?1.1:.045,roughness:.49
  });
  const deck=type==='boards',aged=type==='cypress',bark=aged||type==='bark',W=256,H=512,K=W*H;
  const values=new Uint8ClampedArray(K*4),normals=new Uint8ClampedArray(K*4);
  const height=new Float32Array(K);
  const TAU=2*Math.PI;
  let seed=1619;
  function grain(){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296-.5;
  }
  const rough=new Float32Array(256*256);
  for(let i=0;i<rough.length;i++)rough[i]=grain();
  function noise(x,y,w,h){
    const xx=x*w,yy=y*h,i=Math.floor(xx),j=Math.floor(yy);
    const a=xx-i,b=yy-j,A=a*a*(3-2*a),B=b*b*(3-2*b);
    const at=(p,q)=>rough[((p+w)%w)+256*((q+h)%h)];
    return (at(i,j)*(1-A)+at(i+1,j)*A)*(1-B)+(at(i,j+1)*(1-A)+at(i+1,j+1)*A)*B;
  }
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const p=j*W+i,x=i/W,y=j/H;
    const knot=(a,b,k)=>Math.exp(-(((x-a)**2)+.82*((y-b)**2))*k);
    const eye=knot(.24,.28,1270)+knot(.751,.71,523);
    const twist=.009*noise(x,y,5,6)+.006*Math.sin(TAU*(x*3+y))+.02*eye;
    const X=x+twist;
    const stripe=noise(X,y,118,5), long=noise(X,y,40,3);
    const cloud=noise(x,y,7,11),roughness=noise(x,y,92,161),speck=grain();
    const cut=Math.max(0,Math.sin(TAU*X*72+long*6+stripe*2))**5;
    let r,g,b;
    if(deck){
      const sun=28*cloud+37*stripe+22*long+11*roughness+10*speck;
      const rings=Math.cos(eye*34)*eye;
      const n=sun-cut*13-55*eye-24*rings;
      r=158+n;g=131+n*.84+7*cloud;b=101+n*.79+11*cloud;
      height[p]=.68*stripe+.23*speck+.27*roughness-.28*cut-.34*rings;
    }else if(bark){
      const rip=y*19+cloud*.165+noise(x,y,36,46)*.074;
      const seam=Math.exp(-12*(rip-Math.floor(rip)));
      const n=24*cloud+25*roughness+15*stripe+23*speck-31*seam;
      if(aged){
        // Dark courses of older bark, silvery hairs, rain tracks and the
        // dull green of lichen. Keep the per-course grain parallel to eaves.
        const weather=noise(x,y,16,4),lichen=Math.max(0,weather+.68*noise(x,y,27,23)-.26);
        const fibre=noise(x,y,17,185),runoff=noise(x,y,67,2);
        const tone=weather*9+fibre*23+runoff*12+speck*28+roughness*17+cloud*9-22*seam;
        r=74+tone+lichen*27;g=64+tone+lichen*48;b=57+tone+lichen*9;
      }else {r=90+n;g=77+n;b=64+n;}
      height[p]=roughness*.46+.24*speck-.76*seam;
    }else{
      const warn=cloud*.44+stripe*.29+long*.33+roughness*.64+.29*speck;
      const chip=Math.min(1,Math.max(0,(warn-.36)*11));
      const n=23*cloud+15*stripe+13*roughness+8*speck;
      r=175+n-58*chip;g=62+.69*n+27*chip;b=34+.52*n+39*chip;
      height[p]=.3*stripe+.067*speck+.1*roughness-.46*chip;
    }
    values[4*p]=r;values[4*p+1]=g;values[4*p+2]=b;values[4*p+3]=255;
  }
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const p=i+j*W;
    const sx=height[j*W+((i-1)&(W-1))]-height[j*W+((i+1)&(W-1))];
    const sy=height[(p-W)&(K-1)]-height[(p+W)&(K-1)];
    const t=127/Math.hypot(sx,sy,1);
    normals[4*p]=128+sx*t;normals[4*p+1]=128+sy*t;normals[4*p+2]=128+t;normals[4*p+3]=255;
  }
  const k=bark?.49:deck?.32:.28;
  return new THREE.MeshStandardMaterial({map:texture(new Uint8Array(values.buffer),W,H,true),
    normalMap:texture(new Uint8Array(normals.buffer),W,H),
    roughness:deck?.78:bark?.9:.59,normalScale:new THREE.Vector2(k,k),side:THREE.DoubleSide});
}
