// A small, original model of a seated guardian. The two coats are not
// mirror duplicates. Their heads turn slightly toward the stair opening.
const alloy='course|statuary',light='c|#839281',deep='c|#3c5148',black='c|#1c2624';
export function bronzePair(f){
  const {detailed,face,rod}=f;
  for(const side of [-1,1]){
    const origin=side*5.087;
    const at=(x,z,h)=>[origin+x*side,16.14+z,2.537+h];
    const mould=(k,rows,N=8)=>{
      const n=detailed?N:6;
      let ring;
      for(const [y,x,z,w,d,lobe=0] of rows){
        const points=[];
        for(let i=0;i<n;i++){
          const a=-side*i*2*Math.PI/n;
          const r=i%2?1:1+lobe;
          points.push(at(x+Math.cos(a)*w*r,z+Math.sin(a)*d*r,y));
        }
        if(ring)for(let i=0;i<n;i++){
          const next=(i+1)%n;
          face(k,ring[i],ring[next],points[next],points[i],[i/n,0,(i+1)/n,.86]);
        }
        ring=points;
      }
    };
    // Feet, haunches, chest and forelegs are shaped in separate sections.
    mould(alloy,[[-.015,0,-.28,.41,.67],[.11,0,-.24,.47,.79],[.42,0,-.32,.49,.81],
      [.72,0,-.2,.41,.66],[.98,0,.004,.339,.56],[1.28,0,.201,.399,.465],
      [1.49,-.018,.266,.29,.29],[1.56,0,.238,.013,.019]],12);
    for(const s of [-1,1]){
      mould(alloy,[[0,s*.23,.635,.19,.22],[.103,s*.231,.724,.194,.257],
        [.197,s*.221,.622,.147,.187],[.556,s*.213,.56,.112,.137],
        [1.052,s*.244,.416,.149,.188],[1.294,s*.244,.285,.13,.096]]);
      mould(alloy,[[.002,s*.297,-.252,.198,.475],[.204,s*.35,-.231,.216,.486],
        [.434,s*.361,-.339,.217,.442],[.743,s*.306,-.391,.192,.302],[.857,s*.29,-.43,.02,.025]]);
      if(!detailed)continue;
      for(const t of [-1,0,1]){
        const x=s*.235+.106*t;
        mould(alloy,[[.004,x,.902,.074,.119],[.082,x,.922,.071,.118],[.142,x,.891,.063,.096],[.154,x,.847,.03,.02]],6);
      }
      rod(deep,at(.26*s,.716,.31),at(.305*s,.637,.977),.045);
    }
    // Broken silhouette of the mane, brow ridge and two short rounded ears.
    const turn=side>0?-.077:-.054;
    mould(alloy,[[.785,0,.57,.057,.138],[1.008,0,.391,.33,.325,.079],
      [1.22,.015,.377,.433,.411,.156],[1.47,.014,.342,.449,.412,.159],
      [1.71,-.008,.328,.493,.39,.061],[1.867,turn,.362,.43,.34,.114],
      [1.994,turn,.4,.246,.221,.078],[2.02,turn,.4,.036,.024]],detailed?20:8);
    mould(alloy,[[1.248,turn,.714,.074,.09],[1.332,turn,.704,.173,.182],
      [1.498,turn,.626,.283,.268],[1.72,turn,.641,.285,.23],
      [1.855,turn,.567,.219,.167],[1.908,turn,.446,.028,.055]],12);
    for(const s of [-1,1]){
      mould(alloy,[[1.73,turn+s*.313,.44,.079,.075],[1.88,turn+s*.364,.45,.084,.075],
        [1.958,turn+s*.349,.45,.024,.019]],7);
      if(!detailed)continue;
      mould(alloy,[[1.361,turn+s*.078,.877,.065,.072],[1.407,turn+s*.096,.891,.114,.118],
        [1.514,turn+s*.086,.874,.11,.112],[1.549,turn+s*.061,.855,.029,.063]],8);
      rod(deep,at(turn+s*.078,.883,1.624),at(turn+s*.216,.836,1.667),.052);
      rod(light,at(turn+s*.068,.88,1.681),at(turn+s*.225,.829,1.721),.046);
      rod(black,at(turn+s*.133,.891,1.65),at(turn+s*.146,.894,1.657),.038);
      for(let j=0;j<7;j++){
        const t=j/6,a=t*1.5,x=turn+s*(.16+Math.sin(a)*.32),y=1.711+.203*Math.cos(a),q=.649-.203*t;
        mould(alloy,[[y-.323,x+s*.059,q,.012,.011],
          [y-.162,x+s*.072,q+.017,.077,.099],[y-.061,x,q+.05,.096,.113],
          [y+.018,x-s*.061,q+.021,.075,.072],[y+.046,x-s*.099,q-.018,.023,.02]],6);
      }
      for(let i=0;i<5;i++){
        const z=.67-i*.121,y=1.056+(i%3)*.086,x=s*(.29+i*.044);
        mould(i%2?deep:alloy,[[y,x*.86,z-.03,.02,.014],[y+.203,x+.032*s,z,.097,.086],
          [y+.388,x,z+.08,.075,.098],[y+.576,x*.793,z+.04,.061,.041]],6);
      }
    }
    mould(black,[[1.441,turn,.944,.031,.03],[1.536,turn,.964,.119,.086],[1.581,turn,.895,.066,.065]],8);
    rod(deep,at(turn-.133,.95,1.358),at(turn+.133,.949,1.358),.034);
    const tail=[[.028,-.928,.434],[.268,-1.089,.209],[.513,-1.008,.112],[.59,-.73,.105],[.59,-.02,.079],[.507,.168,.092]];
    for(let i=1;i<tail.length;i++)rod(alloy,at(...tail[i-1]),at(...tail[i]),i===tail.length-1?.153:.096);
  }
}

