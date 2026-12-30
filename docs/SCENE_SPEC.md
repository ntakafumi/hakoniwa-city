# Scene spec (hakoniwa-scene-v2)

**English** | [日本語](SCENE_SPEC.ja.md)

The scene spec is the JSON blueprint of a town. Save it with **Scene JSON** and load it with **Open JSON**.
It stores the *decisions* — each building's type, each road's kind — as text, so people and AI agents can edit it.

## Coordinates

- The centre of the square is the origin. Units are metres. **x points east, z points south** (north is negative z). Height is y.
- From latitude and longitude, where `center` is `[lat0, lon0]`:

```
x =  (lon - lon0) × 111320 × cos(lat0)
z = -(lat - lat0) × 111320
```

## Top level

| Field | Meaning |
|---|---|
| `format` | Always `"hakoniwa-scene-v2"` |
| `name`, `center`, `size` | Place name, centre as `[latitude, longitude]` (`null` if fictional), side length in metres |
| `credits` | Sources as `[{ text, link }]`. Shown in the view, recordings and GLB |
| `preset` | Name of the preset used when the scene was made |
| `terrain` | Elevation grid: `count` (points per side) and `heights` (row by row, west→east, north→south; height above the lowest point) |
| `horizon` | Optional. The real skyline round the town: `step` (degrees between samples) and `tan` (tangent of the land's angle above the horizon, clockwise from north). Drawn as distant mountains. Fetched for places in Japan from GSI elevation tiles |
| `roads`, `water`, `streams`, `areas`, `buildings` | See below |
| `viaducts` | Elevated railway: a list of `{ points, width }`. Long stretches of track that the map marks as bridges go here instead of into `roads`. Nothing is painted on the ground under them; the builder raises a deck on piers and roads pass underneath. Tracks on the ground are roads of kind `rail` |
| `trees` | Trees found on the map, `[[x, z], ...]` |
| `pois` | Shops, temples and other points, `[{ x, z, class }]`. Reference information used to decide building types |
| `extras` | Things added by hand or by an AI agent (see below) |

## roads

| Field | Meaning |
|---|---|
| `points` | Centre line, `[[x, z], ...]` |
| `kind` | `arterial`, `street`, `lane`, `alley`, `promenade` (pedestrian street), `footpath`, `steps` |
| `width`, `sidewalk` | Carriageway width and the sidewalk width on each side (m) |
| `bridge` | `true` if the map marks this stretch as a bridge. Bridges are also built automatically wherever a road crosses water |

## water / streams / areas

- `water`: water polygons. `rings` (outer ring and holes) and `kind`.
- `streams`: narrow watercourses with no polygon. `points` and `width`.
- `areas`: ground cover. `rings` and `kind` (`grass`, `wood`, `sand`, `plaza`, `cemetery`, `play`, `farm`).

## buildings

| Field | Meaning |
|---|---|
| `rings` | Footprint. The first ring is the outline; later rings are holes such as courtyards |
| `kind` | Type; a name from the preset's `kinds` (`house`, `townhouse`, `shop`, `apartment`, `office`, `tower`, `public`, `warehouse`, `temple`, `shrine`, `shed`) |
| `height`, `levels` | Height in metres and number of floors |
| `known` | `true` if the height came from the map; `false` means it is an estimate, not a measurement |
| `heightMethod`, `heightEstimate` | Optional estimate provenance. `neighbor-plateau-median-cap5m` means at least three distinct, similarly sized, same-kind PLATEAU buildings within 200 m supply a median; the change from the preset height is capped at 5 m. `heightEstimate` records the number of reference buildings, maximum distance and median. Heights with source evidence or explicit storeys are never overwritten. |
| `seed` | Random seed for colours and decoration. The same seed always gives the same look |
| `road` | Index into `roads` of the road the building faces. The entrance and sign go on that side |
| `tags` | Hints taken from nearby points of interest (`shop`, `worship`, `lodging`, `public`) |
| `style` | **Overrides.** See below |

### style (change the look of one building)

| Field | Example | Meaning |
|---|---|---|
| `kind` | `"temple"` | Use another type |
| `wall`, `roof` | `"#8a2f2a"` | Wall and roof colour |
| `roofShape` | `"flat"`, `"gable"`, `"hip"`, `"street-gable"`, `"inset"` | Roof shape. Gable and hip roofs are only placed on roughly rectangular buildings |
| `height` | `28` | Height (m) |
| `sign` | `"Museum"` | Text on the front sign |
| `awning` | `"#2f5d86"` | Awning colour |
| `hide` | `true` | Do not draw this building (when replacing it through `extras.models`). Collision stays |

## extras

```json
"extras": {
  "props": [
    { "type": "torii", "x": 12, "z": -40, "rot": 90 },
    { "type": "tree", "species": "sakura", "x": 20, "z": -38, "scale": 1.3 },
    { "type": "vending", "x": -5, "z": 14, "rot": 180 },
    { "type": "box", "x": 0, "z": 0, "size": [2, 1, 2], "color": "#c0392b", "name": "marker" }
  ],
  "models": [
    { "name": "Landmark", "url": "models/landmark.glb", "x": 30, "z": 20, "rot": 0, "scale": 1 }
  ],
  "notes": "What was changed and why"
}
```

- `rot` is in degrees, counter-clockwise seen from above.
- `species` is a name from the preset's `trees.species`.
- GLB files in `models` use Y up, 1 unit = 1 m, and the origin at the centre of the base. Give `y` to set the height explicitly (the ground is used otherwise).

## Do not change

The order of `buildings` and their `rings`, the `points` of `roads`, `water` and `terrain` are the basis of the terrain and of collision.
To change only how things look, use `style` and `extras`.


## Recorded road width (diagnostics only)
Optional `scene.roadWidthEvidence` records explicit OSM width tags matched against complete local road centerlines, direction and ground layer. The observed width is not field-verified and never changes rendered width, vehicle lanes, collisions or vegetation. Records contain the OSM way/source, retrieval date, maximum centerline discrepancy and coverage; `centerlineKey` guards stale metadata. Spatial queries expose `fields.observedWidth` separately from `fields.width`; simulation exports expose the observations separately. Only unambiguous matches are included. Absence of a record does not imply absence of a real-world measurement.
