# Prompts for refining a town with an AI agent

**English** | [日本語](AI_BRUSHUP.ja.md)

These are prompts for handing a town made with HakoniwaCity to an AI agent to finish.
Stages A → B → C → D take more effort and change more. Stage A alone already changes how the town feels.

How to use them:

1. Press **Scene JSON** in the app to save `<name>.scene.json`.
2. Copy a prompt below and replace the parts in [square brackets].
3. Give the agent the prompt together with the files it lists.
4. Open the returned JSON with **Open JSON** to check it. Put a preset in `presets/` and add its name to `PRESETS` in `src/app.js`.

Each prompt is written to work with no earlier conversation.

---

## Stage A: colours and details that suit the place (write a preset)

Files to give: `presets/japan-city.json`, `docs/PRESETS.md`, and if possible a screenshot of the town

```
Please write a look-settings file (a "preset") for HakoniwaCity, a program that builds 3D towns from maps automatically.

The place is [the area around Gion-Shijo, Higashiyama, Kyoto]. At the moment it is built with a general-purpose
preset called "Japanese town", so every town gets the same colours and the same shop signs. I want someone who has
walked this place to recognise it.

The attached japan-city.json is the base preset, and PRESETS.md explains each field.
A new preset says "extends": "japan-city" and overrides only the fields it wants to change.
Arrays are replaced whole; objects are merged field by field.

How to proceed:
1. Research the streetscape of this place: wall materials and colours, roof shapes and colours, road surfaces,
   the kinds of business common on signs, street trees and riverside trees, whether there are utility poles,
   how much traffic there is. Keep the URLs of your sources.
2. Turn what you found into preset fields. The main ones are:
   - ground: colours of ground and roads
   - roads: width and surface per road kind ("asphalt", "paving", "footpath")
   - kinds: per building type, wall colours (walls), roof colours (roofs), roof shapes (roof),
     and how often signs and lanterns appear
   - classify: the rules that decide which building gets which type (checked from the top)
   - signs.texts: words on signs. Use common nouns for kinds of business. Do not use real shop names or trademarks
   - trees, props: tree species and density; placement of poles, lamps, cars and guardrails
   - mood: colours of the sky and light
3. Write colours as hex ("#6b5443") and stay reasonably close to the base values.
   Muted wall colours with a range of three to six shades look natural.

Please return:
- [gion].json — the preset. It must parse as JSON ("name" must match the file name)
- An explanation of the changes — what you researched, and why each field has its value. Separate what is based
  on sources from what you chose for looks
- A list of sources

Field names that are not in the base cannot be used. If you think a new field is needed, do not put it in the
preset; describe it as a suggestion in your explanation.
```

---

## Stage B: raise landmarks and fix mistakes (edit the scene JSON)

Files to give: `<name>.scene.json`, `docs/SCENE_SPEC.md`, the preset in use, and if possible an overview screenshot

```
Please edit the blueprint (scene JSON) of a 3D town that was generated automatically from a map, so that it suits
the real place.

The place is [the area around Gion-Shijo, Higashiyama, Kyoto; centre 35.0032 N, 135.7719 E; 700 m on a side].
The attached scene.json is the blueprint, and SCENE_SPEC.md explains its format.
Coordinates are in metres from the centre of the square; x points east and z points south (north is negative z).

In the current blueprint only the building outlines, roads and rivers follow the real map. Each building's type
(kind) and height were decided mechanically from its size and its position relative to roads, so landmarks look
like ordinary buildings.

What to do:
1. Research the landmarks in this square and choose about ten [e.g. Minamiza theatre, Shijo bridge, Hanamikoji
   street, the Shirakawa canal, Kennin-ji temple]. Look up each one's latitude and longitude, convert them to
   x, z with the formula in SCENE_SPEC.md, and find the building in "buildings" whose outline contains that point.
2. Add a "style" to each building you found to change how it looks. You can use
   kind (type), wall (wall colour), roof (roof colour), roofShape (roof shape), height (metres) and sign (sign text).
   Use a building's own name as its sign only where that is unproblematic, such as public facilities, temples
   and shrines.
3. Fix buildings whose type is clearly wrong — for example a hall in temple grounds classified as a shop, or a
   riverside restaurant classified as an apartment block. Rewrite "kind" and adjust "levels" and "height" to match.
4. Add small objects to extras.props. You can use shrine gates (torii), trees (tree; species is a tree species from
   the preset), vending machines (vending) and boxes (box). Do not place them on water or inside buildings.
5. In extras.notes, write what you changed and why.

Rules:
- Do not change the order or number of buildings, their rings (outlines), roads, water or terrain. Collision and
  terrain would no longer match.
- If no building outline contains a landmark, do not force a match; report that it was not found.
- Do not describe anything as checked if you could not check it.

Please return:
- The edited scene.json (it must parse as JSON; keep "format" as "hakoniwa-scene-v2")
- A list of changes — building index, landmark name, what changed, and the URL of the source you relied on
- Landmarks that were not found, and why
```

