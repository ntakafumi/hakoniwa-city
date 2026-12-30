<p align="center"><img src="docs/logo/hakoniwa-city.svg" alt="HakoniwaCity" width="640"></p>

<h1 align="center">HakoniwaCity 0.4.0</h1>

<p align="center">
  <b>Type a place name. Get a 3D town you can run through, with your own character.</b><br>
  Explore streets and buildings generated from OpenStreetMap data in your browser. No generative AI service required.<br>
  <a href="https://takafumina.itch.io/hakoniwacity">Play on itch.io</a> · <a href="https://github.com/ntakafumi/hakoniwa-city/releases">Download the playable edition</a>
</p>

<p align="center"><b>English</b> | <a href="README.ja.md">日本語</a></p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-2ea44f"></a>
  <img alt="three.js" src="https://img.shields.io/badge/three.js-r180-black">
  <img alt="No build step" src="https://img.shields.io/badge/build%20step-none-blue">
  <img alt="No AI needed" src="https://img.shields.io/badge/AI-not%20required-8a2be2">
  <a href="https://colab.research.google.com/github/ntakafumi/hakoniwa-city/blob/main/colab/HakoniwaCity_Colab.ipynb"><img alt="Open In Colab" src="https://colab.research.google.com/assets/colab-badge.svg"></a>
</p>

<p align="center"><a href="docs/media/040/visit.mp4?raw=true"><img src="docs/media/040/visit.webp" width="100%" alt="Explore real places with your own character."></a></p>

<p align="center"><a href="docs/media/040/visit.mp4?raw=true"><b>Watch the 0.4.0 tour (31 seconds, silent MP4)</b></a> · <a href="https://takafumina.itch.io/hakoniwacity">Play in your browser</a></p>

## Walk through Koenji after rain

Choose English, Koenji, then Takanyan or your own GLB.
Walk with WASD, hold Shift to run and press Space to jump.

Stop at a storefront and [check the source of a nearby building’s height](docs/SPATIAL-STUDY.md).
You can distinguish mapped heights from estimates made by HakoniwaCity.

<table>
  <tr>
    <td width="50%"><a href="docs/media/040/lane.webp"><img src="docs/media/040/lane.webp" width="100%" alt="Walk past the shops in Koenji"></a><br><sub>Walk past the shops in Koenji</sub></td>
    <td width="50%"><a href="docs/media/040/train.webp"><img src="docs/media/040/train.webp" width="100%" alt="Watch a train pass by the sea at Kamakurakōkō-mae"></a><br><sub>Watch a train pass by the sea at Kamakurakōkō-mae</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/media/040/gate.webp"><img src="docs/media/040/gate.webp" width="100%" alt="Look up at Hōzōmon at Sensō-ji"></a><br><sub>Look up at Hōzōmon at Sensō-ji</sub></td>
    <td width="50%"><a href="docs/media/040/kyoto.webp"><img src="docs/media/040/kyoto.webp" width="100%" alt="See the roofs of Kiyomizu-dera on the hillside"></a><br><sub>See the roofs of Kiyomizu-dera on the hillside</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/media/040/descent.webp"><img src="docs/media/040/descent.webp" width="100%" alt="Descend to the walkways of Itsukushima Shrine"></a><br><sub>Descend to the walkways of Itsukushima Shrine</sub></td>
    <td width="50%"><a href="docs/media/040/rise.webp"><img src="docs/media/040/rise.webp" width="100%" alt="Rise above the rooftops of Koenji"></a><br><sub>Rise above the rooftops of Koenji</sub></td>
  </tr>
</table>

Captured in the 0.4.0 browser build with scripted cameras, a timed train and fixed time steps.
Buildings and trains are approximations. The footage does not represent actual train schedules or live frame rates.
Dense scenes can run below 30 fps in the Realistic finish.

<sub>Takanyan © Takafumi Nakanishi · Taka motion adapted for Takanyan (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)<br>
OpenFreeMap © OpenMapTiles · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> · Processed <a href="https://maps.gsi.go.jp/development/ichiran.html">GSI Japan elevation tiles</a><br>
Adapted PLATEAU 2025 (Suginami, Nakano, Taito, Kyoto), PLATEAU-Ortho 2023, Tokyo Metropolitan Government point clouds and street trees (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>) · <a href="docs/media/040/SOURCES.txt">Sources</a></sub>

## Starting HakoniwaCity 0.4.0

