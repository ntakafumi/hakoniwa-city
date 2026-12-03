# 「TakaBounceふう」の作風をそろえる計画

[English](TAKABOUNCE_STYLE.md) | **日本語**

HakoniwaCity の標準の作風を、TakaBounce Campus 3D(v8)に寄せます。
別の作風にしたい人は、`prompts/AI_BRUSHUP.md` の依頼文で AI にプリセットとシーン JSON を直してもらう、という位置づけです。

## 考え方

TakaBounce Campus の絵は3層でできています。

| 層 | 中身 | HakoniwaCity での扱い |
|---|---|---|
| 作り込んだモデル | キャンパスと追加区画の GLB | 使わない(その場所専用)。建物は同じ作風で自動生成する |
| 仕上げのコード | `src/world` の `nature` `materials` `ground` | 順に移す。地形と「地表の塗り分け」を入力にする形へ直す |
| 画面の仕上げ | `render/post-pipeline.js` と空 | **移した**(`src/style/`) |

## v8 の仕上げコードの一覧(2026-11-24 に確認)

ファイル冒頭の説明と import から分類したもので、中身を全部読んだわけではありません。

**そのまま移せた**

| v8 のファイル | 内容 | 移した先 |
|---|---|---|
| `render/post-pipeline.js` | 陰影の締め(AO)、光のにじみ、天気ごとの色調整、周辺減光、影のちらつき止め | `src/style/post-pipeline.js` |
| `world/nature/sky-dome.js` `cloud-field.mjs` | 流れる雲、太陽、月と星、空の色で街を照らす環境光 | `src/style/sky.js` |
| `render/stable-hash.mjs` | どのグラフィックスカードでも同じになる乱数 | `src/style/stable-hash.mjs` |

**次に移す(入力を「地表の塗り分け」に替えれば使える見込み)**

| v8 のファイル | 内容 | 必要な手直し |
|---|---|---|
| `nature/leaf-foliage.js` `tree-kit.js` `far-tree-kit.js` | 葉のかたまりでできた樹冠、枝ぶり | 樹種(桜・ケヤキ・針葉樹)と季節の色に対応させる |
| `nature/undergrowth.js` `near-grass.js` `tread.mjs` `brush.mjs` | 茂み、芝、足元だけ濃くなる草、踏むと倒れる草 | 草地のマスからキャラクターの周りにだけ生やす |
| `ground/ground-realism.js` `puddles.mjs` `seen-ground.js` | 地面の汚れ、雲の影、水たまり | キャンパスの配置データの代わりに、道・歩道・敷地のマスを使う |
| `materials/surface-realism.js` `window-rooms.mjs` `architecture-patina.js` `depth-lighting.js` | 壁の汚し、窓の奥の部屋、建物の足元の影 | 自動生成した建物の窓の位置を渡す |
| `nature/rain.js` `snow.js` `snow-cover.js` `rain-level.mjs` `gusts.mjs` `breeze.js` | 風で傾く雨、雪、上向きの面に積もる雪、強弱のある風 | いまの簡易な雨・雪と置き換える |
| `nature/footprints.js` `ground-puffs.js` | 雪の足あと、地面ごとの足元の反応 | 地表の種類(舗装・草・土)をマスから引く |
| `nature/birds.js` `butterflies.js` `lamp-moths.js` `light-shafts.js` `gust-leaves.js` `far-shadows.js` | 鳥、蝶、街灯の蛾、光の筋、舞う葉、遠くの木陰 | 置く場所を緑地・街灯・並木から決める |

**移さない(キャンパス専用)**

`fountain-water.js` `fountain-mirror.js` `rainbow.js` `after-rain.js` `door-paths.js` `forest-backdrop.js` `outer-forest.js` `creature-trails.js`、および `avenue*.js` `plaza-scene.js` `woodland.js` `rich-district.js`。噴水・並木道・外周の森など、配置がキャンパスに固定されているものです。川の水面には `fountain-water.js` の考え方を借ります。

## 新しく作るもの

1. **建物**: 角を丸めた量感、汚し、窓の奥の部屋を持つ、戸建て・商店・マンション・ビルの部品。いまの「箱に絵を貼る」建物を置き換える。
2. **石畳と縁石の厚み**: キャラクターの周りだけ、舗装を立体にする。
3. **川・車道・車**: 形はあるので、丸みと色を合わせる。
4. **広さへの対応**: 草や生き物はキャラクターの周りにだけ出す。

## 進める順

1. 画面の仕上げと空 … **済み**
2. 木と足元の草 … **第1版が済み**(`src/life.js`: 風のゆれ、足もとの草と小花、鳥)。樹冠の表面に葉のかたまりを立て、樹形は9種類(マツ、ヤナギ、イチョウなど)
3. 地面 … **第1版が済み**(`src/ground.js`: 粒立ち、しみ、流れる雲の影、雨の日の水たまり)。補修跡、ひび、マンホール、側溝、点字ブロック、立体の縁石も入れた。積雪と足跡はこれから
4. 建物の部品 … **第1版が済み**(`src/buildings.js` `src/textures.js`: 壁の凹凸とガラスの映り込み、階の境の帯、窓台と小庇、屋上のかさ木、軒先の板、前垂れつきの日よけ、枠と灯のついた看板、入口の段と庇、雨どい、室外機、夜の窓明かり、窓ごとに違うカーテンやブラインド、壁の雨じみ、塀と生け垣、庭、玄関までの通路)。窓の奥の部屋、ベランダ、カーポート、店の袖壁、柱型、最上部の段も入れた。丸みのある形はこれから
5. 川 … **第1版が済み**(動くさざ波、護岸の石積み、水ぎわの石とヨシ、岸に載る橋)。動く車と人は別に進める