---

## Stage C: replace a landmark with a 3D model

Files to give: the scene.json from stage B, `docs/SCENE_SPEC.md`, and photos or references for the landmark (with usage terms you have checked)

```
One building in a 3D town is to be replaced by a detailed 3D model. Please make the model and wire it into the
blueprint.

The subject is [Minamiza theatre]. In the attached scene.json it is buildings[[663]]:
"rings" is its outline (metres; x east, z south) and "height" is its current height.

To make:
- [minamiza].glb — a glTF 2.0 binary. Y up, 1 unit = 1 m.
  The origin is the centre of the building outline, with the ground at Y = 0. Keep it within the outline.
  Embed the textures. Do not use Draco, Meshopt or KTX2. Aim for 50,000 triangles or fewer.
- Work out which way the front faces from the outline and the road it faces, and make +Z the front of the model.

Wiring it into the blueprint:
- Add "style": { "hide": true } to buildings[[663]] (this removes the original box).
- Add the following to extras.models. rot is in degrees, counter-clockwise seen from above.
  { "name": "[Minamiza]", "url": "models/[minamiza].glb", "x": centre x of the outline, "z": centre z of the outline, "rot": heading, "scale": 1 }

About references:
- Build the shape by looking at photos and drawings. Use a photograph itself as a texture only if you have
  confirmed that it may be redistributed.
- Record which parts follow the real building and which you filled in from imagination.

Please return:
- [minamiza].glb and the edited scene.json
- sources.md — URLs and rights statements of the references, which parts are faithful and which are filled in,
  and the views you checked (front, oblique, overview)
If you cannot create or return a GLB in this environment, say what you were able to do and what is missing.
```

Models are loaded by a path relative to the folder holding `index.html` (`models/minamiza.glb`). With the single-file build (`dist/hakoniwa.html`), use a public URL starting with `https://`.

---

## Stage D: real materials (hand the program itself to an AI coding agent)

Everything in the town is drawn by code, so walls, roofs and paving are stylised, not photographic. Stages A–C do not change that.
For real-looking surfaces, give an AI coding agent (one that can edit files and run commands) the whole repository. A chat-only AI that is just handed the exported GLB cannot do this well: the GLB is over a million polygons and its textures are the same drawn images.

Files to give: this repository, two or three screenshots at street level, and optionally the GLB exported with **GLB** so the agent can inspect the result

```
This repository is HakoniwaCity, a three.js program that builds walkable 3D towns from map data.
All surfaces are drawn by code onto canvases (src/textures.js) and assigned in materialFactory
(src/buildings.js), groundPainter (src/ground.js) and the tree and prop builders (src/scatter.js).
I want the town to look closer to real materials while keeping everything else working.

Goal: replace the drawn textures of [walls, roofs, road surface, paving and tree bark] with real PBR
texture sets (colour, normal, roughness), and keep the drawn ones as the fallback.

How to proceed:
1. Read README.md, docs/PRESETS.md and the files named above. Run "node tests/smoke.mjs" first and
   make sure it passes before you change anything.
2. Add an optional "materials" section to the preset format: for each building kind and ground class,
   a folder or URL of a texture set and its real-world size in metres. When it is absent, use the
   existing drawn texture.
3. Use only textures whose licence allows redistribution, preferably CC0 (for example ambientCG or
   Poly Haven). Download them into assets/textures/, and record each one's name, URL and licence in
   NOTICE.md and NOTICE.ja.md. Do not use photographs of real shop fronts or trademarks.
4. Keep window positions: the night lighting uses a mask of where the glass is (texture.userData.lit).
5. Keep textures at 1K or smaller and share them between buildings so memory stays reasonable.
6. Show me before / after screenshots from the same camera position at street level, in day and at night.

Rules:
- Do not change the scene JSON format, collision or the walkable area.
- Do not add npm dependencies; three.js is loaded from the CDN.
- Update docs/PRESETS.md and docs/PRESETS.ja.md for the new section, rebuild with
  "node tools/build-single.mjs", and finish with "node tools/publish-check.mjs" passing.
- Say clearly what you could not verify.
```

To replace individual buildings with real models instead, use stage C: a GLB placed through `extras.models` is shown as it is, with its own materials.

---

## Tips

- **Always state the place and its extent.** Not "Kyoto" but "around Gion-Shijo, 700 m on a side". It bounds what the agent researches.
- **Attach images.** One overview and one street-level screenshot show the current state.
- **Do not ask for everything at once.** Check the result of A in the app before moving to B, so you can tell where something went wrong.
- **Ask for sources.** When you publish, you can explain what each choice was based on.
- Scene JSON of a real place contains map data. Read `NOTICE.md` before publishing it.
