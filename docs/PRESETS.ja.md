# プリセットの書き方

[English](PRESETS.md) | **日本語**

プリセットは、街の見た目のルールを集めた JSON です。`presets/japan-city.json` が土台で、すべての項目が入っています。

## 新しいプリセットを作る

`"extends"` で土台を指定し、変えたい項目だけを書きます。

```json
{
  "name": "seaside",
  "label": "海辺の町",
  "extends": "japan-city",
  "ground": { "lot": "#e2d6b8", "sand": "#eadfbe" },
  "kinds": { "house": { "walls": ["#f4f1e8", "#dfe9ee"], "roofs": ["#3f6f8f", "#b6553f"] } }
}
```

- オブジェクトは項目ごとに上書きされる。**配列は丸ごと置き換わる。**
- 置き場所は `presets/名前.json`。画面の一覧に出すには `src/app.js` の `PRESETS` に名前を足す。表示名を訳したいときは `src/i18n.js` に `'preset.名前'` を足す。

## 項目

| 項目 | 内容 |
|---|---|
| `mood` | 空(`skyTop` `skyHorizon`)、霧(`fog` `fogDensity`)、太陽(`sunColor` `sunIntensity` `sunDirection` = [東, 上, 南])、環境光、雲の数 `backdrop: true` で、町の外にぐるりと遠景(かすんだ山並みと町の影)を出す(標準では出さない。画面の設定にもチェックがある。カメラが屋根より高く上がると自動で薄くなる)。`backdrop: false` なら遠景そのものを作らない |
| `ground` | 地面と道の色。`lot`(敷地)`grass` `wood` `asphalt` `sidewalk` `paving`(石畳)`line`(白線)など |
| `roadClass` | 地図の道路種別 → 道の種類(`kind`)の対応。鉄道は `rail` という種類になり、砂利・枕木・レール・架線・踏切・駅のホーム・電車が付く。「橋」と書かれた長い区間は高架になる。`props.railway` で `poleSpacing`(架線柱の間隔)、`crossingRoads`(踏切をつくる道の種類)、`viaductHeight`(高架の高さ、既定 6.4 m)、`trains`(走らせる本数、既定 2。線路が 4 本以上なら 3)を決める |
| `roads` | 道の種類ごとの `width`、`sidewalk`、中央線(`center`: `"yellow"` `"dashed"` `""`)、路側帯(`edgeLine`)、横断歩道(`zebra`)、舗装(`surface`: `"asphalt"` `"paving"` `"footpath"` `"steps"`) |
| `water` | 水の色、透明度、深さ、線だけの流れの幅 |
| `areaClass` `zoneClass` `poiGroups` | 地図の分類 → 地面の種類・用途地域・店などのまとまりの対応 |
| `classify` | 建物の型を決めるルール。**上から順に調べ、最初に当てはまったものを使う** |
| `kinds` | 建物の型ごとの見た目(下の表) |
| `signs` | 看板の文字(`texts`)、色の組(`colors` = [地色, 文字色])、日よけの色(`awnings`)。`script` は `"invented"`(既定。読めない「この世界の文字」で描く)か `"text"`(読める字) |
| `trees` | 木の種類(`species`)、地面の種類ごとの密度(本/㎡)と混ぜ方、街路樹、川沿いの並木。樹種ごとの形 `shape` は `round` `vase` `dome` `column` `pads`(マツ) `weep`(ヤナギ) `cone` `bush` `pot` |
| `props` | 電柱、街灯、信号、止まれ、カーブミラー、ガードレール、自動販売機。止まった車は既定では置かない(`props.cars.enabled` を `true` にすると置く)。家の前の塀・生け垣・柵は `props.lotEdge`(`roads`、`kinds`、`styles`: `block` `hedge` `fence` `wood`)で決める |

### classify の条件(`when`)

| 条件 | 意味 |
|---|---|
| `poi` | 近くにその種類の店・施設がある(`poiGroups` の名前) |
| `poiSubclass` | 施設の細かい種類(例: `"shinto"`) |
| `zone` | 用途地域(`residential` `commercial` `industrial` `public`) |
| `road` + `maxRoadDist` | その種類の道に、その距離(m)以内で面している |
| `minHeight` `maxHeight` | 地図に高さがある場合の範囲(m) |
| `minArea` `maxArea` | 建物の広さ(㎡) |
| `maxWidth` `minAspect` | 短い辺の長さ(m)、細長さ(長辺 ÷ 短辺) |

`when` のないルールは必ず当てはまるので、最後に置きます。

### kinds の項目

| 項目 | 内容 |
|---|---|
| `levels` | 高さが地図にないときの階数の幅 `[最小, 最大]` |
| `floor` `ground` | 2階以上の階高、1階の階高(m) |
| `roof` | 屋根の形の候補。`flat`(陸屋根)`gable`(切妻)`hip`(寄棟)`street-gable`(道と平行の切妻)。同じ名前を並べると出やすくなる |
| `pitch` `eave` `parapet` | 屋根の勾配、軒の出、屋上の立ち上がり(m) |
| `facade` `bay` | 外壁の描き方(`house` `townhouse` `shop` `apartment` `office` `tower` `public` `warehouse` `temple` `shrine` `shed`)と、1スパンの幅(m) |
| `walls` `roofs` `roofTexture` | 外壁の色、屋根の色、屋根の模様(`kawara` `metal` `flat`) |
| `awning` `sign` `sideSign` `lantern` `planters` `bikes` | 日よけ・看板・袖看板・提灯・鉢植え・自転車の出やすさ(0〜1) |
| `balcony` `rooftop` `pent` `podium` `torii` | ベランダ、屋上の設備、1階の庇、基壇の高さ、鳥居 |

## 時間帯・天気・季節

プリセットは「春の昼、晴れ」を書きます。朝・夕・夜、雨・雪、夏・秋・冬は `src/atmosphere.js` がプリセットを書き換えて作るので、プリセットごとに用意する必要はありません。
