// Keep the existing footprint and collision radius. All dimensions in metres.
export function chilledCase(box,panes,P,e,t,out,base,half,seed){
  const part=(key,x,y,z,w,h,d)=>box(key,t+x,out+z,base+y,w,h,d);
  const metal='c|#989e9e',rim='c|#caceca',rubber='c|#343a3c';
  part(rubber,0,.059,0,half-.03,.059,.263);
  part('c|#dadbd6',0,.427,0,half,.315,.29);
  part('c|#8c3831',0,.594,.293,half,.022,.004);
  part(metal,0,.161,.295,half,.038,.008);
  part(rubber,0,.315,.292,half*.73,.079,.004);
  for(let i=0;i<6;i++)part(metal,0,.251+i*.026,.298,half*.73,.005,.006);
  part(rim,0,.748,0,half,.028,.304);
  part('c|#a1a6a2',0,.97,-.274,half,.202,.018);
  part(metal,0,1.175,0,half,.018,.302);
  part('caseLight|#fff4da|1.32',0,1.147,.21,half-.034,.009,.019);
  for(const sign of [-1,1]){
    for(const side of [-.27,.284])part(metal,sign*(half-.012),.977,side,.012,.202,.013);
    const x=t+sign*(half-.006);
    panes.quad(P(x,out-.25,base+.775),P(x,out+.268,base+.775),P(x,out+.268,base+1.15),P(x,out-.25,base+1.15),[0,0,1,1],[sign*e.dx,0,sign*e.dz]);
  }
  panes.quad(P(t-half,out+.294,base+.775),P(t+half,out+.294,base+.775),P(t+half,out+.294,base+1.15),P(t-half,out+.294,base+1.15),[0,0,1,1],[e.nx,0,e.nz]);
  const n=half>.42?3:2,step=(half*2-.062)/n;
  for(let row=0;row<2;row++){
    const y=.79+row*.131,z=.134-row*.247;
    if(row)part(metal,0,y-.081,z,half-.024,.064,.112);
    for(let i=0;i<n;i++){
      const x=(i-(n-1)*.5)*step,pick=(seed+i+row*2)%4;
      part('c|#eeeae1',x,y,z,step*.47,.012,.109);
      const meat=['#bf5844','#aa3a35','#d37d6f','#bd6452'][pick];
      for(let j=0;j<4;j++){
        const u=x+(j-1.5)*step*.205;
        part('c|'+meat,u,y+.037,z,step*.103,.022,.082+.004*((j+pick)%3));
        part('c|#edd0b4',u,y+.059,z+.032-.014*j,step*.097,.002,.005);
      }
      part('c|#faf3df',x,y+.032,z+.109,.048,.026,.002);
      part('c|#953734',x,y+.045,z+.112,.045,.004,.001);
    }
  }
}