- [Play on itch.io](https://takafumina.itch.io/hakoniwacity) in your browser.
- From [GitHub Releases](https://github.com/ntakafumi/hakoniwa-city/releases), open `HakoniwaCity-0.4.0.html` (about 106 MB) in Chrome for Takanyan and bundled maps. Some libraries and place searches require an internet connection.
- `HakoniwaCity-0.4.0.zip` is the web package used on itch.io. Local use of this ZIP requires an HTTP server.
- The source file `dist/hakoniwa.html` includes the engine without the Takanyan model. Use the standard figure or import your own GLB.

Takanyan © Takafumi Nakanishi may be used for play, testing and research. Do not redistribute the character assets or any ZIP or standalone HTML containing them. Share the [official link](https://takafumina.itch.io/hakoniwacity). You may share official promotional images and videos unchanged and post your own gameplay images and videos with credit. See the [Takanyan terms](TAKANYAN-LICENSE.md).

## How streets take shape

For walking, try the Realistic finish with high quality lock off.
Road exposure influences window layout. Shop lighting, interiors and planting are inferred and may differ from the actual location.
Some mapped roads extend up to 125 m beyond the original square when the downloaded tiles contain enough data.
This outer strip is simplified, can end at a visible road and is excluded from simulation exports.

[Regional data guide (Japanese)](docs/REGIONAL.ja.md) covers optional CityGML height, aerial roof colour and local Tokyo LAS input. Free non-commercial elevation requests are disabled by default.

Small buildings near stations use mapped businesses, nearby shops, station entrances and land use to infer a suitable frontage.
Where map data is incomplete, the result may differ from the actual tenant.

Architecture HD adds recessed entrances and slatted balconies to selected two-storey homes.
In the Real finish, wheel tracks, wet asphalt and puddles reflect different amounts of light.
On mapped beaches, surf follows the sand and water boundaries.
In light mode, the wet-road shader uses the sky and local lighting in place of a second view of the street.
Turn reflections off to reduce rendering cost.
After loading a character, adjust GLB brightness independently of the town lighting.

When building a town, the app matches OSM building outlines to tile footprints and uses available building types, levels, heights, roof shapes and colours.
If the data arrives late, choose “Update buildings, shops and stations”.
You can also use Open JSON after generating a town to load local OSM map JSON or Overpass JSON with geometry for the same area.
The statistics show how many buildings use these attributes. Scene JSON records the way ID in `osmWay` and applied attributes in `mappedFields`.
Lock high quality doubles both CSS dimensions of the drawing buffer and disables automatic quality reductions, increasing GPU load.

## Not a video. A place you can play in.

Plenty of tools turn a map into something nice to look at. HakoniwaCity turns it into somewhere **your character can go**. *Hakoniwa* (箱庭) is Japanese for a miniature garden in a box.

- **You hold the controls.** Walk, run and jump wherever a person could go: streets, plazas, parks, stone steps down to the river, station platforms. Fences, trees and poles are solid, bridges can be crossed, and crossing gates stop you when a train comes.
- **Your own character.** Load any GLB that has `idle`, `walk`, `run` and `jump` animations and play as it. See [Bring your own hero](#bring-your-own-hero--from-a-single-picture).
- **Any place.** Search by name, or give a latitude and longitude. Buildings, roads, rivers, bridges, railways and elevation come from open map data.
- **A town that moves.** Trains stop at stations, water flows downhill, trees sway, petals and fireflies drift, and running kicks up dust, spray or snow.
- **Your light.** Change the time, season and weather, switch between finishes including Real and Anime, and take photos.
- **Yours to change.** The town is a JSON blueprint you can edit, the look is a preset file, the code is a small library, and an AI kit hands everything to a coding agent when you want more.

## Six places in 0.4.0

<table>
  <tr>
    <td width="50%"><a href="docs/media/040/runner.jpg"><img src="docs/media/040/runner.jpg" width="100%" alt="Takanyan running under the trees in Ueno"></a><br><sub>Takanyan running under the trees in Ueno</sub></td>
    <td width="50%"><a href="docs/media/040/rain.jpg"><img src="docs/media/040/rain.jpg" width="100%" alt="Koenji after rain"></a><br><sub>Koenji after rain</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/media/040/gate.jpg"><img src="docs/media/040/gate.jpg" width="100%" alt="Hōzōmon in Asakusa"></a><br><sub>Hōzōmon in Asakusa</sub></td>
    <td width="50%"><a href="docs/media/040/blossom.jpg"><img src="docs/media/040/blossom.jpg" width="100%" alt="The plaza and cherry blossoms"></a><br><sub>The plaza and cherry blossoms</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/media/040/temple.jpg"><img src="docs/media/040/temple.jpg" width="100%" alt="The stage and roof of Kiyomizu-dera"></a><br><sub>The stage and roof of Kiyomizu-dera</sub></td>
    <td width="50%"><a href="docs/media/040/island.jpg"><img src="docs/media/040/island.jpg" width="100%" alt="Itsukushima Shrine from above"></a><br><sub>Itsukushima Shrine from above</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/media/040/sea.jpg"><img src="docs/media/040/sea.jpg" width="100%" alt="The sea beyond the crossing"></a><br><sub>The sea beyond the crossing</sub></td>
    <td width="50%"><a href="docs/media/040/crossing.jpg"><img src="docs/media/040/crossing.jpg" width="100%" alt="Waiting for the train to pass"></a><br><sub>Waiting for the train to pass</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/media/040/shops.jpg"><img src="docs/media/040/shops.jpg" width="100%" alt="Shop lights reflected on the street"></a><br><sub>Shop lights reflected on the street</sub></td>
    <td width="50%"><a href="docs/media/040/skyline.jpg"><img src="docs/media/040/skyline.jpg" width="100%" alt="Koenji at dusk from above"></a><br><sub>Koenji at dusk from above</sub></td>
  </tr>
</table>

## Bring your own hero — from a single picture

<table>
  <tr>
    <td width="52%"><img src="docs/media/040/jump.webp" alt="Takanyan, a cat-eared character in glasses and a black jacket, runs and jumps in Ueno"></td>
    <td>
      The character in every picture here is <b>Takanyan</b>. Draw your own character and take it for a walk.<br><br>
      <a href="https://takafumina.itch.io/image2playable"><b>Image2Playable on itch.io</b></a> turns a front view or four-view sheet into an animated GLB in your browser. A <a href="https://github.com/ntakafumi/ImageToPlayable">Colab edition</a> is also available.<br><br>
      HakoniwaCity is where that character gets a world to run in.
    </td>
  </tr>
</table>

1. **Make your character.** In Play, open [Image2Playable](https://takafumina.itch.io/image2playable) in a new tab. Start with one full-body front view or a four-view sheet. Preview the motions and download the animated GLB.
2. **Return to your town.** Switch back to the HakoniwaCity tab. Choose **Character GLB** or drop the GLB onto the same panel. Your new character takes over at your current position.
3. **Run.** The town's keys now move your character.

You can also use GLBs made with other tools. HakoniwaCity recognises names such as `Rig|Walking` and `歩行`. For clips named `Action.001` and the like, open **Assign character animations** and choose a clip for idle, walk, run and jump. Loading a file resets the assignments. A model without animation clips can still move and jump in its original pose.

Takanyan is included in the 0.4.0 shared playable distribution under the [separate character terms](TAKANYAN-LICENSE.md), not MIT. Read Image2Playable's licence notes before you publish a character made with it.

If HakoniwaCity is useful to you, a star helps other people find it.

## Search for a place

<img src="docs/media/040/settings-en.jpg" alt="Place search panel in Ueno" width="100%">

1. Start in a town and open the settings panel.
2. Under **Place**, search for a station or town, choose a result and build the town.
3. Close the panel, click the street and move with WASD.
4. Change the time and weather to compare the same street under different conditions.

## Other ways in

| Way | How |
|---|---|
| **Colab** | [![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/ntakafumi/hakoniwa-city/blob/main/colab/HakoniwaCity_Colab.ipynb) Run the cell. Type a place name in `place` to build it straight away. |
| **In the browser** | [Download ZIP](https://github.com/ntakafumi/hakoniwa-city/archive/refs/heads/main.zip), unzip it and open `dist/hakoniwa.html`. |
| **For development** | Run `python3 -m http.server 8000` in this folder and open `http://localhost:8000/`. |

The interface is in English and Japanese. It follows your browser language; switch it at the top of the panel or with `?lang=ja`.

### Controls

| Action | Keys |
|---|---|
| Move | Arrow keys or W A S D |
| Run | Hold Shift while moving |
| Jump | Space |
| Look | Drag to rotate, wheel to zoom |

**Your own character.** Press **Character GLB** and choose your GLB. Set **Height** before loading (about 1.7 for a person, 0.5 for a cat). The file is read inside your browser and is not uploaded anywhere.

## Make it your town: time, weather, season, look

| Setting | Choices |
|---|---|
| Preset | Japanese town / Kyoto streets / Storybook. Add a JSON file to `presets/` to make your own. |
| Time | A slider from 0:00 to 24:00. The sun rises in the east, crosses the southern sky and sets in the west. Dragging moves the light at once; the windows, sky and lamps follow when you let go |
| Weather, season | Clear, after rain (puddles and a rainbow), cloudy, rain, snow / spring, summer, autumn, winter. Changing these keeps you where you are |
| Walkable area | Anywhere on foot except buildings and water (default) / roads, parks and riverbanks / roads only |
| Finish | TakaBounce style (ambient occlusion, bloom, colour grading, a sky with drifting clouds) / anime (the same, with ink outlines and flat colour steps) / none (lighter) |
| Reflections on water | On / off. On draws the town a second time for the water, so turn it off on slower computers |
| Photo | Saves the current view as a PNG with the data credits (button, or the P key). Photo mode (H) hides the panels; the field of view can be changed |
| Save | Scene JSON, raw JSON, GLB, recording (WebM) |

### If it runs slowly

The page asks the browser for the computer's fast graphics chip, and it measures itself: under 24 frames a second it switches on **Run lighter** by itself (and says so), and under 20 it also drops the finishing effects. The name of the graphics chip in use is shown at the end of the line of figures under the town's name.

- **A laptop with two graphics chips (Windows).** If that line names Intel or "Radeon(TM) Graphics" although the laptop has a GeForce or Radeon chip, open *Settings → System → Display → Graphics*, add your browser and choose **High performance**, then restart the browser.
- **A ⚠ after the name** means the browser is drawing without any graphics chip. Turn on *hardware acceleration* in the browser's settings.
- **Still slow?** Choose a smaller area (300–400 m), turn off reflections on water, and use the *plain* finish.

See the [changelog](CHANGELOG.md) for details.

## How a map becomes a town

```
fetch map + elevation ─→ raw data ─→ scene spec ─→ 3D town ─→ play
      fetch.js            as-is       spec.js      world.js   play.js
                                     + preset      + preset
```

1. **Fetch** (`fetch.js`): vector tiles from OpenFreeMap and elevation, clipped to the square you asked for.
2. **Scene spec** (`spec.js`): decides road kinds and widths, and each building's type (house, townhouse, shop, apartment, office, temple, shrine …) and number of floors. The result is a JSON blueprint that people and AI agents can read and edit.
3. **Surface** (`surface.js`): paints the ground on a 0.5 m grid as roadway, sidewalk, park, water, building or lot. It carves the terrain under water and puts bridges where roads cross it. Rendering and collision both use this grid, so they never disagree.
4. **3D** (`ground.js`, `buildings.js`, `scatter.js`): roads and ground are painted into large textures draped on the terrain. Buildings get roofs, windows, doors and signs from per-type rules. Trees and street furniture are placed by looking at the surface grid.
5. **Atmosphere** (`atmosphere.js`): rewrites the preset for the chosen time, weather and season.
6. **Finish** (`style/`): post-processing and sky ported from the author's game *TakaBounce Campus 3D*. The plan for matching that style further is in `docs/TAKABOUNCE_STYLE.md`.

## Build on it

```html
<script type="importmap">
{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js",
            "three/addons/":"https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/"}}
</script>
<div id="view" style="width:100vw;height:100vh"></div>
<script type="module">
import { fetchRaw, buildScene, buildWorld, applyConditions, createGame } from './src/index.js';

const preset = await (await fetch('./presets/japan-city.json')).json();
const raw = await fetchRaw({ lat: 35.6258, lon: 139.3423, size: 400 });       // fetch
const scene = buildScene(raw, preset);                                         // blueprint
const world = buildWorld(scene, applyConditions(preset, { time: 'evening', weather: 'clear', season: 'autumn' }));
const game = createGame(document.getElementById('view'));
game.setWorld(world);                                                          // walkable
game.setPolicy('roads');
</script>
```

`examples/minimal.html` is the same thing as a file. The public API is listed in `src/index.js`.

**Reading the town from another program** (a crowd simulation, a game on top):

| What | How |
|---|---|
| Pedestrian crossings | `world.pedestrianCrossings` → `[{ a: [x, z], b: [x, z] }]`, the two ends of each crossing, kerb to kerb |
| Level crossings, now | `world.levelCrossings()` → `[{ id, x, z, down, closed, warning, decks }]` (`down` 0 = open … 1 = arms level; `closed` = the way is blocked; `decks` = the panels to walk and drive on, each `{ ax, az, bx, bz, half, top }`: a strip along a track, `half` wide to each side) |
| Everything that blocks the way | `world.solids()` → `[{ kind: 'circle', x, z, r, top } \| { kind: 'segment', ax, az, bx, bz, r, top }]` — posts, trunks, poles, fences, rails and walls as the shapes themselves (`r` = radius or half thickness, `top` = height of the top). Buildings are not in it: ask `surface.classAt(x, z)` |
| Traffic signals, now | `world.signals()` → per junction `{ id, x, z, cycle, approaches: [{ x, z, from, group, car, walk, left }] }` (`car`: green/yellow/red; `walk`: green/blink/red). Fixed cycle; set `preset.props.signalTiming = { green, yellow, allRed, offsets }` to change it, `world.setSignalClock(t)` to set the time |
| Train timetable | Trains start at fixed times, so a town always runs the same. Set `preset.rails.trainStarts = [0, 12, 30]` (seconds, one per train) to choose them |
| Walkable ground, heights | `world.surface` (`heightAt`, `classAt`, `canWalk`, `solids`) |

To use it without downloading, replace `./src/index.js` with `https://cdn.jsdelivr.net/gh/ntakafumi/hakoniwa-city@main/src/index.js` and the preset path with `https://cdn.jsdelivr.net/gh/ntakafumi/hakoniwa-city@main/presets/japan-city.json`.

The source engine uses [three.js](https://threejs.org/) (r170 or later). Its single-file form loads from a CDN; the shared playable package bundles the matching r180 library locally.

## A town a program can read

The town you see and the town a program reads are the same thing. Besides the picture, HakoniwaCity writes out what a simulation needs, with every value marked as coming from the map or from a rule:

- **Export for simulation** (the button, or `world.exportSim()`): a 0.5 m grid of ground classes and heights with a second layer for decks, roads with lanes and signals, footways, crossings, stations with their ways in, buildings with uses and floor areas, doors and the way from each door to public ground, every solid object, and self-checks. The format is in [`docs/SIM_EXPORT.md`](docs/SIM_EXPORT.md).
- **Interventions** (`world.interventions`): close a road, place a barricade, cones or a fence, open and shut a gate. The picture and the data change together, so "what if this street is closed?" is one call.
- **Without the page**: `node tools/export-sim.mjs --place "<name>" --size 500 --out <folder>` builds a town in a browser with no window and writes the same files; the same saved map always gives the same fingerprint.
- **Decks and stations**: footbridges and pedestrian decks over tracks and roads are built at their own height, with stairs and railings; a station up on a viaduct has stairs to its platforms; the passage through a station is as wide as the station is big.

HakoniwaCity is the first of a family: **HakoniwaPeople** (people who live and move in the town), **HakoniwaTraffic** and **HakoniwaAIME** (explaining what a change to the town did) are being built on it.

## Hand it to an AI agent

Everything above is deterministic code: the same place gives the same town, with no AI involved.
To make a town feel like *that particular* place, hand the job to an AI agent. What you give it is not a 3D model but the **scene JSON and the preset JSON** — blueprints written as text, which an agent can read, edit and return, and which you can check at once with **Open JSON**.

Ready-to-paste prompts are in `prompts/AI_BRUSHUP.md`.

| Stage | What you ask for | File edited |
|---|---|---|
| A | Colours, signs and trees that suit the place | Preset JSON |
| B | Landmarks that stand out, wrong building types fixed, shrine gates and trees added | Scene JSON |
| C | A landmark replaced by a hand-made 3D model | GLB + scene JSON |
| D | Real materials (photographic textures) instead of the drawn ones | The program itself |

**Getting the files and the prompts together.** Press **AI kit (ZIP)** in the app. The ZIP holds this town's `scene.json`, the expanded `preset.json`, the prompts for stages A–D, the format documents, and a `START_HERE.md` that says which files go with which stage.
Stage D edits the program, so the agent also needs the source: download it with **Code → Download ZIP** on GitHub (`https://github.com/ntakafumi/hakoniwa-city/archive/refs/heads/main.zip`) or `git clone --branch main --single-branch https://github.com/ntakafumi/hakoniwa-city.git`. The prompts are inside it too, in `prompts/`.

## Landmarks, built by hand

A town is drawn from the map, but a symbol everybody knows cannot be left to general rules (from the map alone, Tokyo Tower was a stepped office block).
**Well-known structures in Japan are built by hand**: Tokyo Tower, Tokyo Skytree, Kyoto Tower, Tsutenkaku, the TV towers of Sapporo and Nagoya,
Fukuoka Tower, Yokohama Marine Tower, Kobe Port Tower, and the castle keeps of Himeji, Osaka, Nagoya, Kumamoto, Matsumoto and Hirosaki. More are being added.

**To add a landmark of your own — especially one outside Japan — see [`docs/LANDMARKS.md`](docs/LANDMARKS.md).** A landmark is a few lines of JSON
(where it is, what kind of thing it is, its published heights): put the file in `landmarks/` or open it with **Open JSON**. No code is needed unless
it is a new kind of shape. [`prompts/LANDMARK_AI.md`](prompts/LANDMARK_AI.md) is a prompt for having an AI assistant write the entry for you.

Landmarks are simplified models made from published dimensions, in the same painterly finish as the rest of the town; they are not exact replicas.

## What is in the box

| Path | Contents |
|---|---|
| `index.html`, `src/` | The app and the library |
| `presets/` | Look presets (JSON) |
| `landmarks/` | Your own landmark packs (JSON); `src/landmarks/` holds the built-in Japan pack |
| `examples/demo-town/` | The fictional sample town |
| `dist/hakoniwa.html` | Single-file build (`node tools/build-single.mjs` rebuilds it) |
| `colab/` | Colab notebook |
| `prompts/` | Prompts for AI agents |
| `docs/` | Scene spec, presets, publishing, style plan |
| `tests/` | `node tests/smoke.mjs` |
| `CHANGELOG.md` | What changed in each version |
| `THIRD_PARTY_FONTS.md` | The typefaces of the signs and their license |

Source comments are currently written in Japanese.

## What it does not do yet

- Real window and door positions and real roof shapes are not reproduced.
- Elevated roads for cars and tunnels are not drawn. Road bridges are built only where a road crosses water. Footbridges and pedestrian decks over tracks and roads are built.
- Railways: tracks on the ground and long viaducts are drawn, with level crossings, station platforms and a running train. Underground lines are left out. Stations are simple platforms placed from the map's station mark, with a gate and, on a viaduct, stairs; real station buildings and track layouts are not reproduced.
- Stairs are walked as slopes. You cannot enter buildings: shop fronts and lobbies are rooms you can look into from the street, not walk into, and a deck that goes into a building ends at a doorway.
- Beyond the edge of the square the ground carries on as plain land or sea and fades into haze. Nothing out there is from the map.
- The square is 100–1000 m on a side. Larger squares are heavier.
- Tested on desktop Chrome.

## License and credits

- **This program** is released under the [MIT License](LICENSE). You may use, copy, modify, publish and sell it, including in commercial products, as long as the copyright and license notice stay with it. It comes with no warranty.
- **Third-party software**: three.js and fflate (MIT) are bundled in the shared playable ZIP. The single-file development engine loads three.js from a CDN.
- **Lettering of the signs**: five typefaces under the SIL Open Font License 1.1, cut down and bundled in the program ([THIRD_PARTY_FONTS.md](THIRD_PARTY_FONTS.md)).
- **Pictures, videos and the lettering** in `docs/media/` and `docs/logo/` are the author's, made with this program. The lettering, and the pictures and videos as views of the town, are released with the program under the MIT License; those of real places are built from the map data credited beside them and keep those credits.
- Takanyan © Takafumi Nakanishi may be used for play, testing and research. Do not redistribute the character assets or any ZIP or standalone HTML containing them. Share the [official link](https://takafumina.itch.io/hakoniwacity). You may share official promotional images and videos unchanged and post your own gameplay images and videos with credit. See the [Takanyan terms](TAKANYAN-LICENSE.md).
- **Names of places and landmarks** (Tokyo Tower, Himeji Castle and so on) say what is drawn. The models are simplified, made from published dimensions; there is no connection with, or endorsement by, their owners or operators.
- **Map and elevation data** come from OpenStreetMap, OpenFreeMap / OpenMapTiles, GSI Japan and Open-Meteo, each with its own terms. Towns you build from real places carry those terms, not the MIT License.

The full statement — what is in this repository, every third-party component and data source, the credit lines to show, and what to check before publishing a town built from a real place — is in **[NOTICE.md](NOTICE.md)**.

If you use HakoniwaCity in research or teaching, please cite it using `CITATION.cff`.
