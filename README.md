<p align="center"><img src="docs/logo/hakoniwa-city.svg" alt="HakoniwaCity" width="640"></p>

<h1 align="center">HakoniwaCity</h1>

<p align="center">
  <b>Type a place name. Get a 3D town you can run through, with your own character.</b><br>
  Any place on OpenStreetMap becomes a world you walk, run and jump in, right in the browser.<br>
  One HTML file. No install, no build step, no AI.
</p>

<p align="center"><b>English</b> | <a href="README.ja.md">日本語</a></p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-2ea44f"></a>
  <img alt="three.js" src="https://img.shields.io/badge/three.js-r180-black">
  <img alt="No build step" src="https://img.shields.io/badge/build%20step-none-blue">
  <img alt="No AI needed" src="https://img.shields.io/badge/AI-not%20required-8a2be2">
  <a href="https://colab.research.google.com/github/ntakafumi/hakoniwa-city/blob/main/colab/HakoniwaCity_Colab.ipynb"><img alt="Open In Colab" src="https://colab.research.google.com/assets/colab-badge.svg"></a>
</p>

<p align="center"><img src="docs/media/hero.webp" width="100%" alt="At dusk a cat-eared character runs along a beach; the camera draws back and up, without a cut, until the whole coast, the railway and the town are in view and the sea runs to the horizon"></p>

<p align="center"><sub>One shot, no cut: from a character running on the beach to the whole coast. Kamakurakōkō-mae on the Enoden line, Japan, built from OpenStreetMap data served by OpenFreeMap (OpenFreeMap © OpenMapTiles, data from OpenStreetMap, © OpenStreetMap contributors; elevation simplified by hand, street trees set to 0). The camera path is scripted for the film; the character moves by the same W / Shift / Space input you use. <a href="docs/media/hakoniwa-demo.mp4">Full video, 54 s (MP4)</a></sub></p>

## Not a video. A place you can play in.

Plenty of tools turn a map into something nice to look at. HakoniwaCity turns it into somewhere **your character can go**. *Hakoniwa* (箱庭) is Japanese for a miniature garden in a box.

