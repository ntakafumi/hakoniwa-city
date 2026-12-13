// Relative spill on the pavement. No additional Three.js lights or shadow passes.
const profiles=new Map();
function register(keys,tint,level,depth){
  const profile=Object.freeze({tint,level,depth});
  for(const k of keys)profiles.set(k,profile);
}
register(['convenience','supermarket','pharmacy','chemist'],'225,238,255',1.2,1.1);
register(['clinic','dentist','bank','estate_agent','post_office'],'207,225,255',.88,.94);
register(['cafe','bakery','confectionery','tea'],'255,186,116',.91,.84);
register(['restaurant','sushi','udon','soba','ramen','noodle','noodles'],'255,157,78',1,.93);
register(['bar','pub','wine'],'255,136,61',.62,.72);
export function shopLight(trade){return profiles.get(trade);}
