// Trace a coarse daylight reflection in the existing survey, without another
// camera. A live planar street reflection, when available, overrides this.
export const paneLight = `
if(uSurveyWeight>0. && length(vViewPosition)<54.){
  vec3 start=cameraPosition-inverseTransformDirection(eyeDir,viewMatrix)*length(vViewPosition);
  vec3 outward=inverseTransformDirection(normal,viewMatrix);
  float fade=(1.-smoothstep(29.,54.,length(vViewPosition)))*uSurveyWeight;
  float horizon=smoothstep(-.16,.25,ray.y);
  vec3 light=vec3(0.);
  float left=1.;
  for(int j=0;j<5;j++){
    float run=3.5+float(j)*(2.4+float(j)*1.16);
    vec3 sampleP=start+ray*run+outward*.6;
    vec2 uv=.5+sampleP.xz*uSurveyInfo.x;
    if(max(abs(uv.x-.5),abs(uv.y-.5))>.499)break;
    vec4 data=texture2D(uSurvey,uv);
    float height=sampleP.y-uSurveyInfo.y-uSurveyInfo.z*data.b;
    float roof=data.r*127.5;
    float hit=smoothstep(.8,2.6,roof)*(1.-smoothstep(roof-.5,roof+.5,height));
    float pavement=1.-smoothstep(-.25,.25,height);
    vec3 wall=mix(vec3(.085,.102,.126),vec3(.47,.435,.39),data.g);
    float sunlit=smoothstep(-.4,1.5,height-data.a*127.5);
    wall*=.76+.74*sunlit;
    float weight=left*max(hit,pavement);
    light+=weight*mix(wall,vec3(.103,.107,.113),pavement);
    left-=weight;
    if(left<.02)break;
  }
  // The remainder reaches the open sky.
  light+=left*mix(vec3(.115,.116,.119),vec3(.63,.76,.95),horizon);
  skyLight=mix(skyLight,light,fade);
  reflected+=fade*(.028+.12*(1.-incidence))*(1.-grazing);
}
`;
