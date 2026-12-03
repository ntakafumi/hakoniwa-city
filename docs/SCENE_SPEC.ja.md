# シーン仕様(hakoniwa-scene-v2)

[English](SCENE_SPEC.md) | **日本語**

箱庭の設計図となる JSON です。画面の「シーン JSON」で保存し、「JSON を開く」で読み込めます。
人や AI が直せるように、建物の型や道の種類などの判断結果を文字で持っています。

## 座標

- 区画の中心が原点。単位はメートル。**x が東、z が南**(北は z がマイナス)。高さは y。
- 緯度・経度からの換算(`center` が `[lat0, lon0]` のとき):

```
x =  (lon - lon0) × 111320 × cos(lat0)
z = -(lat - lat0) × 111320
```

## 全体

| 項目 | 内容 |
|---|---|
| `format` | `"hakoniwa-scene-v2"` 固定 |
| `name` `center` `size` | 地名、中心の `[緯度, 経度]`(架空なら `null`)、一辺の長さ(m) |
| `credits` | 出典の一覧 `[{ text, link }]`。画面・録画・GLB に表示される |
| `preset` | 作ったときのプリセット名 |
| `terrain` | 標高の格子。`count`(一辺の点数)、`heights`(行ごとに西→東、北→南。最低点を 0 とした高さ) |
| `horizon` | 省略可。町のまわりの本物の稜線。`step`(刻みの度数)と `tan`(北から時計回りに、地平線から見上げた山の角度の正接)。遠くの山として描かれます。日本国内では国土地理院の標高タイルから取得します |
| `roads` `water` `streams` `areas` `buildings` | 下の表 |
| `viaducts` | 高架の線路。`{ points, width }` の並び。地図で「橋」と書かれた長い線路は、`roads` ではなくここに入る。下の地面には何も描かず、橋脚の上に桁を載せ、道は下をくぐる。地上の線路は `roads` の中の `rail` という種類の道 |
| `trees` | 地図にある木の位置 `[[x, z], ...]` |
| `pois` | 店や寺社などの位置 `[{ x, z, class }]`。建物の型を決めるのに使った参考情報 |
| `extras` | 手や AI で足すもの(下の表) |

## roads(道)

| 項目 | 内容 |
|---|---|
| `points` | 中心線 `[[x, z], ...]` |
| `kind` | `arterial`(幹線)`street`(通り)`lane`(生活道路)`alley`(路地)`promenade`(歩行者道)`footpath`(小道)`steps`(階段) |
| `width` `sidewalk` | 車道の幅と、片側の歩道の幅(m) |
| `bridge` | 地図で橋とされている区間なら `true`。水をまたぐ区間には自動で橋がかかる |

## water / streams / areas

- `water`: 水域の面。`rings`(外周と穴)と `kind`。
- `streams`: 面のない細い流れ。`points` と `width`。
- `areas`: 地面の種類。`rings` と `kind`(`grass` `wood` `sand` `plaza` `cemetery` `play` `farm`)。

## buildings(建物)

| 項目 | 内容 |
|---|---|
| `rings` | 輪郭。1つめが外周、2つめ以降は中庭などの穴 |
| `kind` | 型。プリセットの `kinds` にある名前(`house` `townhouse` `shop` `apartment` `office` `tower` `public` `warehouse` `temple` `shrine` `shed`) |
| `height` `levels` | 高さ(m)と階数 |
| `known` | 高さが地図にあったら `true`。`false` は型から決めた推定 |
| `seed` | 色や飾りを決める乱数の種。同じ値なら毎回同じ見た目になる |
| `road` | 面している道(`roads` の番号)。入口と看板はこの向きにつく |
| `tags` | 近くの店などから付いた目印(`shop` `worship` `lodging` `public`) |
| `style` | **上書き用。** 下の表 |

### style(1棟だけ見た目を変える)

| 項目 | 例 | 内容 |
|---|---|---|
| `kind` | `"temple"` | 型を変える |
| `wall` `roof` | `"#8a2f2a"` | 外壁・屋根の色 |
| `roofShape` | `"flat"` `"gable"` `"hip"` `"street-gable"` `"inset"` | 屋根の形。切妻・寄棟は長方形に近い建物だけに載る |
| `height` | `28` | 高さ(m) |
| `sign` | `"資料館"` | 正面の看板の文字 |
| `awning` | `"#2f5d86"` | 日よけの色 |
| `hide` | `true` | この建物を描かない(`extras.models` で置き換えるとき)。当たり判定は残る |

## extras

```json
"extras": {
  "props": [
    { "type": "torii", "x": 12, "z": -40, "rot": 90 },
    { "type": "tree", "species": "sakura", "x": 20, "z": -38, "scale": 1.3 },
    { "type": "vending", "x": -5, "z": 14, "rot": 180 },
    { "type": "box", "x": 0, "z": 0, "size": [2, 1, 2], "color": "#c0392b", "name": "目印" }
  ],
  "models": [
    { "name": "名所", "url": "models/landmark.glb", "x": 30, "z": 20, "rot": 0, "scale": 1 }
  ],
  "notes": "何をなぜ変えたかのメモ"
}
```

- `rot` は度。上から見て反時計回り。
- `species` はプリセットの `trees.species` にある名前。
- `models` の GLB は Y が上、1単位 = 1 m、原点が足元の中心。`y` を書くと高さを指定できる(省略すると地面)。

## 変えてはいけないもの

`buildings` の順番と `rings`、`roads` の `points`、`water`、`terrain` は、地形と当たり判定のもとです。
見た目だけを変えたいときは `style` と `extras` を使ってください。
