// The public API of HakoniwaCity.
//  get the map         fetchRaw / geocode
//  make the blueprint  buildScene (raw data + preset → scene spec)
//  build the 3D        buildWorld (scene spec + preset → three.js objects)
//  play                createGame (walk, run, jump, camera, recording, GLB export)
//  landmarks           registerLandmarks / registerBuilder (add hand-built symbols: see landmarks.js)
export { geocode, fetchRaw, fetchMap, fetchTerrain } from './fetch.js';
export { buildScene, sceneSummary, SCENE_FORMAT } from './spec.js';
export { buildSurface, WALK_POLICIES, C as SURFACE } from './surface.js';
export { buildWorld, disposeWorld } from './world.js';
export { registerLandmarks, registerBuilder, listLandmarks } from './landmarks.js';
export { beam as landmarkBeam, drum as landmarkDrum, drawLatticeTower } from './landmark-builders.js';
export { mergePreset } from './merge.js';
export { applyConditions, TIMES, WEATHERS, SEASONS } from './atmosphere.js';
export { createGame } from './play.js';
export {createTownSound} from './soundscape.js';
export { loadPreset, boot, PRESETS } from './app.js';
export { t, setLanguage, getLanguage, LANGUAGES, MESSAGES } from './i18n.js';
export { fontsReady } from './fonts.js';   // await this before buildWorld(): the lettering of the signs (five faces, cut down to the town's own words)
export { TRADES } from './trades.js';

export { moonPosition } from './moon.js';
export { solarPosition, sunForHour, suggestZone, offsetAt, localDateTime, seasonForDate } from './solar.js';
export { localFrame } from './coordinates.js';
export { querySurface } from './spatial.js';

export { spatialReference, transformPair, clockSeconds, AXES } from './geo-reference.js';
export { createSpatialIndex, distanceTo, intersects } from './spatial-index.js';
export { buildingEvidence, buildingKeys } from './feature-evidence.js';
export { readSpatialLayer, layerAt, STUDY_FORMAT } from './spatial-data.js';
export { createStudy, exampleLayer } from './study.js';