- **You hold the controls.** Walk, run and jump wherever a person could go: streets, plazas, parks, stone steps down to the river, station platforms. Fences, trees and poles are solid, bridges can be crossed, and crossing gates stop you when a train comes.
- **Your own character.** Load any GLB that has `idle`, `walk`, `run` and `jump` animations and play as it. See [Bring your own hero](#bring-your-own-hero--from-a-single-picture).
- **Any place.** Search by name, or give a latitude and longitude. Buildings, roads, rivers, bridges, railways and elevation come from open map data.
- **A town that moves.** Trains stop at stations, water flows downhill, trees sway, petals and fireflies drift, and running kicks up dust, spray or snow.
- **Your light.** Drag the time slider from dawn to night, change the weather and the season, and take pictures in photo mode. Two finishes: a soft picture-book look and an anime look with ink outlines.
- **Yours to change.** The town is a JSON blueprint you can edit, the look is a preset file, the code is a small library, and an AI kit hands everything to a coding agent when you want more.

<table>
  <tr>
    <td><img src="docs/media/shot-kamakura-crossing.jpg" alt="A level crossing above the sea as a train passes at dusk"><br><sub>Kamakurakōkō-mae: the crossing above the sea</sub></td>
    <td><img src="docs/media/shot-kamakura-shore.jpg" alt="The character at the water's edge at sunset"><br><sub>Run down to the beach yourself</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/shot-onomichi.jpg" alt="A steep green hillside of houses, paths and steps above a railway, seen from the air"><br><sub>Onomichi: the hill really is that steep (elevation from GSI Japan)</sub></td>
    <td><img src="docs/media/shot-overview.jpg" alt="The whole sample town from above"><br><sub>The sample town: every building, road and river is walkable ground</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/shot-run.jpg" alt="A cat-eared character running up the middle of a street towards the camera"><br><sub>Street level, with your own character</sub></td>
    <td><img src="docs/media/shot-anime.jpg" alt="The anime finish with ink outlines"><br><sub>The anime finish</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/shot-tokyo-tower.jpg" alt="Tokyo Tower standing over the town around it"><br><sub>Tokyo Tower: landmarks are built to their real shape</sub></td>
    <td><img src="docs/media/shot-himeji.jpg" alt="Himeji Castle on its hill among trees"><br><sub>Himeji Castle and its grounds</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/shot-evening.jpg" alt="The town at sunset"><br><sub>Evening</sub></td>
    <td><img src="docs/media/shot-night.jpg" alt="The town at night with lit windows"><br><sub>Night</sub></td>
  </tr>
</table>

The Kamakura, Onomichi, Tokyo Tower and Himeji pictures are built from OpenStreetMap data served by OpenFreeMap (OpenFreeMap © OpenMapTiles, data from OpenStreetMap, © OpenStreetMap contributors); the elevation of Onomichi, Tokyo Tower and Himeji is from GSI Japan elevation tiles, processed (国土地理院 標高タイルを加工). The others show the bundled fictional town.

- A real map gives building outlines, road centre lines, railways, water and elevation. Nothing more.
- Roofs, windows, doors, shop signs, street trees and poles are filled in by preset rules so the town *looks* plausible. It is not a survey of the real place.
- The town uses no image or model files. Everything except the character you bring is drawn by code.

## From one runner to the whole town

Close up, it is a hand-built 3D street you run through. Pull back, and the same town lies under you like footage from a drone. HakoniwaCity is both at once, so the camera can travel from one to the other **without a cut**: these are single shots, not edits.

<table>
  <tr>
    <td width="50%"><img src="docs/media/loop-crossing.webp" alt="At a level crossing above the sea the gates are down and a train passes at dusk while the character waits"><br><sub>Kamakurakōkō-mae at dusk: the gates come down and the train passes</sub></td>
    <td width="50%"><img src="docs/media/loop-himeji.webp" alt="The character runs up a path in the castle grounds; the camera rises until Himeji Castle stands over the trees"><br><sub>Himeji: from a path in the grounds up to the castle</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/loop-tokyo-tower.webp" alt="The character runs down a street towards the legs of Tokyo Tower; the camera draws back until the whole tower stands over the town"><br><sub>Tokyo Tower: from the street to the whole tower</sub></td>
    <td><img src="docs/media/loop-descent.webp" alt="The camera comes down from high over the sample town to just behind the character standing in a street"><br><sub>And the other way: down from the sky to your character</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/loop-run.webp" alt="A cat-eared character in glasses runs up the middle of a street towards the camera and jumps"><br><sub>Your own character, moved by your keys</sub></td>
    <td><img src="docs/media/loop-night.webp" alt="At night the camera rises from the character until the lit windows and street lamps of the whole town are in view"><br><sub>Night: every window and lamp is part of the town</sub></td>
  </tr>
</table>

The camera paths are scripted for filming. The character is moved by the same keys you use, and nothing is composited: every frame is the program's own output.

## Bring your own hero — from a single picture

<table>
  <tr>
    <td width="52%"><img src="docs/media/loop-run.webp" alt="Takanyan, a cat-eared character in glasses and a black jacket, runs up the middle of a street towards the camera and jumps"></td>
    <td>
      The character in every picture here is <b>Takanyan</b>. She began as <b>one 2D drawing</b>.<br><br>
      <b><a href="https://github.com/ntakafumi/ImageToPlayable">Image2Playable</a></b> is the companion project that made her: it turns a single picture of a character into a textured, rigged 3D model with <i>idle, walk, jog, run</i> and <i>jump</i>, on Google Colab. No modelling or rigging by hand.<br><br>
      HakoniwaCity is where that character gets a world to run in.
    </td>
  </tr>
</table>

1. **Make the character.** Open [Image2Playable](https://github.com/ntakafumi/ImageToPlayable), give it one picture, and download the GLB it produces.
2. **Bring it in.** In HakoniwaCity press **Character GLB** and choose the file. It is read inside your browser and uploaded nowhere.
3. **Run.** The town's keys now move your character.

Any GLB works, not only one from Image2Playable, as long as it has animations whose names start with `idle`, `walk`, `run` and `jump`.

Takanyan's own model file is not part of this repository. Read Image2Playable's licence notes before you publish a character made with it.

If HakoniwaCity is useful to you, a star helps other people find it.

## Start in one minute — nothing to install

<img src="docs/media/ui-en.jpg" alt="The page: a panel on the left with the place box, the look settings and the play buttons, and the town filling the rest" width="100%">

1. **Get the file.** On GitHub press **Code → Download ZIP** and unpack it. (Or `git clone https://github.com/ntakafumi/hakoniwa-city.git`.)
2. **Open it.** Double-click `dist/hakoniwa.html`. It opens in your browser; Chrome on a desktop or laptop is the tested one. Nothing is installed and nothing is uploaded.
3. **See a town first.** Press **Sample (fictional town)**. In a few seconds you are standing in a street.
4. **Move.** Click the picture once, then use the arrow keys or W A S D, hold **Shift** to run, **Space** to jump. Drag to look round, wheel to zoom.
5. **Build a real place.** In the box under *1. Place* type a name — a station, a temple, a street — press **Search**, pick the match, then press **Build the town**. This needs an internet connection; the first build of a place takes up to a minute while the map arrives.
6. **Make it yours.** Drag the **Time** slider to dusk. Change the weather and the season. Press **Character GLB** to play as your own character. Press **P** for a photograph.

If nothing appears or it is slow, see [If it runs slowly](#if-it-runs-slowly). If a place has no data, the page says so and carries on with what it has.

## Other ways in

| Way | How |
|---|---|
| **Colab** | [![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/ntakafumi/hakoniwa-city/blob/main/colab/HakoniwaCity_Colab.ipynb) Run the cell. Type a place name in `place` to build it straight away. |
| **In the browser** | <https://ntakafumi.github.io/hakoniwa-city/> once GitHub Pages is enabled (see `docs/PUBLISHING.md`). |
| **For development** | Run `python3 -m http.server 8000` in this folder and open `http://localhost:8000/`. |

The interface is in English and Japanese. It follows your browser language; switch it at the top of the panel or with `?lang=ja`.

### Controls

| Action | Keys |
|---|---|
| Move | Arrow keys or W A S D |
| Run | Hold Shift while moving |
| Jump | Space |
| Look | Drag to rotate, wheel to zoom |

**Your own character.** Press **Character GLB** and choose a GLB that has animations whose names start with `idle`, `walk`, `run` and `jump` (`Idle_preview`, `Walk`, and so on). Set **Height** before loading (about 1.7 for a person, 0.5 for a cat). The file is read inside your browser and is not uploaded anywhere.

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

The only runtime dependency is [three.js](https://threejs.org/) (r170 or later), loaded from a CDN. There is no build step.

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
Stage D edits the program, so the agent also needs the source: download it with **Code → Download ZIP** on GitHub (`https://github.com/ntakafumi/hakoniwa-city/archive/refs/heads/main.zip`) or `git clone https://github.com/ntakafumi/hakoniwa-city.git`. The prompts are inside it too, in `prompts/`.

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

Source comments are currently written in Japanese.

## What it does not do yet

- Real window and door positions and real roof shapes are not reproduced.
- Elevated roads for cars and tunnels are not drawn. Road bridges are built only where a road crosses water. Footbridges and pedestrian decks over tracks and roads are built.
- Railways: tracks on the ground and long viaducts are drawn, with level crossings, station platforms and a running train. Underground lines are left out. Stations are simple platforms placed from the map's station mark, with a gate and, on a viaduct, stairs; real station buildings and track layouts are not reproduced.
- Stairs are walked as slopes. You cannot enter buildings: a deck that goes into a building ends at a doorway.
- Beyond the edge of the square the ground carries on as plain land or sea and fades into haze. Nothing out there is from the map.
- The square is 100–1000 m on a side. Larger squares are heavier.
- Tested on desktop Chrome.

## License and credits

- **This program** is released under the [MIT License](LICENSE). You may use, copy, modify, publish and sell it, including in commercial products, as long as the copyright and license notice stay with it. It comes with no warranty.
- **Third-party software**: three.js (MIT), loaded at run time and not bundled.
- **Pictures, videos and the lettering** in `docs/media/` and `docs/logo/` are the author's, made with this program. The lettering, and the pictures and videos as views of the town, are released with the program under the MIT License; those of real places are built from the map data credited beside them and keep those credits.
- **Takanyan is not under the MIT License.** The cat-eared character who appears in the pictures and videos is the author's own character, © Takafumi Nakanishi, all rights reserved. You may share those pictures and videos unchanged to show or write about HakoniwaCity. You may not cut the character out, redraw, trace or remodel her, use her in your own work or products, or use the pictures to train a model of her. Her 3D model is not in this repository.
- **Names of places and landmarks** (Tokyo Tower, Himeji Castle and so on) say what is drawn. The models are simplified, made from published dimensions; there is no connection with, or endorsement by, their owners or operators.
- **Map and elevation data** come from OpenStreetMap, OpenFreeMap / OpenMapTiles, GSI Japan and Open-Meteo, each with its own terms. Towns you build from real places carry those terms, not the MIT License.

The full statement — what is in this repository, every third-party component and data source, the credit lines to show, and what to check before publishing a town built from a real place — is in **[NOTICE.md](NOTICE.md)**.

If you use HakoniwaCity in research or teaching, please cite it using `CITATION.cff`.
