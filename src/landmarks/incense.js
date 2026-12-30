import * as THREE from 'three';

// One transparent draw for the entire burner. Analytic drifting plumes
// stay below the canopy and fade before they reach the rafters.
export function incense(surface,clock,mood){
  const site=surface.landmarkSites?.find(q=>q.id==='sensoji-incense');
  if(!site || !Number.isFinite(site.datum)||mood.night)return null;
  const pos=[],phase=[],uv=[];
  for(let i=0;i<34;i++){
    const a=i*2.39996323,r=.082+.31*(i%7)/7;
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
      pos.push(r*Math.sin(a),0,r*Math.cos(a));phase.push(i*.2231);uv.push(x,y);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('phase',new THREE.Float32BufferAttribute(phase,1));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.8,0),2);
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock},
    vertexShader:`
      uniform float clock;
      attribute float phase;
      varying vec2 st;
      varying float alpha;
      void main(){
        float t=fract(phase+clock*(.283+.031*cos(phase*7.)));
        vec3 p=position+vec3((.49+.22*sin(t*5.+clock*.727+phase))*t,1.586*t,.218*sin(6.*t+clock*.81+phase)*t);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float radius=(.106+.365*t)*(.889+.159*cos(phase*7.+t*8.));
        float tilt=sin(phase+clock*.71+t*2.)*.591;
        st=uv;
        mv.xy+=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*vec2(.74,1.)*st*radius;
        alpha=.123*smoothstep(0.,.143,t)*(1.-smoothstep(.38,.97,t))*(1.-smoothstep(23.,49.,-mv.z));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float alpha;
      void main(){
        float a=1.-smoothstep(.02,1.,dot(st,st));
        gl_FragColor=vec4(vec3(.657,.708,.738),alpha*a*a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Incense';mesh.position.set(site.x,site.datum+1.402,site.z);
  mesh.renderOrder=3;
  mesh.userData.update=eye=>{
    if(eye)mesh.visible=mesh.position.distanceToSquared(eye)<2500;
  };
  return mesh;
}
