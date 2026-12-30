import * as THREE from 'three';
import {instancedByArea} from '../mesh.js';
import {centroid} from '../geo.js';

// The perimeter is scenery, never an addressable map feature. Match the
// typical height near each edge without copying outlier towers or landmarks.
export function neighbourhood(scene) {
  const cells=new Map(),half=scene.size/2;
  const key=(x,z)=>Math.round(x/64)*65536+Math.round(z/64);
  for(const b of scene.buildings){
    if(b.style?.hide||b.minHeight||!b.rings[0].length)continue;
    const [x,z]=centroid(b.rings[0]);
    if(Math.max(Math.abs(x),Math.abs(z))<half-135)continue;
    const id=key(x,z),q=cells.get(id)||[0,0];
    q[0]++;q[1]+=Math.min(32,b.height||6);cells.set(id,q);
  }
  const cache=new Map();
  return (x,z)=>{
    const id=key(x,z);
    if(!cache.has(id)){
      let n=0,sum=0;
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const q=cells.get(id+i*65536+j);
        if(q){n+=q[0];sum+=q[1];}
      }
      cache.set(id,n<4?0:Math.min(1,Math.max(0,(sum/n-5)/15)));
    }
    return cache.get(id);
  };
}

export function distantDistrict(group,items,roof,haze,wallTones,roofTones,night,dusk={value:night?1:0}){
  const bodies=[],caps=[],equipment=[],edges=[];
  const air=night?haze:haze.clone().lerp(new THREE.Color('#a4c5e4'),.42);
  const colour=(tone,pale)=>new THREE.Color(tone).lerp(air,pale);
  // Combine adjacent lots along a block, leaving roads and rail gaps clear.
  // This also avoids the appearance of a field of equally narrow towers.
  const index=new Map(items.filter(it=>!it.mapped).map(it=>[it.i*65536+it.j,it]));
  for(const it of items){
    if(it.used)continue;
    if(!it.mapped && (it.tall || it.tone%7===1)){
      const next=index.get(it.i*65536+it.j+(it.turn?1:65536));
      if(next && !next.used && Math.abs(next.y-it.y)<1.4 && next.h<=it.h+3){
        // Preserve both outer eaves even when the second lot faces across
        // the street. Keep the side walls inside both original setbacks.
        const along=it.turn?'z':'x', across=it.turn?'x':'z';
        const aligned=it.turn===next.turn;
        const width=aligned?next.w:next.dp, depth=aligned?next.dp:next.w;
        const left=it[along]-.52*it.w, right=next[along]+.52*width;
        const near=Math.max(it[across]-.5*it.dp,next[across]-.5*depth);
        const far=Math.min(it[across]+.5*it.dp,next[across]+.5*depth);
        if(far-near>=5){
          next.used=true;
          it[along]=(left+right)*.5;it[across]=(near+far)*.5;
          it.w=(right-left)/1.04;it.dp=far-near;it.y=Math.min(it.y,next.y);
        }
      }
    }
    const {x,y,z,w,dp,h,tall,tone,pale}=it,rot=it.rot??(it.turn?Math.PI/2:0);
    const flat=tall||tone%3===0;
    const wall=tall?['#c9cece','#a6b3be','#c9c2b4','#b7afa8'][tone%4]:wallTones[tone%8];
    bodies.push({x,y:y-.65,z,rot,sx:w,sy:h+.65,sz:dp,color:colour(wall,pale)});
    // An inferred row house normally carries its ridge down the long
    // axis. Exchange the two dimensions with the rotation to keep its eaves.
    const crossRidge=!it.mapped&&!flat&&w>dp*1.12;
    const pitch=it.mapped?.2:[.16,.21,.26,.31][tone%4];
    caps.push({x,y:y+h,z,rot:crossRidge?rot+Math.PI/2:rot,sx:(crossRidge?dp:w)*1.04,
      sy:flat ? .17 : Math.min(w,dp)*pitch,sz:(crossRidge?w:dp)*1.04,color:colour(flat?'#858784':roofTones[tone%roofTones.length],pale)});
    // Silhouettes matter near the map edge. Use instanced ledges for
    // the first streets only, and the filtered window shader beyond them.
    if(it.setback<56){
      const floors=Math.max(1,Math.floor((h+.65)/3.1+.26));
      for(let j=Math.max(1,floors-15);j<=floors;j++){
        const cap=j===floors;
        const lip=cap?.44:tone%3===0?.52:.25;
        edges.push({x,z,rot,y:y-.65+(h+.65)*j/floors-.14,sx:w+lip,sy:cap?.18:.12,
          sz:dp+lip,color:colour(cap?'#707475':'#948f87',pale)});
      }
    }
    // End bays of long apartment blocks form a continuous stack of
    // recessed balconies between two piers. Use the existing ledge batch.
    if(tall && w>11 && dp>5 && it.setback<110 && tone%3===0){
      const face= tone%2 ? 1 : -1;
      for(const u of [-w*.41,w*.41]){
        const v=face*(dp*.5+.12);
        edges.push({x:x+u*Math.cos(rot)+v*Math.sin(rot),z:z-u*Math.sin(rot)+v*Math.cos(rot),
          y,rot,sx:.44,sy:h,sz:.34,color:colour('#938b81',pale)});
      }
    }
    if(flat && tone%4!==1 && pale<.67){
      // Roof service core and mechanical plinth stay inside the rotated
      // footprint, including narrow mapped buildings.
      // Give broad, unmapped office blocks a recessed rooftop storey
      // instead of repeating the same small lift shaft on every silhouette.
      const terrace=!it.mapped && h>=18 && w>=12 && dp>=6 && tone%3===2;
      const u=terrace?0:(tone%3-1)*Math.min(w*.21,1.6),v=terrace?0:dp*.12;
      const cx=x+u*Math.cos(rot)+v*Math.sin(rot),cz=z-u*Math.sin(rot)+v*Math.cos(rot);
      const rise=terrace?2.95:tall?1.85+(tone%5)*.29:1.04+(tone%3)*.18;
      const rw=terrace?w*.74:w*.34,rd=terrace?dp*.65:dp*.29;
      equipment.push({x:cx,y:y+h+.12,z:cz,rot,sx:rw,sy:rise,sz:rd,color:colour(terrace?'#52606a':'#9e9f99',pale)});
      if(tall && it.setback<145 && Math.min(w,dp)>5){
        equipment.push({x:cx,y:y+h+.12+rise,z:cz,rot,sx:rw+w*.03,sy:.16,sz:rd+dp*.03,color:colour('#666865',pale)});
        // Move the plant onto the upper roof, clear of the setback walls.
        const offset=terrace?dp*.13:dp*.34;
        equipment.push({x:cx-offset*Math.sin(rot),y:y+h+(terrace?.28+rise:.15),z:cz-offset*Math.cos(rot),rot,
          sx:Math.min(4.1,w*.42),sy:.65+(tone%4)*.21,sz:dp*.18,color:colour('#737978',pale)});
      }
    }
  }
  const box=new THREE.BoxGeometry().translate(0,.5,0);
  const walls=new THREE.MeshLambertMaterial();
  walls.onBeforeCompile=s=>{
    s.uniforms.evening=dusk;
    s.vertexShader='varying vec4 block; varying vec2 metric;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float seed=fract(dot(instanceMatrix[3].xz,vec2(.137,.293)));
      float face=step(.5,abs(normal.x));
      float width=mix(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz),face);
      float floors=max(1.,floor(instanceMatrix[1].y/3.1+.26));
      block=vec4(mix(position.x,position.z,face)+.5,position.y,seed,abs(normal.y));
      metric=vec2(max(2.,floor(width/(1.95+seed))),floors);
    `);
    s.fragmentShader='uniform float evening;varying vec4 block; varying vec2 metric;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 grid=block.xy*metric;
      // At oblique angles and long range individual windows shimmer.
      // Preserve the mean glass coverage while filtering room contrast.
      float resolved=1.-smoothstep(.22,.78,max(fwidth(grid.x),fwidth(grid.y)));
      vec3 baseTone=diffuseColor.rgb;
      vec2 aa=min(vec2(.43),max(vec2(.01),fwidth(grid)*.5));
      vec2 edge=abs(fract(grid)-vec2(.5,.54));
      // Give street-facing retail bays a taller, wider glazed ground floor.
      float shopfront=step(3.5,metric.y)*step(.54,block.z)*(1.-smoothstep(.85,1.,grid.y));
      vec2 span=mix(vec2(block.z>.68?.385:.245,.235),vec2(.42,.345),shopfront);
      vec2 windowMask=1.-smoothstep(span-aa,span+aa,edge);
      float pane=windowMask.x*windowMask.y*(1.-block.w);
      float sill=1.-smoothstep(.015,.033+aa.y,abs(fract(grid.y)-.24));
      vec2 cell=fract((floor(grid)+block.z*37.)*vec2(.1031,.11369));
      cell+=dot(cell,cell.yx+19.19);
      float room=fract((cell.x+cell.y)*cell.x);
      diffuseColor.rgb*=mix(.49,1.,smoothstep(.0,.75,block.y))*(1.-sill*.23);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.09,.133)+room*.069,pane*.9);
      float highRise=step(3.5,metric.y);
      float balcony=highRise*step(.48,block.z)*(1.-smoothstep(.075,.105+aa.y,abs(fract(grid.y)-.18)));
      // Filter the wraparound spandrel on office floors, including oblique views.
      float band=highRise*step(block.z,.24)*(1.-smoothstep(.295-aa.y,.295+aa.y,abs(fract(grid.y)-.505)));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.093,.134,.16),band*.47);
      diffuseColor.rgb*=1.-.43*balcony;
      // Architectural detail fades before subpixel edges begin to flicker.
      vec2 local=fract(grid);
      float relief=(1.-smoothstep(.038,.15,max(aa.x,aa.y)))*(1.-block.w);
      vec2 lip=span-edge;
      float jamb=min(lip.x,lip.y);
      float bevel=1.-smoothstep(.013,.035+aa.x,abs(jamb));
      float divider=1.-smoothstep(.008,.018+aa.x,edge.x);
      float transom=1.-smoothstep(.008,.015+aa.y,abs(local.y-.657));
      float shadeTop=1.-smoothstep(.0,.13,.54+span.y-local.y);
      float blinds=step(.68,room)*smoothstep(.47+room*.14,.50+room*.14,local.y);
      vec3 glazing=mix(vec3(.026,.044,.059),vec3(.20,.30,.39),local.y*local.y+.27*room);
      glazing=mix(glazing,vec3(.36,.335,.29),blinds*.74);
      glazing*=1.-.54*shadeTop;
      glazing*=1.-.68*max(divider,transom);
      float reveal=1.-smoothstep(.0,.10,abs(local.y-.54-span.y-.018));
      vec3 finish=mix(diffuseColor.rgb,glazing,pane*.9);
      finish*=1.-.50*bevel;
      finish*=1.-.23*reveal*step(edge.x,span.x+.04);
      float joint=1.-smoothstep(.006,.017+aa.y,min(local.y,1.-local.y));
      finish*=1.-.27*joint;
      diffuseColor.rgb=mix(diffuseColor.rgb,finish,relief);
      // Once floors are subpixel, use the building's mean retail share
      // instead of sampling the ground-floor mask for the entire pixel.
      float retailShare=highRise*step(.54,block.z)/metric.y;
      float coverage=mix(4.*(block.z>.68?.385:.245)*.235,4.*.42*.345,retailShare)*(1.-block.w);
      vec3 average=mix(baseTone*.85,vec3(.082,.117,.154),coverage);
      diffuseColor.rgb=mix(average,diffuseColor.rgb,resolved);
      // Use radial range so haze stays stable during a pan.
      float mist=(1.-evening)*smoothstep(85.,630.,length(vViewPosition));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.59,.73),mist*.32);
      // Each floor shares a lighting schedule and colour temperature.
      // Keep the mean radiance when the panes become subpixel.
      float row=fract(17.41*block.z+.6021*floor(grid.y));
      // A mixed-use block can have warm retail glazing under cool offices.
      float office=highRise*step(.42,block.z)*(1.-shopfront);
      float warmth=clamp(.81+room*.16-row*.27-.49*office,.0,1.);
      vec3 kelvin=mix(vec3(.63,.78,1.),vec3(1.18,.575,.215),warmth);
      float openRoom=step(.64+.14*row-.13*office-.26*shopfront,room);
      float intensity=.27+.34*fract(31.7*block.z);
      // Lighting follows the near street. Stagger resolved floors and suppress
      // room-level colour noise as the glass disappears below a pixel.
      float floorStart=mix(.08+.48*row-.06*office,.025,shopfront);
      float floorLight=smoothstep(floorStart,floorStart+.35,evening);
      float districtLight=smoothstep(.12,.85,evening);
      float meanOffice=highRise*step(.42,block.z)*(1.-retailShare);
      float litShare=.29+.13*meanOffice+.26*retailShare;
      float visibleRoom=mix(litShare*coverage*districtLight,pane*openRoom*floorLight,resolved);
      kelvin=mix(mix(vec3(.91,.71,.53),vec3(.75,.83,.94),meanOffice),kelvin,resolved);
      totalEmissiveRadiance+=kelvin*visibleRoom*intensity*(1.-smoothstep(310.,810.,length(vViewPosition)));
    `);
  };
  const plain=new THREE.MeshLambertMaterial({side:THREE.DoubleSide});
  for(const [g,m,list,name] of [[box,walls,bodies,'Town beyond'],[roof,plain,caps,'Town beyond roofs'],[box,plain,equipment,'Distant rooftop equipment'],[box,plain,edges,'Outer block ledges']]){
    for(const mesh of instancedByArea(g,m,list,name,null,304)){
      mesh.districtBlock=true;
      mesh.castShadow=mesh.receiveShadow=false;
      group.add(mesh);
    }
  }
}

