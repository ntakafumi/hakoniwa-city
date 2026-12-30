# Landmarks / ランドマーク

HakoniwaCity draws a town from the map. A few buildings are symbols everybody knows, and the general rules get them wrong: drawn from the map alone,
Tokyo Tower was a stepped office block that stopped at 150 m. Those are built by hand. Everything else in the town still comes from the map.

地図から町を作るのが基本です。ただし誰もが知っているシンボル(塔、城、寺社など)は、一般の決まりだけでは「これは違う」形になります。そこだけを手で作り込みます。

## Two layers / 2つの層

| Layer | What it is | Where |
|---|---|---|
| **Kinds** (builders) / 種類 | Code that draws one sort of thing from a few numbers: `lattice-tower`, `round-tower`, `candle-tower` … | `src/landmark-builders.js` |
| **Landmarks** (data) / データ | One entry per landmark: where it is, its kind, its numbers. Plain data. | `src/landmarks/japan.js` |

Most new landmarks need **no code**: the Eiffel Tower is a `lattice-tower` with other numbers. A new sort of thing (a pagoda, a castle keep) needs a new kind, once.

多くのランドマークは**データを足すだけ**で増やせます(エッフェル塔は `lattice-tower` の数字違い)。新しい種類の形(五重塔、天守)だけ、作り方を1度書きます。

## The easy way: a JSON file / いちばん簡単な足し方(ファイルを1つ置く)

```json
{ "format": "hakoniwa-landmarks-v1",
  "landmarks": [
    { "id": "my-tower", "name": "My Tower", "lat": 35.00000, "lon": 135.00000, "kind": "lattice-tower",
      "replace": { "radius": 20, "above": 40 },
      "nodes": [[0, 30], [40, 14], [90, 7]], "decks": [[60, 68, 14]], "mast": [90, 120, 3, 0.8], "colours": ["#e2531f", "#f1efe9"] }
  ] }
```

- Save it in `landmarks/` and add its name to `landmarks/index.json` (read when the page starts), **or** open it with **Open JSON** (works in the single-file build too).
- `landmarks/` に保存して `landmarks/index.json` に名前を足す(起動時に読み込み)。**または**「JSON を開く」で開く(1ファイル版でも可)。
- Then load a town that contains the place. If the landmark does not appear, its `lat`/`lon` is not on a map building within `replace.radius`, or the town does not reach it.
- An AI assistant can write the entry: see `prompts/LANDMARK_AI.md`. / 生成AIに書かせるプロンプトは `prompts/LANDMARK_AI.md`。

## Adding a kind / 新しい種類を足す

A kind is one function in `src/landmark-builders.js`: `registerBuilder('my-kind', (landmark, tools) => { ... })`. It draws with `tools.batch`
(`box`, `quad`, `tri`, and the helpers `beam`, `drum`) at `tools.site` (`x`, `z`, the facing `ux`, `uz`, and `near`: the map buildings there), and calls
`tools.replace(q)` for each map building it stands in for. Look at `castle-keep` or `prism-tower` as a pattern.

## Adding a pack / パックを足す(他の地方・他の国)

```js
import { registerLandmarks, registerBuilder } from 'hakoniwa-city';

registerLandmarks([
  { id: 'eiffel-tower', name: 'Tour Eiffel', lat: 48.85837, lon: 2.29448, kind: 'lattice-tower', replace: { radius: 70, above: 40 },
    nodes: [[0, 125], [57, 65], [115, 37], [276, 16]], decks: [[57, 62, 70], [115, 120, 40], [276, 281, 18]], mast: [281, 330, 6, 1],
    colours: ['#6b5a45', '#6b5a45'] },
]);
registerBuilder('my-kind', (landmark, tools) => { /* draw with tools.batch at tools.site; call tools.replace(q) for each map building it stands in for */ });
```

The Eiffel Tower entry above only shows the shape of an entry: it has not been tried on its map. / 上のエッフェル塔は書き方の例で、実際の地図では試していません。

Call these before a town is built. In the page they are also at `hakoniwa.registerLandmarks` / `hakoniwa.registerBuilder`.
A pack for a region is one file like `src/landmarks/japan.js`; register it the same way.

## Rules a landmark keeps / 守ること

- **Placed by the map.** It stands on the map building found at its latitude/longitude and faces the way that building faces. / 位置と向きは地図の建物から。
- **Only common knowledge.** Overall height, heights of decks or storeys. Nothing is guessed about the town around it. / 入れる数字は誰でも調べられるものだけ。
- **Never breaks a town.** If its place is not in the town, or its builder fails, the map is drawn as usual. / 範囲外や失敗時は、ふつうに地図から描く。
- **Replaces only itself.** Just the few map buildings that are the landmark (`replace: { radius, above }`). / 置き換えるのはランドマーク自身の建物だけ。

## Kinds so far / 今ある種類

