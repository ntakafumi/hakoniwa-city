# Spatial queries in the 0.4.0 development branch

Import from the source entry point. These calls work with a built scene and
surface, without a GPU or a network connection.

```js
import { localFrame, querySurface } from './src/index.js';

const frame = localFrame(world.scene.center);
if (frame) {
  const location = frame.toLatLon(10, -20); // 10 m east and 20 m north
  if (location) console.log(querySurface(world, ...location));
}
```

The origin accepts [latitude, longitude] or {lat, lon} (lng is an alias).
The geographic arguments are decimal degrees, latitude first. Swap the two
numbers when reading a GeoJSON position. The local axes use metres, with
positive x east, z south and y up. The local approximation uses 111132 m per
degree north and 111320 times the cosine of the origin latitude east.
Use this for local scene alignment. This approximation does not guarantee
survey accuracy or transform arbitrary coordinate reference systems.

- frame.toLocal(lat, lon) returns [x, z]. frame.toLatLon(x, z) returns [lat, lon].
- frame.bounds(size) returns west, south, east and north for a square in metres.
  At the antimeridian west may exceed east. This does not enable cross-dateline tile downloads.
- querySurface(world, lat, lon) returns x, z, groundY, kind and source.
  The origin must be available. Outside the scene the result is null.
  West and north are included, east and south excluded.
- groundY is the modelled local ground, distinct from absolute elevation,
  bridge decks and roof height. The kind comes from the surface grid.
  The source is generated-surface even when the input map includes surveyed data.
- A missing, invalid or polar origin gives a null frame. Fictional towns
  without a geographic origin remain playable.
