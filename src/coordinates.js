// Preserve the local, approximate scale used by 0.3 terrain samples and landmarks.
// Input order is latitude, longitude. World coordinates are metres east and south.
export const NORTH_METRES_PER_DEGREE = 111132;
export function eastScale(lat) { return 111320 * Math.cos(lat * Math.PI / 180); }

// Older town files used {lat,lon} rather than [lat,lon].
export function normaliseCenter(raw) {
  if (!raw?.center || Array.isArray(raw.center)) return raw;
  const frame=localFrame(raw.center);
  return {...raw,center:frame?[frame.lat,frame.lon]:null};
}

export function localFrame(center) {
  const lat = Array.isArray(center) ? center[0] : center?.lat;
  const lon = Array.isArray(center) ? center[1] : center?.lon ?? center?.lng;
  if (!Number.isFinite(lat) || Math.abs(lat) >= 90 || !Number.isFinite(lon) || Math.abs(lon) > 180) return null;
  const east = eastScale(lat);
  function toLocal(latitude, longitude) {
    if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180) return null;
    let delta = longitude - lon;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    return [delta * east, (lat - latitude) * NORTH_METRES_PER_DEGREE];
  }
  function toLatLon(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    const latitude = lat - z / NORTH_METRES_PER_DEGREE;
    if (Math.abs(latitude) > 90 || Math.abs(x) > 180 * east) return null;
    const l = lon + x / east;
    return [latitude, l > 180 ? l - 360 : l < -180 ? l + 360 : l];
  }
  function bounds(size) {
    if (!Number.isFinite(size) || size <= 0) return null;
    const h = size / 2, nw = toLatLon(-h, -h), se = toLatLon(h, h);
    return nw && se ? { west: nw[1], south: se[0], east: se[1], north: nw[0] } : null;
  }
  return { lat, lon, east, toLocal, toLatLon, bounds };
}
