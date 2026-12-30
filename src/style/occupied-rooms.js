// The position in the repeatable atlas is unchanged by integer periods.
// Offset complete walls so adjacent houses don't all show the same room.
// Keep offsets small to preserve float precision in the texture derivatives.
export function bayOffsets(seed, edge){
  const id=(edge^Math.imul(seed,0x45d9f3b))>>>0;
  return [(id&63)*4,((id>>>8)&63)*4];
}

// Fraction occupied, purely illustrative. Linear ramps through local civil
// time, independent of update frequency and continuous through midnight.
//                              homes, offices, ground floor retail
const shifts=[
  [0,.26,.10,.14], [2,.095,.055,.07], [4,.06,.05,.05],
  [6,.24,.11,.14], [8,.32,.49,.53], [11,.19,.72,.86],
  [15,.22,.68,.88], [17,.37,.63,.91], [19,.64,.47,.92],
  [21,.71,.29,.72], [22.5,.56,.20,.50], [24,.26,.10,.14]
];

export function windowSchedule(hour,target=[0,0,0]){
  const h=Number.isFinite(hour)?((hour%24)+24)%24:20;
  let j=1;
  while(h>shifts[j][0])j++;
  const a=shifts[j-1], b=shifts[j], t=(h-a[0])/(b[0]-a[0]);
  for(let i=0;i<3;i++)target[i]=a[i+1]+(b[i+1]-a[i+1])*t;
  return target;
}

export function windowUse(key){
  const [type,style,,part]=key.split('|');
  if(type==='mg')return 2;
  if(type!=='f'||part==='blank'||part==='sdoor')return -1;
  if(['warehouse','shed','temple','shrine'].includes(style))return 3;
  if(style==='shop'&&part!=='upper')return 4;
  if(['office','tower','public'].includes(style))return 1;
  return 0;
}

// One shader for every use. Select lit rooms with a stable threshold,
// independent of view distance. Do not light the mullions or the wall.
const declarations=`
uniform vec3 uRoomSchedule;
uniform float uRoomUse;
vec3 roomDice(vec2 id){
  vec3 q=fract(id.xyx*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.xxy+q.yzz)*q.zyx);
}
`;
const lighting=`
{
  bool curtainWall=uRoomUse==2.;
  bool office=uRoomUse==1. || curtainWall;
  vec2 grid=vMapUv*(curtainWall?4.:2.);
  vec2 at=fract(grid);
  vec2 foot=max(vec2(.0001),fwidth(grid));
  float coarse=max(foot.x,foot.y);
  float resolved=1.-smoothstep(.20,.82,coarse);
  float detail=1.-smoothstep(.024,.15,coarse);
  vec2 id=floor(grid);
  vec3 row=roomDice(vec2(5.7,id.y));
  vec3 room=roomDice(id+vec2(8.3,11.5));
  // A suite shares an occupant, a light colour and a ceiling. Different
  // rooms of a dwelling follow similar hours, with independent curtains.
  float span=office ? 2.+floor(row.x*5.) : 1.+floor(row.x*1.65);
  float col=floor((id.x+floor(8.*row.z))/span);
  vec3 suite=roomDice(vec2(col,id.y)+vec2(.41,13.7));
  float target=office ? uRoomSchedule.y : uRoomSchedule.x;
  if(uRoomUse==3.)target=.055+.18*uRoomSchedule.y;
  if(uRoomUse==4.)target=uRoomSchedule.z;
  float threshold=office ? mix(suite.x,row.y,.34) : mix(room.x,suite.x,.23);
  float activeFraction=smoothstep(threshold-.052,threshold+.052,target);
  float warm=office ? .09+.57*suite.y : .57+.42*room.z;
  if(uRoomUse==4.)warm=.22+.66*suite.z;
  vec3 light=mix(vec3(.69,.86,1.),vec3(1.14,.54,.198),warm);
  float outputK=office ? .45+.53*suite.z : .42+.62*room.y;
  // Vertical partitions, recessed window heads, ceiling light and blinds.
  // Filter the finer strips out long before the room is subpixel.
  float pane=1.;
  float trim=1.;
  #ifdef USE_ROUGHNESSMAP
    // Green is 34 for glass and 236 for the surrounding wall. Linear
    // coverage survives the mip levels, even on a fairly distant facade.
    pane=clamp((236.-255.*texture2D(roughnessMap,vRoughnessMapUv).g)/202.,0.,1.);
    vec3 pattern=texture2D(map,vMapUv).rgb;
    trim=.57+.58*dot(pattern,vec3(.27,.54,.19));
  #else
    float third=abs(fract(at.x*3.)-.5);
    float gap=max(.002,foot.x*1.45);
    float rib=1.-smoothstep(.445-gap,.445+gap,third);
    float lintel=smoothstep(.045-foot.y,.045+foot.y,at.y);
    float ledge=1.-smoothstep(.738-foot.y,.738+foot.y,at.y);
    pane=mix(.61,rib*lintel*ledge,1.-smoothstep(.07,.32,coarse));
  #endif
  float head=smoothstep(.04,.28,at.y);
  float curtain=mix(.33,.70,room.y);
  float screen=step(.63,room.x)*smoothstep(curtain-.03,curtain+.03,1.-at.y);
  float shade=1.-.53*screen;
  float strip=(1.-smoothstep(.018,.044+foot.y,abs(at.y-.196)));
  float fixture=strip*smoothstep(.13,.18,min(at.x,1.-at.x));
  float mullion=1.-smoothstep(.01,.018+foot.x,abs(at.x-.5));
  float slat=cos((office?at.y:at.x)*110.)*screen;
  float localK=office ? (1.15-.66*head)+fixture*1.14 : .72+.32*head;
  localK*=shade*(1.+.068*slat-.53*mullion);
  float luminanceK=activeFraction*outputK*mix(.78,localK,detail)*trim;
  vec3 emission=light*luminanceK;
  vec3 meanGlow=(office?vec3(.84,.77,.65):vec3(1.,.59,.35))*(target*.43);
  totalEmissiveRadiance*=pane*mix(meanGlow,emission,resolved);
}
`;

const installed=new WeakSet();
export function occupiedRooms(material,schedule){
  const use=windowUse(material.name);
  if(use<0)return false;
  if(installed.has(material))return true;
  installed.add(material);
  material.emissive.set('#ffffff');
  const compile=material.onBeforeCompile.bind(material);
  const key=material.customProgramCacheKey.bind(material);
  material.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer);
    shader.uniforms.uRoomSchedule=schedule;
    shader.uniforms.uRoomUse={value:use};
    shader.fragmentShader=declarations+shader.fragmentShader.replace('#include <emissivemap_fragment>',lighting);
  };
  material.customProgramCacheKey=()=>key()+'-occupied-1';
  material.needsUpdate=true;
  return true;
}
