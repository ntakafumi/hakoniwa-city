// Country codes are observations from the selected search result. A timezone
// suggestion is used only for styling old files, never stored as an observation.
import { suggestZone } from './solar.js';

export function countryCode(value) {
  return typeof value==='string' && /^[a-z]{2}$/i.test(value) ? value.toLowerCase() : null;
}

export function selectedPlace(candidate,lat,lon) {
  return candidate && candidate.lat===lat && candidate.lon===lon ? candidate : null;
}

export function japaneseDetails(scene,preset) {
  // A custom theme (including the Kyoto and storybook presets) is an explicit choice.
  if (preset.localDetails === 'neutral') return false;
  if (preset.localDetails === 'japan' || preset.name!=='japan-city') return true;
  const country=countryCode(scene.countryCode);
  if (country) return country==='jp';
  return !scene.center || suggestZone(scene.center)==='Asia/Tokyo';
}

export function streetProps(scene,preset) {
  if (japaneseDetails(scene,preset)) return preset.props;
  // Only suppress inferred props. Mapped utilities, tracks and lights are separate.
  return {...preset.props,utilityPole:null,lanternLine:null,stopSign:null,curveMirror:null,guardrail:null};
}

// Rendering defaults for unsurveyed low-rise envelopes only. Zone hints
// describe broad stylistic families, never assign a country to a feature.
export function localHousing(scene,preset){
  if(preset.name!=='japan-city'||!preset.architecturalDetail||japaneseDetails(scene,preset))return null;
  const cc=countryCode(scene.countryCode);
  const zone=suggestZone(scene.center,cc);
  const warm=cc?cc==='tw':zone==='Asia/Taipei';
  const island=cc?cc==='gb':zone==='Europe/London';
  const west=cc?cc==='fr':zone==='Europe/Paris'||zone==='Europe/Monaco';
  const pacific=zone==='America/Los_Angeles'&&(!cc||cc==='us');
  if(!warm&&!west&&!island&&!pacific)return null;
  const profile=warm?{
    walls:['#cdc4b2','#b7bbb1','#a89283','#d0cec3'],roofs:['#93968d','#899896','#a29b90'],
    roof:['flat','flat','flat','gable'],roofTexture:'metal',pitch:.19,eave:.21,bay:2.65,finish:['tile','plaster','tile','panel']
  }:island?{
    walls:['#9f6951','#a47a65','#c6b8a0','#cfc7b8'],roofs:['#474950','#59565a','#66534c'],
    roof:['gable','gable','hip'],roofTexture:'slate',pitch:.65,eave:.16,bay:2.55,finish:['plaster','plaster','tile']
  }:west?{
    walls:['#d9bf9f','#c9ab8a','#decbb2','#c0af9e'],roofs:['#ad6950','#8c5140','#98614c'],
    roof:['hip','gable','hip'],roofTexture:'slate',pitch:.39,eave:.29,bay:2.85,finish:['plaster']
  }:{
    walls:['#adbab8','#8f9d95','#cfbfaa','#9babb7'],roofs:['#54575b','#5a554e','#505958'],
    roof:['gable','gable','hip'],roofTexture:'slate',pitch:.58,eave:.53,bay:3.3,finish:['siding','siding','panel']
  };
  return {...preset.kinds.house,...profile};
}
