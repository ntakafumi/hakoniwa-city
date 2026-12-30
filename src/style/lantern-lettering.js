// Independently drawn, Edo-lettering-inspired silhouettes in a 100x100 cell.
// No photographed lettering, scanned artwork, or proprietary font outlines.
// Filled masses, unequal axes, curled brush ends and compact negative spaces
// evoke hand-painted lantern lettering rather than ordinary typeset text.
const strokes={
 '小':[
  'M39 6 Q54 2 61 9 Q60 25 60 43 L62 76 Q63 92 47 95 Q33 97 26 84 Q37 87 43 78 L40 47 Q40 24 39 6Z',
  'M28 21 Q38 29 33 39 Q25 64 12 77 Q3 84 2 72 Q4 55 13 45 Q23 35 28 21Z',
  'M69 22 Q82 31 94 49 Q101 61 95 73 Q89 79 80 68 Q70 54 64 37 Q61 27 69 22Z'],
 '舟':[
  'M33 7 Q46 0 67 8 Q76 12 71 20 Q47 31 23 25 Q17 20 25 15Z',
  'M20 22 Q47 18 73 20 Q87 19 88 30 L88 73 Q90 86 82 95 Q72 99 60 89 L69 79 L69 38 L36 39 Q34 66 23 88 Q16 97 6 89 Q20 70 20 48Z',
  'M4 45 Q17 41 36 43 L87 41 Q102 43 98 55 Q94 61 75 58 L28 60 Q18 66 5 59 Q0 54 4 45Z',
  'M39 27 Q48 26 55 37 L60 43 L47 46 Q39 42 35 35Z',
  'M38 61 Q49 57 57 69 L61 77 L46 80 Q37 76 35 68Z'],
 '町':[
  'M6 11 Q25 5 49 9 Q60 10 61 21 L59 77 Q58 91 49 90 L18 91 Q7 94 6 81 L5 30 Q2 21 6 11Z M19 26 L18 39 L27 40 L27 26Z M37 26 L38 39 L47 40 L47 25Z M19 51 L19 65 L27 65 L27 51Z M37 51 L37 65 L47 65 L47 51Z',
  'M57 9 Q72 8 86 10 Q101 8 99 21 Q96 29 86 27 L87 73 Q89 90 79 95 Q66 99 59 85 Q68 84 70 76 L70 29 Q62 33 54 26 Q52 16 57 9Z'],
 '雷':[
  'M12 3 Q40 1 71 4 Q87 4 90 14 Q87 23 73 21 L60 20 L60 29 L89 27 Q100 29 98 40 L94 55 Q90 64 79 57 L80 43 L61 42 L61 59 Q54 65 43 61 L42 43 L22 43 L21 57 Q8 64 4 53 L4 36 Q6 29 18 29 L41 29 L41 20 L17 23 Q5 20 12 3Z',
  'M25 45 Q35 43 38 49 L39 55 L25 55Z M66 45 L77 45 L76 54 L65 54Z',
  'M14 65 Q37 59 62 64 L86 63 Q92 66 91 76 L90 91 Q86 98 73 95 L25 97 Q11 96 11 83Z M28 74 L28 80 L43 81 L43 74Z M56 74 L56 81 L73 80 L72 73Z M28 85 L29 90 L43 89 L43 85Z M56 85 L56 90 L72 90 L73 85Z'],
 '門':[
  'M8 5 Q28 0 48 6 L49 51 Q42 57 33 54 L28 54 L28 92 Q22 100 8 94 L4 43 Q3 21 8 5Z M20 18 L32 18 L32 28 L20 28Z M20 36 L32 36 L32 44 L20 44Z',
  'M51 6 Q73 0 92 5 Q99 9 98 24 L96 84 Q95 97 82 96 Q73 95 69 86 L77 82 L77 54 Q64 57 52 53 L51 6Z M66 18 L82 18 L81 28 L66 28Z M66 36 L81 36 L81 44 L66 44Z'],
 '志':[
  'M12 14 Q35 11 42 14 L40 4 Q50 0 63 6 L61 14 L84 11 Q96 16 88 25 L61 25 L60 36 L76 35 Q91 38 85 47 L15 50 Q5 47 11 37 L41 37 L41 26 L15 29 Q2 26 12 14Z',
  'M27 57 Q38 56 39 65 Q33 78 45 82 Q60 88 73 77 Q84 73 88 87 Q82 100 57 98 Q28 97 25 83 Q18 69 27 57Z',
  'M9 60 Q20 54 23 66 Q21 82 12 89 Q0 87 4 76Z',
  'M45 54 Q58 53 65 66 Q69 76 59 78 L47 69Z',
  'M77 57 Q96 63 98 77 Q94 84 84 78Z'],
 'ん':[
  'M39 5 Q53 1 62 11 Q46 34 36 54 Q48 45 60 52 Q72 62 67 74 Q62 88 78 85 Q91 78 96 61 Q104 78 96 90 Q68 105 54 87 Q47 79 53 66 Q43 62 34 76 L18 94 Q5 96 3 86 Q26 42 39 5Z'],
 '橋':[
  'M20 4 Q34 4 38 12 L36 30 L48 28 Q54 33 49 42 L36 44 Q41 51 48 57 L42 71 L36 65 L36 94 Q27 100 17 92 L18 65 Q12 77 5 79 Q0 69 7 58 L17 44 L5 45 Q1 37 7 31 L20 30Z',
  'M59 8 Q75 2 89 7 Q98 12 93 20 L82 24 L83 29 L95 30 Q103 37 95 43 L84 41 Q89 49 98 54 L94 65 L85 59 L59 59 L48 64 L43 54 Q56 48 61 40 L49 41 Q43 33 51 29 L62 29 L64 22 L49 23Z M66 47 L78 47 L79 54 L65 54Z',
  'M50 66 Q70 62 93 66 L95 89 Q94 98 81 96 L77 84 L77 80 L64 80 L64 95 L51 96 Q45 89 47 77Z M64 70 L78 70 L78 76 L64 76Z'],
 '風':[
  'M11 7 Q41 2 72 6 Q89 6 90 21 L88 68 Q87 84 95 76 Q102 78 99 91 Q94 102 81 94 Q68 86 68 70 L71 26 L29 27 Q28 60 15 86 Q6 98 1 87 Q12 61 12 37Z',
  'M32 31 Q48 27 63 29 L65 44 L65 66 L55 65 L54 75 L64 73 L67 85 Q48 93 25 90 Q20 84 25 76 L39 76 L39 65 L30 65Z M43 42 L51 40 L51 53 L43 53Z'],
 '神':[
  'M15 3 Q27 0 34 8 L34 21 Q25 27 16 21Z',
  'M4 30 Q20 25 39 26 Q48 29 41 44 L34 55 L43 65 L38 76 L29 68 L29 93 Q19 100 11 92 L13 64 L3 69 Q0 57 10 45 L17 41 L5 43Z',
  'M48 13 Q62 10 72 10 L71 4 Q82 0 89 7 L89 12 L97 14 L96 70 L87 74 L87 95 Q77 100 68 92 L68 74 L47 74Z M59 26 L59 38 L69 38 L69 25Z M80 25 L80 38 L87 38 L87 25Z M59 49 L59 61 L69 61 L69 49Z M80 49 L80 61 L87 61 L87 49Z']
};
export const lanternGlyphs=Object.freeze(Object.keys(strokes));
export function paintLanternInscription(ctx,text,u,W,H){
 const chars=[...text];if(!chars.length)return;
 const broad=chars.length<=3, top=.075*H, span=.85*H, width=W*(broad?.278:.255);
 const weights=text==='小舟町'?[.84,1.08,1.08]:text==='志ん橋'?[1.05,.83,1.12]:chars.map(()=>1);
 let y=top;
 for(let i=0;i<chars.length;i++){
   const ch=chars[i],h=span*weights[i]/chars.length,paths=strokes[ch],w=width*(i%2===0?1:.965),x=W*u-w*.5+(i%2===0?-1:2);
   ctx.save();ctx.translate(x,y);ctx.scale(w/100,h/100);
   ctx.lineJoin='round';ctx.lineCap='round';
   if(paths){
     ctx.strokeStyle='#e4ddd0';ctx.lineWidth=2.6;
     for(const d of paths){const p=new Path2D(d);ctx.stroke(p);}
     ctx.fillStyle='#1a1715';
     for(const d of paths){const p=new Path2D(d);ctx.fill(p,'evenodd');}
   }else{
     ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='800 90px "HK Brush","Hiragino Mincho ProN","Yu Mincho",serif';
     ctx.strokeStyle='#e4ddd0';ctx.lineWidth=7;ctx.strokeText(ch,50,50,94);
     ctx.strokeStyle='#1a1715';ctx.lineWidth=3;ctx.strokeText(ch,50,50,94);ctx.fillStyle='#1a1715';ctx.fillText(ch,50,50,94);
   }
   ctx.restore();y+=h;
 }
}