| kind | for | numbers |
|---|---|---|
| `lattice-tower` | four-legged steel towers (東京タワー, 通天閣) | `nodes [[height,width]]` or `fromMap` + `taper`, `decks [[from,to,width,round?]]`, `mast [from,to,w0,w1]`, `core`, `colours` |
| `round-tower` | round steel-tube towers (東京スカイツリー) | `profile [[height,radius]]`, `decks [[from,to,radius]]`, `mast`, `core`, `colour`, `strands` |
| `candle-tower` | a smooth round tower on a building (京都タワー) | `shaft [[height,radius]]`, `deck [from,to,radius]`, `spire`, `colours` |
| `prism-tower` | a straight glass-clad shaft with a mast (福岡タワー) | `sides`, `radius`, `body [from,to]`, `taper`, `deck [from,to]`, `mast`, `colour`, `frame` |
| `castle-keep` | a castle keep on a stone base (姫路城, 大阪城, 名古屋城, 熊本城, 松本城, 弘前城) | `base`, `tiers [[width,depth,wallHeight]]`, `walls`, `roofColour`, `gables`, `shachi`, `overhang`, `spikes`, `boards`, `windowRows`, `roofJoints`, `straightGables`, `pent` |
| `tiered-pavilion` | a storeyed temple pavilion with railed verandas, a pyramid roof and a finial (金閣) | `height`, `width`, `depth`, `top`, `walls`, `gilt [per storey]`, `roof`, `finial`, `deck`, `facing` |
| `pagoda` | a three- or five-storey pagoda with its bronze finial (法隆寺 五重塔) | `height`, `storeys`, `width`, `taper`, `wood`, `paint` (true: painted, not bare timber), `plaster`, `roof`, `finial` |
| `great-torii` | a great six-legged shrine gate, which may stand in the sea (厳島神社 大鳥居) | `height`, `span`, `pillar`, `facing`, `colour` |
| `temple-hall` | the main hall of a great temple, with one or two tiers of roof and, if wanted, a stage on tall posts (東大寺 大仏殿, 清水寺 本堂, 浅草寺 本堂) | `width`, `depth`, `height`, `tiers`, `ridge`, `facing`, `wood`, `plaster`, `roof`, `roofStyle`, `shibi`, `stage`, `paint`, `lantern` (`text`, `back`), `lanterns` (false: no stone lanterns along the approach), `court` (a court in bands of two colours before the hall: `width`, `depth`, `stripe`, `colours`, `way`), `karahafu` (a cusped gable in the front eaves; `porch` for one on its own pillars) |
| `temple-gate` | a great temple gate of two storeys (or one: `storeys: 1`) with a lantern in its passage (浅草寺 宝蔵門, 雷門) | `width`, `depth`, `height`, `storeys`, `bays`, `roofForm`, `sideLanterns`, `facing`, `wood`, `plaster`, `roof`, `lantern` |
| `torii-path` | footpaths lined with shrine gates set close together (伏見稲荷 千本鳥居) | `radius`, `spacing`, `height`, `colour` |
| `ruin-dome` | the shell of a domed building left as a ruin (原爆ドーム) | `height`, `drum`, `radius`, `wall`, `brick` |
| `sky-ring` | twin towers joined at the top by a deck with a round opening (梅田スカイビル); built on the map's own outlines | `height`, `deck`, `hole`, `wall` |
| `stone-palace` | a great public building of pale granite on the map's own outlines, its highest part under a stepped pyramid (国会議事堂) | `height`, `shaft`, `steps`, `wall`, `floor`, `bay` |
| `suspension-bridge` | a great suspension bridge: towers, main cables, hangers, a truss with two decks, anchorages (レインボーブリッジ); the map's roads along it are taken up into it | `towers`, `towerHeight`, `clearance`, `truss`, `width`, `side`, `colour` |

Towers the map shows as a nest of tapering squares are drawn as lattice towers even when they are not in any pack (to the height the map gives).

## Surface finishes / 表面の仕上げ

With Architecture HD on, each landmark uses a finish based on its kind.
Set `"visualDetail": {"material": "steel"}` on a landmark to override it.
Choose `steel`, `stone`, `timber` or `panel`.
Use `"visualDetail": false` to skip the extra finish.

「建築の高精細化」が有効なとき、建造物の種類に応じて表面を仕上げます。
各定義に `"visualDetail": {"material": "steel"}` を加えると、仕上げを指定できます。
指定できる値は `steel`、`stone`、`timber`、`panel` です。
追加の仕上げを省く場合は `"visualDetail": false` を指定します。


### Kyoko-chi (Kinkaku-ji)
A local freshwater material is used only when the full mapped pond and five inner islands are confirmed. Source: [official temple guide](https://www.shokoku-ji.jp/kinkakuji/guide/), [OSM relation 1407006](https://www.openstreetmap.org/relation/1407006) (retrieved 2026-12-26). The official photographs are visual references only; no photograph or texture is reproduced. Geometry, other water bodies, collision and vegetation are unchanged. The pavilion model is unchanged in this pass.

### Golden Pavilion visual refinement
Only geometry and the original procedural shingle material are changed when the mapped central hall is confirmed. The existing map association, replaced footprint set and collision proxy are preserved. See [Japanese evidence and limitations](HERITAGE.ja.md). No photo assets are reused.
