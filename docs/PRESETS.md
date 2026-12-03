# Writing presets

**English** | [日本語](PRESETS.ja.md)

A preset is a JSON file holding the rules for how a town looks. `presets/japan-city.json` is the base and contains every field.

## Make a new preset

Name a base with `"extends"` and write only what you want to change.

```json
{
  "name": "seaside",
  "label": "Seaside town",
  "extends": "japan-city",
  "ground": { "lot": "#e2d6b8", "sand": "#eadfbe" },
  "kinds": { "house": { "walls": ["#f4f1e8", "#dfe9ee"], "roofs": ["#3f6f8f", "#b6553f"] } }
}
```

- Objects are merged field by field. **Arrays are replaced whole.**
- Save it as `presets/<name>.json`. To list it in the app, add the name to `PRESETS` in `src/app.js` and, if you want a translated label, add `'preset.<name>'` to `src/i18n.js`.

## Fields

| Field | Meaning |
|---|---|
| `mood` | Sky (`skyTop`, `skyHorizon`), fog (`fog`, `fogDensity`), sun (`sunColor`, `sunIntensity`, `sunDirection` = [east, up, south]), ambient light, number of clouds `backdrop: true` shows a hazy ring of distant hills and rooftops outside the town (off by default; the page also has a checkbox for it, and it fades out by itself when the camera rises above the roofs). `backdrop: false` leaves it out entirely |
| `ground` | Colours of ground and roads: `lot`, `grass`, `wood`, `asphalt`, `sidewalk`, `paving` (stone paving), `line` (white lines) and so on |
| `roadClass` | Maps the map's road classes to road kinds. Railways map to the kind `rail`, which gets ballast, sleepers, rails, overhead wires, level crossings, station platforms and a train. Long stretches marked as bridges become viaducts. `props.railway` sets `poleSpacing`, `crossingRoads` (road kinds that get a level crossing), `viaductHeight` (default 6.4 m) and `trains` (how many run; default 2, or 3 where four or more tracks exist) |
| `roads` | Per road kind: `width`, `sidewalk`, centre line (`center`: `"yellow"`, `"dashed"`, `""`), edge lines (`edgeLine`), crossings (`zebra`), surface (`surface`: `"asphalt"`, `"paving"`, `"footpath"`, `"steps"`) |
| `water` | Water colour, opacity, depth, and the width of line-only streams |
| `areaClass`, `zoneClass`, `poiGroups` | Map the map's classes to ground cover, land-use zones and groups of shops and facilities |
| `classify` | Rules that pick each building's type. **Checked from the top; the first match wins** |
| `kinds` | Look of each building type (see below) |
| `signs` | `script`: `"invented"` (default; signs are written in an unreadable made-up script, so nothing breaks the mood) or `"text"` (readable). Sign texts (`texts`), colour pairs (`colors` = [background, text]) and awning colours (`awnings`) |
| `trees` | Species (`species`; each has `trunk`, `leaves`, `height` and a `shape`: `round`, `vase`, `dome`, `column`, `pads` (pine), `weep` (willow), `cone`, `bush`, `pot`), density per ground cover (trees per m²) and mix, street trees, riverside trees |
| `props` | Utility poles, street lamps, traffic lights, stop signs, curve mirrors, guardrails, vending machines. Parked cars are off by default (set `props.cars.enabled` to `true` to place them). Garden walls, hedges and fences in front of houses come from `props.lotEdge` (`roads`, `kinds`, `styles`: `block`, `hedge`, `fence`, `wood`); remove it to leave lots open |

### Conditions in `classify` (`when`)

| Condition | Meaning |
|---|---|
| `poi` | A shop or facility of that group is nearby (a name from `poiGroups`) |
| `poiSubclass` | Finer type of the facility (e.g. `"shinto"`) |
| `zone` | Land-use zone (`residential`, `commercial`, `industrial`, `public`) |
| `road` + `maxRoadDist` | Faces a road of that kind within that distance (m) |
| `minHeight`, `maxHeight` | Height range (m), when the map has a height |
| `minArea`, `maxArea` | Footprint area (m²) |
| `maxWidth`, `minAspect` | Length of the short side (m); elongation (long side ÷ short side) |

A rule with no `when` always matches, so put it last.

### Fields in `kinds`

| Field | Meaning |
|---|---|
| `levels` | Range of floors `[min, max]` used when the map has no height |
| `floor`, `ground` | Height of upper floors and of the ground floor (m) |
| `roof` | Candidate roof shapes: `flat`, `gable`, `hip`, `street-gable` (ridge parallel to the street). Repeat a name to make it more likely |
| `pitch`, `eave`, `parapet` | Roof pitch, eave overhang, rooftop parapet height (m) |
| `facade`, `bay` | Facade drawing style (`house`, `townhouse`, `shop`, `apartment`, `office`, `tower`, `public`, `warehouse`, `temple`, `shrine`, `shed`) and width of one bay (m) |
| `walls`, `roofs`, `roofTexture` | Wall colours, roof colours, roof pattern (`kawara` tiles, `metal`, `flat`) |
| `awning`, `sign`, `sideSign`, `lantern`, `planters`, `bikes` | Chance (0–1) of an awning, sign, projecting sign, paper lantern, potted plants, parked bicycle |
| `balcony`, `rooftop`, `pent`, `podium`, `torii` | Balconies, rooftop equipment, ground-floor pent roof, podium height, shrine gate |

## Time, weather and season

A preset describes **a clear spring day**. Morning, evening and night, rain and snow, summer, autumn and winter are derived from it by `src/atmosphere.js`, so you do not need to write them for each preset.
