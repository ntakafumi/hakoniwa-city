# Prompt: have an AI write a landmark entry / 生成AIにランドマークを書かせる

Paste the text below into an AI assistant, with the name of the landmark filled in. Save what it returns as a file in `landmarks/`
(and add the file name to `landmarks/index.json`), or open it with **Open JSON**. Then load a town that contains the landmark and look.

下の文をAIアシスタントに貼り、ランドマーク名を入れてください。返ってきたJSONを `landmarks/` に保存する(`index.json` に名前を足す)か、「JSON を開く」で開きます。

---

Write a HakoniwaCity landmark pack (JSON) for: **<name of the landmark, city, country>**

Return only JSON in this form:

```json
{ "format": "hakoniwa-landmarks-v1", "landmarks": [ { ...one entry... } ] }
```

Every entry has: `id` (lower-case, hyphens), `name`, `lat`, `lon` (of the landmark's centre, 5 decimals), `kind`, and
`replace: { "radius": metres, "above": metres }` — map buildings within `radius` of the centre and taller than `above` are replaced by the landmark
(use `"all": true` instead of `above` to replace every building within the radius; keep the radius tight so neighbours are not removed).

Choose the kind that fits and give its numbers. All heights are metres above the ground; use published figures, do not guess the surroundings.

| kind | shape | fields |
|---|---|---|
| `lattice-tower` | four-legged steel lattice tower | `nodes`: [[height, width]…] from the ground up (legs follow these); `decks`: [[from, to, width, round?]…]; `mast`: [from, to, width at foot, width at tip]; `core`: [radius, "#colour"] (optional lift shaft); `colours`: ["#a", "#b"] (alternating bands) |
| `round-tower` | round tower of steel tube, may be waisted | `profile`: [[height, radius]…]; `decks`: [[from, to, radius]…]; `mast`: [from, to, radius at foot, radius at tip]; `core`: radius; `colour`; `strands`: number of uprights |
| `candle-tower` | smooth round shaft with a saucer deck, standing on a building | `shaft`: [[height, radius]…]; `deck`: [from, to, radius]; `spire`: [from, to, radius0, radius1]; `colours`: ["#shaft", "#band"] |
| `prism-tower` | straight glass-clad shaft of 3 or more sides with a mast | `sides`; `radius`; `body`: [from, to]; `taper` (top radius ÷ bottom radius); `deck`: [from, to]; `mast`: [from, to, w0, w1]; `colour`; `frame` |
| `castle-keep` | Japanese castle keep on a stone base | `base`: height of the stone base; `tiers`: [[width, depth, wall height]…] from the bottom; `walls`: "white" or "black"; `roofColour`; `gables`: true/false; `shachi`: true/false |

If no kind fits the landmark, say so instead of forcing one: it needs a new kind (see docs/LANDMARKS.md, "Adding a kind").
After the JSON, list in one line each the figures you used and where they come from, so they can be checked.
