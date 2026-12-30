import * as THREE from 'three';

// Overlay meshes live outside world.city. They never become obstacles,
// shadows, simulation geometry, or contents of a town GLB.
const MASK=29;
export const SWATCHES=['#08a5c5','#da6457','#9b76ec','#da9a1b','#39ae76','#e55ba4'];
const selected='#ffb82e';
function layerMesh(group,xyz,rgb,mode){
  if(!xyz.length)return;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  const common={vertexColors:true,transparent:true,depthWrite:false,toneMapped:false,fog:false};
  let object;
  if(mode==='fill')object=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({...common,opacity:.32,side:THREE.DoubleSide}));
  else if(mode==='lines')object=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({...common,opacity:.88}));
  else {
    const material=new THREE.ShaderMaterial({...common,
      vertexShader:'varying vec3 tint; void main(){ tint=color; vec4 view=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*view; gl_PointSize=clamp(17.0+70.0/max(1.0,-view.z),12.0,26.0); }',
      fragmentShader:'varying vec3 tint; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.)discard; vec3 c=mix(tint,vec3(1.),smoothstep(.58,.71,d)); c=mix(c,vec3(.025,.052,.06),smoothstep(.81,.97,d)); gl_FragColor=vec4(c,1.-smoothstep(.9,1.,d));\n#include <colorspace_fragment>\n}'
    });
    object=new THREE.Points(geometry,material);
  }
  object.layers.set(MASK);
  object.renderOrder=mode==='fill'?80:mode==='lines'?81:82;
  object.frustumCulled=false;
  group.add(object);
}

export function studyObjects(surface,frames,selection,area=null){
  const group=new THREE.Group(); group.name='Study (display only)';
  const fy=(x,z)=>surface.heightAt(x,z);
  const pins=[],pcol=[],lines=[],lcol=[],fill=[],fcol=[];
  const ground=([x,z],offset=.32)=>[x,fy(x,z)+offset,z];
  let budget=140000;
  const line=(a,b,c)=>{lines.push(...a,...b);lcol.push(...c,...c);};
  const tri=(a,b,d,c)=>{fill.push(...a,...b,...d);fcol.push(...c,...c,...c);};
  const marker=(point,c,h=2.6)=>{
    const base=ground(point),top=ground(point,h);
    line(base,top,c);
    pins.push(...top);pcol.push(...c);
  };
  const outline=(path,c,closed,y)=>{
    for(let i=closed?0:1;i<path.length;i++){
      const [x,z]=path[i?i-1:path.length-1],[u,v]=path[i];
      const steps=y!=null||budget<=0?1:Math.max(1,Math.min(128,Math.ceil(Math.hypot(u-x,v-z)/3)));
      budget-=steps;
      let a=y==null?ground([x,z]):[x,y,z];
      for(let j=1;j<=steps;j++){
        const b=y==null?ground([x+(u-x)*j/steps,z+(v-z)*j/steps]):[u,y,v];
        line(a,b,c);a=b;
      }
    }
  };
  function geometry(g,c,focus){
    if(g.type==='Point'){marker(g.coordinates,c,focus?3.6:2.6);return;}
    if(g.type==='LineString'){outline(g.coordinates,c,false);return;}
    const rings=g.coordinates;
    for(const r of rings)outline(r,c,true);
    if(focus){
      const height=selection.fields.modelHeight?.value??selection.fields.height?.value;
      if(Number.isFinite(height)&&height>0){
        const h=fy(...selection.center)+height+.7;
        const r=rings[0];outline(r,c,true,h);
        for(let i=0;i<r.length;i+=Math.max(1,Math.ceil(r.length/20))){
          const q=r[i];line(ground(q),[q[0],h,q[1]],c);
        }
        marker(selection.center,c,height+2.5);
      }
    }
    const shape=rings.map(path=>path.map(([x,z])=>new THREE.Vector2(x,z)));
    const faces=THREE.ShapeUtils.triangulateShape(shape[0],shape.slice(1));
    const xyz=shape.flat().map(p=>ground([p.x,p.y],.2));
    for(const [i,j,k] of faces)tri(xyz[i],xyz[j],xyz[k],c);
  }
  if(area){
    const [x,z]=area.at;
    const accent=new THREE.Color('#137e80').toArray();
    const r=area.radius;
    const point=a=>[x+Math.sin(a)*r,z+Math.cos(a)*r];
    const inside=([u,v])=>Math.max(Math.abs(u),Math.abs(v))<=surface.half;
    if(inside([x,z])){
      for(const [u,v] of [[1.4,0],[0,1.4]])line(ground([x-u,z-v]),ground([x+u,z+v]),accent);
    }
    if(r>0)for(let i=0,n=Math.max(48,Math.min(320,Math.ceil(r*1.2)));i<n;i++){
      const a=point(i*Math.PI*2/n),b=point((i+.72)*Math.PI*2/n);
      if(inside(a)&&inside(b))line(ground(a),ground(b),accent);
    }
  }
  frames.forEach((frame,i)=>{
    if(!frame)return;
    const c=new THREE.Color(SWATCHES[i%SWATCHES.length]).toArray();
    for(const item of frame.items)geometry(item.geometry,c,false);
  });
  if(selection)geometry(selection.geometry,new THREE.Color(selected).toArray(),true);
  layerMesh(group,fill,fcol,'fill');
  layerMesh(group,lines,lcol,'lines');
  layerMesh(group,pins,pcol,'points');
  return group;
}

export function studyDisplay(game){
  let group=null,active=false;
  function clear(){
    if(group){
      group.removeFromParent();
      for(const obj of group.children){obj.geometry.dispose();obj.material.dispose();}
      group=null;
    }
    if(active){game.camera.layers.disable(MASK);active=false;}
  }
  function draw(frames,selection,area){
    clear();
    if(!game.world||(!area&&!selection&&!frames.some(s=>s?.items.length)))return;
    group=studyObjects(game.world.surface,frames,selection,area);
    // The player sees occlusion at street level. In orbit the map is
    // projected through roofs so a reading below a viaduct remains visible.
    for(const o of group.children)o.onBeforeRender=()=>{o.material.depthTest=game.following;};
    game.world.city.parent.add(group);
    active=!game.camera.layers.isEnabled(MASK);
    game.camera.layers.enable(MASK);
  }
  return {draw,clear};
}

