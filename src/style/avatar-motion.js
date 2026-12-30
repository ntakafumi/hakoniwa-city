// Prefer the original clip names. For DCC exports with a rig prefix,
// inspect the action name rather than assuming an order or a skeleton.
const aliases={
  idle:/\b(?:idle|standing|rest|breathing)\b|待機|立ち姿/i,
  walk:/\b(?:walk|walking|locomotion walk)\b|歩行|歩き|歩く/i,
  run:/\b(?:run|running|sprint|sprinting|jog|jogging)\b|走行|走る|走り|ダッシュ/i,
  jump:/\b(?:jump|jumping|leap|hop)\b|ジャンプ|跳躍/i
};
export function namedMotion(clips,state){
  const names=clips.map(c=>(c.name||'').normalize('NFKC').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[^\p{L}]+/gu,' '));
  const match=pattern=>clips.find((_,i)=>pattern.test(names[i]) && !/\b(?:backwards?|strafe|turn|death|crouch)\b/i.test(names[i]));
  return match(aliases[state]) || (state==='walk'?match(/\bjogg?(?:ing)?\b/i):undefined);
}

// Metres between successive foot strikes of the built-in walker. GLB clips
// with their own timing are handled by the animation mixer instead.
export function stepLength(run) {
  return run ? Math.PI * .07 * 10 : Math.PI * .11 * 4.6;
}

// Retain the source's actual attribution in both photos and recordings.
// Never pass an asset-supplied URL to a loader or the DOM.
export function motionCredits(extras) {
  const text = value => typeof value === 'string' ? value.trim().replace(/\s+/g,' ') : '';
  const license = text(extras?.motion_license);
  if (!license) return [];
  const author = text(extras.motion_credit) || text(extras.motion_attribution) ||
    text(extras.credit) || 'Character motion';
  const url = text(extras.motion_license_url);
  const adaptation = extras.takanyan === 'HD-03' ? 'Adapted for the Takanyan rig' : '';
  return [author, [adaptation,license,/^https?:\/\/\S+$/i.test(url) ? url : ''].filter(Boolean).join(' · ')];
}
