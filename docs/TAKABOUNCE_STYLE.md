# Plan: matching the "TakaBounce style"

**English** | [日本語](TAKABOUNCE_STYLE.ja.md)

The default look of HakoniwaCity is being brought closer to the author's game *TakaBounce Campus 3D* (v8).
Anyone who wants a different look asks an AI agent to rewrite the preset and scene JSON with the prompts in `prompts/AI_BRUSHUP.md`.

## Idea

The picture in TakaBounce Campus is made of three layers.

| Layer | What it is | In HakoniwaCity |
|---|---|---|
| Hand-built models | GLB files of the campus and an extra district | Not used (specific to that place). Buildings are generated in the same style instead |
| Finishing code | `nature`, `materials` and `ground` under `src/world` | Ported step by step, rewritten to take terrain and the surface grid as input |
| Screen finish | `render/post-pipeline.js` and the sky | **Ported** (`src/style/`) |

## Inventory of the v8 finishing code (checked 24 November 2026)

Classified from each file's header comment and imports; the files have not all been read in full.

**Ported as they were**

| v8 file | What it does | Now in |
|---|---|---|
| `render/post-pipeline.js` | Ambient occlusion, bloom, per-weather colour grade, vignette, stable sun shadows | `src/style/post-pipeline.js` |
| `world/nature/sky-dome.js`, `cloud-field.mjs` | Drifting clouds, sun, moon and stars, sky light on the town | `src/style/sky.js` |
| `render/stable-hash.mjs` | Random numbers that are identical on every graphics card | `src/style/stable-hash.mjs` |

**Next (should work once their input is the surface grid)**

| v8 file | What it does | Change needed |
|---|---|---|
| `nature/leaf-foliage.js`, `tree-kit.js`, `far-tree-kit.js` | Crowns made of leaf clusters, branching | Support species (cherry, zelkova, conifer) and seasonal colours |
| `nature/undergrowth.js`, `near-grass.js`, `tread.mjs`, `brush.mjs` | Bushes, lawn, grass that thickens near the player and bends underfoot | Grow only around the character, on grass cells |
| `ground/ground-realism.js`, `puddles.mjs`, `seen-ground.js` | Ground wear, cloud shadows, puddles | Use road / sidewalk / lot cells instead of the campus layout |
| `materials/surface-realism.js`, `window-rooms.mjs`, `architecture-patina.js`, `depth-lighting.js` | Weathered walls, rooms behind windows, shade at the foot of buildings | Pass in window positions of generated buildings |
| `nature/rain.js`, `snow.js`, `snow-cover.js`, `rain-level.mjs`, `gusts.mjs`, `breeze.js` | Wind-slanted rain, snow, snow settling on upward faces, wind that rises and falls | Replace the current simple rain and snow |
| `nature/footprints.js`, `ground-puffs.js` | Footprints in snow, a different response underfoot per surface | Look up the surface (paving, grass, earth) in the grid |
| `nature/birds.js`, `butterflies.js`, `lamp-moths.js`, `light-shafts.js`, `gust-leaves.js`, `far-shadows.js` | Birds, butterflies, moths at lamps, light shafts, blown leaves, distant tree shade | Place them from green areas, lamps and street trees |

**Not ported (specific to the campus)**

`fountain-water.js`, `fountain-mirror.js`, `rainbow.js`, `after-rain.js`, `door-paths.js`, `forest-backdrop.js`, `outer-forest.js`, `creature-trails.js`, and `avenue*.js`, `plaza-scene.js`, `woodland.js`, `rich-district.js`. Their layout is fixed to the campus. The approach of `fountain-water.js` will be borrowed for river water.

## New work

1. **Buildings**: a kit of houses, shops, apartments and office blocks with rounded masses, weathering and rooms behind the windows, replacing today's textured boxes.
2. **Depth in paving and kerbs**: real geometry near the character.
3. **Rivers, roadways, cars**: the shapes exist; match their roundness and colour.
4. **Scale**: grass and wildlife appear only around the character.

## Order

1. Screen finish and sky — **done**
2. Trees and grass underfoot — **first version done** (`src/life.js`: wind sway, near grass and flowers, birds). Crowns are fringed with leaf-cluster cards, and there are nine tree forms (pine, willow, ginkgo and others)
3. Ground — **first version done** (`src/ground.js`: grain, stains, drifting cloud shadows, rain puddles). Road wear, cracks, manholes, gutters, tactile paving and raised kerbs are in. Snow cover and footprints are still to come
4. Building kit — **first version done** (`src/buildings.js`, `src/textures.js`: relief and reflective glass on facades, ledges, window sills and hoods, cornices, eave boards, awning valances, framed signs with lamps, door steps and canopies, drain pipes, outdoor units, lit windows at night, curtains and blinds that differ window by window, weathering, garden walls and hedges, yards, paths to the door). Rooms behind windows (interior mapping), balconies, carports, shop reveals, pilasters and stepped tops are in. Rounded masses are still to come
5. Rivers — **first version done** (moving ripples, stone revetments, shore rocks and reeds, bridges that land on the banks). Moving cars and people are handled separately
