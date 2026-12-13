// Ray intersections in metres from the glass. Reuse the room's diffuse and
// emissive paths so objects also occlude the lit wall after dark.
export const windowLayers = `
  vec2 cell=floor(2.0*(vRoomRect.xy+vRoomRect.zw));
  float variant=cell.x+4.*cell.y;
  bool work=variant==9.||variant==10.;
  bool home=variant==1.||variant==5.||variant==6.||variant==7.||variant==15.;
  if((work||home)&&wh.x>.83&&wh.y>.8){
    // Reconstruct a stable origin, independent of viewing angle.
    vec3 origin=vRoomW-vRoomTan*p.x-vec3(0.,p.y,0.);
    float key=rh(floor(origin.xz*3.+.5)+floor(origin.y*3.+.5));
    float reach=t*dz;
    vec2 slope=vec2(dx,dy)/dz;
    float desk=min(D*.57,.62+.29*key);
    if(work&&reach>desk){
      vec2 q=p+slope*desk;
      float count=max(1.,floor(wh.x/1.21));
      float pitch=wh.x/count;
      float u=mod(q.x,pitch)-pitch*.5;
      float v=q.y-.13;
      float x=u+.25*(key-.5);
      vec3 paint=vec3(-1.);
      if(abs(u)<pitch*.465&&abs(v)<.027)paint=vec3(.46,.37,.26);
      if(v<-.027&&abs(abs(u)-pitch*.41)<.023)paint=vec3(.10);
      if(abs(x)<.033&&v>.02&&v<.18)paint=vec3(.041);
      if(abs(x)<.272&&abs(v-.296)<.168){
        paint=vec3(.019,.022,.025);
        if(key>.43&&abs(x)<.254&&abs(v-.296)<.15)
          paint=mix(vec3(.078,.136,.18),vec3(.32,.40,.45),smoothstep(.14,.45,v));
        else if(abs(x)<.096&&abs(v-.296)<.055)paint=vec3(.035);
      }
      if(abs(u+.39)<.072&&v>.026&&v<.146)paint=vec3(.56,.51,.44);
      if(paint.r>=0.){ roomProc=1.;roomCol=paint;roomShade=.87; }
    }
    // Fabric and blind tracks sit much closer to the pane than the desk.
    if(reach>.105){
      vec2 q=p+slope*.105;
      if(work){
        float drop=wh.y*(.06+.42*key);
        float topGap=wh.y-q.y;
        if(topGap<drop){
          float band=fract(topGap/.038);
          float slat=mix(.76,.51+.49*band,1.-smoothstep(.009,.028,roomPixel));
          roomCol=vec3(.56,.56,.52)*slat;
          if(topGap>drop-.026||abs(abs(q.x-wh.x*.5)-wh.x*.38)<.007)roomCol*=.54;
          roomProc=1.; roomShade=.93;
        }
      }else{
        float side=min(q.x,wh.x-q.x);
        float hem=wh.x*(.08+.24*key)*(.82+.24*abs(q.y/wh.y-.46));
        if(side<hem){
          float fold=sin(side*60.+q.y*.7);
          roomCol=mix(vec3(.42,.38,.32),vec3(.26,.32,.34),key)*(.78+.21*fold);
          roomProc=1.;roomShade=.96;
        }
      }
    }
  }
`;
