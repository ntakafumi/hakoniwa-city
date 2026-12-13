# Export for simulations — `hakoniwa-sim-v1`

`world.exportSim()` (or the **Export for simulation** button) returns `{ json, grid }`: the town as plain data, for a program that moves people and
cars through it without three.js or a browser. The button saves `<name>.sim.json` and `<name>.sim.grid.bin`.

Units: metres, seconds, metres a second. Directions are unit vectors `[dx, dz]`. Axes: **x east, z south, y up**; the origin is the middle of the town.
Every item carries `src`: `osm` (it was on the map), `rule` (filled in by a rule), `user` (given by the user or the preset).
The same input gives the same file and the same ids.

| Key | What it holds |
|---|---|
| `meta` | name, size, cell, axes, `origin` (lat, lon) and `bbox` (null for a fictional town), `driveSide`, `fingerprint`, credits |
| `surface` | layer 0: one byte a cell (`classes` gives the meaning of each number) at offset 0 of the grid file, then ground heights as float32 on a coarser grid (`step` metres). Row by row from the north-west corner |
| `roads` | `R…`: a piece of road from one junction to the next (`from`, `to`): kind, centre line, width, oneway, lanes and speed (by rule, see `ROAD_RULES` in `src/road-graph.js`), sidewalks, bridge |
| `lanes` | `L<road>.<n>`: one per lane, with its centre line in the direction of travel (`dir` 1 = along the road's centre line, −1 = against), `index` counted from the kerb (left-hand traffic), and `stopLine` where it ends at a junction. On a `shared` road (no centre line) the two directions use the same line |
| `footways` | `F…`: paths, promenades and steps (no cars) |
| `junctions`, `gates` | `J…`: where roads meet: `control` (`signal`, `stop` with `stopRoads` and `priority`, `none`, `deadEnd`, `gate`) and `connections`: which lane leads into which, the turn, the path across, and with a signal the `group` it runs in. `G…`: where a road leaves the town |
| `checks` | lanes from which no way leads out of the town, the count of obstacles standing on a carriageway, doors with something in the way |
| `signals` | `S…`: the timetable itself. With `u = (t + offset) mod cycle`, an approach of group g is green for `u` in `phases[g].green`, yellow in `.yellow`, otherwise red; the walk lamp likewise. `world.signals(t)` gives the same answer (checked) |
| `crosswalks` | `X…`: the two ends, the road crossed, and the signal and group that govern it (null without a signal) |
| `solids` | every fixed obstacle as a circle or a segment, with `type` (tree, pole, lamp, sign, signal_pole, fence, guardrail, wall, hedge, bicycle, vending, bench, planter, parked_car, crossing_post, bridge_rail, other), `low`, `blocksCars` |
| `parkedCars` | the parked cars again, with heading and size |
| `levelCrossings` | `C…`: road, track, deck panels, the rule the gates follow and `closures`: the spans of time they are shut within `horizon` seconds |
| `tracks`, `stations` | `T…`, `ST…` |
| `buildings`, `entrances` | `B…` with footprint, area, height, floors, kind, use; `E…`: a point just outside each door that is drawn (`main` for the front door), with `walkable` false where something stands in the way |
| `pois`, `areas` | places from the map with the building they belong to; parks, squares and other open areas |

Clocks from outside: `world.setSignalClock(t)`, `world.setTrainClock(t)` and `world.setClock(t)` (both). `setTrainClock(null)` gives the clock back.

## What comes from OpenStreetMap itself

When a real place is fetched, OpenStreetMap is asked once (through the Overpass API) for what the map tiles leave out, and the answer is kept in
the saved `raw.json` under `osm`: each road's `lanes`, `lanes:forward`, `lanes:backward`, `maxspeed`, `oneway`, `sidewalk`, `turn:lanes` and name,
and the points for signals, crossings, stop signs, bus stops, station entrances and lifts. Where a road has these, the export uses them
(`src.lanes: "osm"`, `src.speed: "osm"`, `name`, `osmWay`); where it has none, the rule for its kind of road fills in (`"rule"`). `busStops` and
`mapPoints` give the points as they are on the map. If the server cannot be reached the town is built all the same, by the rules alone.
A user's own figures go in the preset under `sim.roads`, by road id: `{ "R12": { "lanesForward": 2, "lanesBackward": 1, "speed": 40 } }` (`src: "user"`).

## Walking: layers, stations, doors (added 2026-12-03)

| | |
|---|---|
| grid file | three parts one after another: ground classes (uint8, n×n), ground heights (float32), **layer 1 classes** (uint8, n×n; 0 = nothing above). `surface.layers[].grid.file` is the name the file was saved under |
| class 8 `platform` | a station platform. Not the town's ground: reached only through the station's `entrances` |
| `decks` | `DK…`: what is built above the ground and can be walked on in the picture, as lines with a height at each point: bridges over water (`over: "water"`), and pedestrian decks, footbridges and their stairs over tracks and roads (`over: "land"`, with `level` and `joins`: which ends run on into another piece). `solids` standing on them have `layer: 1` and `bottom`. `portals`: where a deck goes into a building tall enough to take it — a way in at deck level, drawn as a framed opening |
| `footways[].layer` | 1 for a footway the map marks as a bridge (a deck, a footbridge, its stairs), with `ends` (`layer: 0` where it comes down to the ground, `layer: 1` + `joins` where it runs on into another piece), `overRail`, and `inPlay`: false where the town does not build it yet (its height is then not decided) |
| `footways[].ends[].on`, `.open` | For an end on the ground (`layer: 0`): what it comes down on. `on` is `town` (ground one can walk on that is joined to the rest of the town), `tracks` (a track lies within 8 m on two opposite sides: the strip between the tracks of a station), `platform`, `building` (the deck runs into a building: see `decks[].portals`), another class of ground, or `island` (walkable ground cut off from the town). `open` is true only for `town`: do not put people down at an end that is not open. A deck whose ground ends all come down between tracks or on platforms has `access: "station"` — the bridge between the platforms, for people taking a train. The same `on` and `open` are given for each way in to a station on the ground (`stations[].entrances[]`). `checks.walk.endsNotOpen` and `checks.walk.stationEntrancesNotOpen` list them. |
| `footways[].kind: "concourse"` | the passage through a station from one side of the tracks to the other, added by rule (`src.kind: "rule"`, `drawn: false`) |
| `stations` | one entry per station: `tracks`, `platforms` (one per track), `entrances` (`src: "osm"` the map's own points; `"rule"` with `drawn: true` the gates in the picture, `drawn: false` the nearest public ground on a side that has neither), `building`, `name` (from the map when it gives one) |
| `entrances[].access` | where the way from this door first touches public ground (pavement, road, path, square), `accessPath` the way itself, found by spreading out over ground a person can cross: it goes through the gap in a fence, not the fence. `walkable`: such a way exists within 45 m |
| `buildings[].use`, `floorArea` | use by the places the map puts inside the building first, by the kind of building otherwise (`src.use`); `floorArea` in m² by use. A shed is `storage` |
| `solids[].blocksWalk`, `height`, `low` | `low`: under 1 m (a driver sees over it; a person cannot step over it). `blocksWalk` is false only under 0.25 m |
| `gates[].width`, `sidewalk`, `walkWidth` | the road's width at a way into the town |
| `checks.walk` | can one walk from any part to any other: `components` (pieces of 100 m² and more), `componentsWithoutLayer1`, `largestShare`, `islands` by class with the largest ones' centres, `linksNotInPlay` |
| `checks.buildingsWithAWayIn` | share of buildings with at least one door that has `access` |

Signals: where OpenStreetMap was in hand when the town was built and marks signals in it, those junctions have the signals, in the picture and
in the export alike (`checks.signalsOnMap`); otherwise the rule places them. A town fetched live is first built by rule (the map's answer comes
later); save it and open the saved `raw.json`, or change any setting, and it is rebuilt with the map's signals.

Lanes and junctions, three rules added 2026-12-03: a lane that the turning rule would leave with no way on takes the turn there is
(`connections[].merge: true`); where a road goes no further, or every other road at the junction is one-way towards it, a two-way road is left
by turning back (`turn: "uturn"`); on a piece of road too short to stop before the crossing at its end, the stop line is set back along the lane
(`stopLine.setBack: true`, `stopLine.at` less than the lane's length).

## Changing the town from outside — `world.interventions`

A town is one place seen two ways: the picture, and the state that people, cars and other simulations react to. A change made here changes both
in the same call. What is drawn blocks, and what blocks is drawn.

```js
const I = world.interventions;
I.place({ type: 'barricade', a: [x, z], b: [x, z] });   // also 'cones', 'fence' (height), 'wall' (height, thickness), 'gate' (open)
I.place({ type: 'post', x, z });                        // also 'sign'
I.closeRoad('R12', { for: 'cars' });                    // or { x, z } for the nearest road; for: 'all' shuts the pavements too
I.openRoad('R12');
I.set(id, { open: true });                              // a gate: the leaf slides aside and stops blocking
I.removeSolid(n);                                       // take away a thing the town was built with (n: its id in `solids`)
I.remove(id);  I.clear();                               // undo one change, or all
const saved = I.list();  I.apply(saved);                // the changes as plain data, and replayed
I.onChange(what => { /* re-read world.solids() or export again */ });
```

Every call answers `{ ok: true, id }` or `{ ok: false, reason }`; a call that cannot be done changes nothing and throws nothing.

A change may carry `from` and `to` (seconds): they are kept in the list and written out, for whoever runs the clock. The town itself has no
timetable of changes — a change is there or it is not; the simulation applies and removes it at those times.

| In the export | |
|---|---|
| `interventions` | the list, as `I.list()` gives it. `I.apply()` of the same list on the same town gives the same `meta.fingerprint` |
| `roads[].closed` | `false`, `'cars'` or `'all'`; `lanes[].closed` likewise true or false |
| `solids[]` | placed things are solids of type `user_barricade`, `user_fence`… with `intervention: "U3"`; a removed thing is no longer listed |

Solids keep their `id` for good (the order they were put down in), so an id means the same thing before and after a change.
`removeSolid` always changes the state. The picture changes with it for things drawn as copies of one shape (trees, poles, lamps, bollards,
bicycles): the answer's `picture` is how many were hidden. A length of wall or guard rail drawn as part of a larger mesh stays in the picture
(`picture: 0`) — a known gap.

## For rain, sunlight and wind — `physics`

| | |
|---|---|
| `physics.ground` | by ground class: `runoff` (share of rain that runs off), `manning` (roughness for surface flow), `albedo`, `sealed`. Typical figures for that kind of ground, **not measured** (`src: "rule"`) |
| `physics.kerb` | the pavement's step above the carriageway (0.14 m). The height grid is one smooth surface and does not contain this step |
| `physics.drains` | `D…`: the drain grates that are drawn along the road edges |
| `physics.trees` | `TR…`: position, `height`, `crown` width, kind, the trunk's solid id, and `removed` |
| `physics.conditions` | time of day, weather, season and the sun's direction the town was built with |

With the height grid, the building footprints and heights, and water as a ground class, this is enough to start a surface-flow, shade or
wind-shelter model. Not here: what the soil and the sewers can take, roof shapes, measured rainfall. Anything missing is left out or filled by
rule and marked so; nothing stops for want of it.

## Not yet (listed in the file as `notYet`)

Upper layers (decks, footbridges, stairs), bus stops and parking,
land-use zones, a train timetable given from outside, the map's own signals and crossings used for the picture, the whole export without a
browser, overlays and picking, the light view for analysis.

The road network alone can be made without a browser: `buildRoadGraph(scene.roads, scene.size)` in `src/road-graph.js` needs only the scene from `buildScene`.
A main road has two lanes each way both in the picture and in the export (13 m, 2 + 2).

## Deck edges (`checks.deckEdgesOpen`, `checks.deckRimCells`)

A person must not be able to step off a raised deck. Every rim cell of a pedestrian deck, station stair or elevated platform whose neighbour is
walkable ground more than 1.2 m lower gets a railing (drawn, and a `bridge_rail` solid 0.3 m outside the cell edge). `deckRimCells` counts the rim
cells looked at; `deckEdgesOpen` lists any left without a guard (`{x, z, drop}`) and should be empty. Riverside terraces (`terrace`) are stepped
ground, not decks, and are left out. In the layer-1 grid such an edge is simply a cell with no walkable neighbour at that level.

## The way through a station (`stations[].crossings`, `stations[].concourse`, `footways[].stationPassage`)

People cross a station on the ground by a passage above its tracks. There are three cases, and the export says which one a station is:

1. **The map draws footways over the tracks at the station** (Hachioji). They are built as decks like any other (`footways[].layer: 1`, `overRail: true`,
   `inPlay: true`, heights in `decks`). `stations[].crossings` lists their ids. No line is added by rule. The widest of them is the station's passage:
   where the station has three tracks or more it is given the station's width in place of the path's width the map has
   (`stationPassage: true`, `width` = 2 m + 1.5 m per track, between 5 and 12 m; the map's own value is kept in `mapWidth`; `src.width: "rule"`).
2. **The map draws none, and the station has three tracks or more.** One passage is built by rule straight across at the station, of the same width,
   6.6 m above the tracks; each end goes into the building that stands there, or comes down to the ground (straight out, or turned along the tracks).
   It is in the picture and among the decks (`kind: "concourse"`, `src.kind: "rule"`, `drawn: true`, `inPlay: true`); `stations[].concourse` is its id.
3. **Neither** (a small station, or no room for either end): the bare line of before, between a way in on each side
   (`kind: "concourse"`, `drawn: false`, `inPlay: false`, `width: 4`). Nothing is drawn for it and it has no height.

A passage whose end goes into a building has no stairs of its own there: the way down is inside the building (`decks[].portals`), which the town does not
model. A reader that needs the two levels joined should join a portal to the doors of the building it enters.

## Without opening the page (`tools/export-sim.mjs`)

```
node tools/export-sim.mjs --place "八王子駅" --size 1000 --out out/hachioji
node tools/export-sim.mjs --lat 35.6556 --lon 139.3389 --size 500 --out out/hachioji
node tools/export-sim.mjs --raw out/hachioji/八王子駅.raw.json --out out/again
```

It builds the town in a browser that shows no window (the `playwright` package and its Chromium are needed: `npm i -D playwright && npx playwright
install chromium`) and writes `<name>.raw.json`, `<name>.sim.json` and `<name>.sim.grid.bin` into `--out`. A fetched town is built a second time from the
saved map once OpenStreetMap's attributes have arrived (`--wait` seconds, 120 by default), so the files do not depend on how fast that answer came.
The same `raw.json` always gives the same `fingerprint`; a town fetched again gives the same one as long as the map servers answer the same.
Keep the `raw.json` with the results: it is what makes a run repeatable after the map has changed. (Files of real towns are yours to keep, not to
publish: see the notes on map data.)
