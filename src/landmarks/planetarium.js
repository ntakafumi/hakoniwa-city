import * as THREE from 'three';
import {registerBuilder} from '../landmarks.js';
import {frame} from './construction.js';
import {rng} from '../geo.js';

// The envelope of the suspended gallery overlaps the gallery floor in
// plan. A second, composite footprint describes the wings and the link.
registerBuilder('planetarium',(m,tools)=>{
  const f=frame(m,tools),{block,bay,rod,pt,detailed}=f;
  for(const q of tools.site.parts)tools.replace(q);
  // Six upper bays are a visual estimate, not a height observation.
  const stone='g|#bbbcb5', seam='c|#898e8d', frameKey='c|#434f57', marble='c|#d7d9d5',dark='c|#333839';
  for(const side of [-1,1]) {
    // The two galleries south of the sphere follow separate map polygons.
    const front=side===-1?[-36.85,33.61,54.57,26.4]:[19.03,33.1,26.57,26.16];
    const rear=side===-1?[-53.43,-.5,69.1,23.74]:[22.31,-.37,9.74,23.58];
    for(const [u,v,width,depth] of [front,rear]){
      const h=v>0?38.7:37.64;
      const z=v+depth*.5;
      block(dark,u,v,-1.2,width-.7,depth-.63,7.25);
      block(stone,u,v,5.84,width,depth,h-5.84,4.4);
      block(frameKey,u,v,h-.48,width+.36,depth+.36,.76);
      block('r|metal|#9c9d94',u,v,h+.22,width-.22,depth-.25,.13);
      const bins=Math.ceil(width/3.86);
      for(let i=0;i<bins;i++){
        const a=u+width*((i+.5)/bins-.5);
        for(const s of [-1,1]){
          const b=v+s*(depth*.5-.303);
          bay(a,b,.25,width/bins-.13,5.32,s,i,35);
          block(seam,a+width/(2*bins),b,.01,.126,.31,5.86);
          if(detailed){
            block(seam,a+width/(2*bins),v+s*depth*.5,5.85,.046,.081,h-6);
            block(marble,a,b+s*.15,3.4,width/bins,.09,.11);
          }
        }
        if((v>0 && Math.abs(a)<17) || (i%4===0 && v<0)){
          for(let j=0;j<6;j++){
            const y=6.1+j*5.19;
            bay(a,z+.03,y,width/bins-.17,4.94,1,i+j*5,23);
            block(frameKey,a,z+.073,y-.07,width/bins,.22,.222);
            block(frameKey,a+width/(2*bins),z+.071,y,.14,.244,5.24);
          }
        }
      }
      for(let i=0;i<6;i++){
        const y=i*5.19+6.04;
        block(marble,u,v,y,width+.137,depth+.153,.114);
        for(const s of [-1,1]){
          const d=depth/5;
          for(let k=0;k<5;k++){
            const near=v+d*(k-2),a=u+s*(width*.5+.041);
            if(s===-side|| k===0){
              block('c|#384e5d',a,near,y+.17,.17,d-.16,4.79);
              block(seam,a+s*.081,near,y+.18,.15,.12,4.88);
            }
          }
        }
      }
      for(let i=-1;i<=1;i++)block('c|#b5b2a8',u+i*width*.247,v,h+.28,width*.164,4.69,1.26);
    }
    block(frameKey,side*19.45,14.85,16.89,6.1,12.5,13.23);
    for(let i=0;i<4;i++)rod(marble,[side*21,14.81,17+i*3.5],[side*13,3,25+i*1.62],1.57);
  }
  for(const z of [-9.6,17.62]){
    block(frameKey,0,z,7.87,43,3.34,.75);
    block('cg|#76a3af',0,z,8.62,43,3.17,2.15);
    for(let j=-8;j<=8;j++)block(marble,j*2.58,z,8.33,.116,3.19,2.57);
    block(frameKey,0,z,10.79,43,3.46,.276);
  }
  (tools.surface.planetaria||=[]).push({center:pt(0,0,m.clearance+m.diameter*.5),radius:m.diameter*.5,detailed});
});

function cladding(){
  const w=1024,h=512,pixels=new Uint8Array(w*h*4),random=rng(776);
  const noise=Array.from({length:25*41},()=>random()-.5);
  for(let j=0;j<h;j++){
    const t=(j+.5)/h,row=Math.floor(t*24),cols=4*Math.round(1+8*Math.sin(t*Math.PI));
    const y=Math.abs(t*24-Math.round(t*24))*h/24;
    for(let i=0;i<w;i++){
      const s=(i+.5)/w*cols+row%2*.5;
      const x=Math.abs(s-Math.round(s))*w/cols;
      const seal=Math.max(0,1-Math.min(x,y)/1.03);
      const offset=217+noise[row*41+Math.floor(s)%cols]*17+random()*3-68*seal;
      const k=4*(i+j*w);
      pixels[k]=offset*.967;pixels[k+1]=offset;pixels[k+2]=offset*1.021;pixels[k+3]=255;
    }
  }
  const map=new THREE.DataTexture(pixels,w,h);
  map.colorSpace=THREE.SRGBColorSpace;map.generateMipmaps=true;
  map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
  map.wrapS=THREE.RepeatWrapping;map.anisotropy=4;map.needsUpdate=true;
  return map;
}

export function placePlanetaria(city,surface,night=false){
  for(const p of surface.planetaria||[]){
    const sheet=cladding();
    const globe=new THREE.Mesh(new THREE.SphereGeometry(p.radius,p.detailed?96:48,p.detailed?48:24),
      new THREE.MeshStandardMaterial({map:sheet,metalness:.55,roughness:.33,envMapIntensity:1.2,
        emissiveMap:night?sheet:null,emissive:night?0x294665:0}));
    globe.castShadow=true;globe.receiveShadow=true;
    globe.name='Suspended planetarium'; globe.position.fromArray(p.center);
    city.add(globe);
  }
}