// One reusable modulation map on the existing terrain apron. No road meshes,
// physics, dynamic lights or additional render passes outside the walkable map.
export function fringeGround(apron,edge,size,snow=false){
  const span=size+2*edge.reach+50,n=edge.reach>200?1536:1024;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=n;
  const c=canvas.getContext('2d');
  c.fillStyle='#fff';c.fillRect(0,0,n,n);
  c.setTransform(n/span,0,0,n/span,n/2,n/2);
  c.beginPath();
  for(const [a,b,x,z] of edge.tiles)c.rect(a,b,x-a,z-b);
  c.clip();
  if(edge.cover) {
    const sky=edge.cover;
    const colour=snow?{1:'#f2f5f4',2:'#bdc5c9',3:'#dfdfde',7:'#dcdfe4',20:'#648caa'}:
      {1:'#a9bf89',2:'#779263',3:'#ffe3b7',7:'#c2be92',20:'#599cb8'};
    for(let j=0;j<sky.n;j++)for(let i=0;i<sky.n;){
      const a=i,k=sky.data[j*sky.n+i++];
      while(i<sky.n&&sky.data[j*sky.n+i]===k)i++;
      if(!k)continue;
      c.fillStyle=colour[k];
      c.fillRect(a*sky.cell-sky.half,j*sky.cell-sky.half,(i-a)*sky.cell+.55,sky.cell+.55);
    }
  }
  c.lineJoin=c.lineCap='round';
  for(let pass=0;pass<3;pass++)for(const [w,line] of edge.roads){
    if(w<5&&pass===2)continue;
    c.beginPath();
    line.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z));
    c.lineWidth=pass===0?w+1.6:pass===1?w:.32;
    c.strokeStyle=pass===0?'#c4c7ca':pass===1?(w<2?'#ced0d2':'#7b8495'):'#dcdce2';
    c.stroke();
  }
  // Contact is local and independent of sun position.
  for(const [x,z,w,d,r] of edge.blocks){
    c.save();c.translate(x,z);c.rotate(-r);
    for(const k of [2,.8,.35]){
      c.fillStyle='rgba(26,33,44,.19)';
      c.fillRect(-w/2-k,-d/2-k,w+2*k,d+2*k);
    }
    c.restore();
  }
  const tex=new THREE.CanvasTexture(canvas);tex.flipY=false;tex.colorSpace=THREE.SRGBColorSpace;
  const p=apron.geometry.attributes.position,uv=[];
  for(let i=0;i<p.count;i++)uv.push(.5+p.getX(i)/span,.5+p.getZ(i)/span);
  apron.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  apron.material.map=tex;
}
