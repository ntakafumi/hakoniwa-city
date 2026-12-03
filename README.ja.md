<p align="center"><img src="docs/logo/hakoniwa-city.svg" alt="HakoniwaCity" width="640"></p>

<h1 align="center">HakoniwaCity</h1>

<p align="center">
  <b>地名を入れるだけ。自分のキャラクターで走り回れる 3D の町ができる。</b><br>
  OpenStreetMap にある場所なら、どこでも、歩く・走る・跳ぶことのできる世界になります。ブラウザだけで動きます。<br>
  HTML 1 つ。インストールも、ビルドも、AI も要りません。
</p>

<p align="center"><a href="README.md">English</a> | <b>日本語</b></p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-2ea44f"></a>
  <img alt="three.js" src="https://img.shields.io/badge/three.js-r180-black">
  <img alt="No build step" src="https://img.shields.io/badge/build%20step-none-blue">
  <img alt="No AI needed" src="https://img.shields.io/badge/AI-not%20required-8a2be2">
  <a href="https://colab.research.google.com/github/ntakafumi/hakoniwa-city/blob/main/colab/HakoniwaCity_Colab.ipynb"><img alt="Open In Colab" src="https://colab.research.google.com/assets/colab-badge.svg"></a>
</p>

<p align="center"><img src="docs/media/hero.webp" width="100%" alt="夕方、猫耳のキャラクターが浜を走る。カメラが切れ目なく引いて上がり、海岸と線路と町の全体、水平線まで続く海が見える"></p>

<p align="center"><sub>切れ目のない 1 カットです。浜を走るキャラクターから、海岸の全体へ。江ノ電の鎌倉高校前です。OpenStreetMap のデータから作りました(OpenFreeMap © OpenMapTiles、データは OpenStreetMap、© OpenStreetMap contributors。標高は手で簡略化し、街路樹は 0 にしています)。カメラの動きは撮影用に決めたものですが、キャラクターは、みなさんが使うのと同じ W / Shift / Space の入力で動いています。<a href="docs/media/hakoniwa-demo.mp4">動画の全体、54 秒 (MP4)</a></sub></p>

## 映像ではありません。遊べる場所です。

地図をきれいな景色にする道具はたくさんあります。HakoniwaCity は、地図を **自分のキャラクターが入っていける場所** にします。

- **操作するのは自分。** 道、広場、公園、川へ下りる石段、駅のホームなど、人が行けるところを歩く・走る・跳ぶ。柵や木や電柱にはぶつかり、橋は渡れ、電車が来ると遮断かんが下りて通れなくなります。
- **自分のキャラクターで。** `idle` `walk` `run` `jump` の動きが入った GLB を読み込めば、そのキャラクターで遊べます。[絵 1 枚から、自分の主人公を連れてくる](#絵-1-枚から自分の主人公を連れてくる) を見てください。
- **どこでも。** 地名で検索するか、緯度と経度を入れます。建物、道、川、橋、鉄道、標高は、公開されている地図データから取ります。
- **動いている町。** 電車は駅に停まり、川は低いほうへ流れ、木はゆれ、花びらやホタルが舞い、走れば砂ぼこりや水しぶきや雪けむりが上がります。
- **光は自分で決める。** 時刻のスライダーで夜明けから夜まで動かし、天気と季節を変え、写真モードで撮影できます。仕上げは、絵本のようなやわらかい見た目と、輪郭線のあるアニメふうの 2 つ。
- **自分で変えられる。** 町は手で直せる JSON の設計図、見た目はプリセットのファイル、プログラムは小さなライブラリです。もっと磨きたいときは、AI に渡す一式をそのままコーディングできる AI に渡せます。

<table>
  <tr>
    <td><img src="docs/media/shot-kamakura-crossing.jpg" alt="A level crossing above the sea as a train passes at dusk"><br><sub>鎌倉高校前: 海を見下ろす踏切</sub></td>
    <td><img src="docs/media/shot-kamakura-shore.jpg" alt="The character at the water's edge at sunset"><br><sub>浜まで自分で走っていける</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/shot-onomichi.jpg" alt="線路の上に家と小道と階段が重なる急な緑の斜面を空から見たところ"><br><sub>尾道。坂は本当にこの急さです(標高は国土地理院)</sub></td>
    <td><img src="docs/media/shot-overview.jpg" alt="The whole sample town from above"><br><sub>サンプルの町。建物も道も川も、歩ける地面の上にある</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/shot-run.jpg" alt="A cat-eared character running up the middle of a street towards the camera"><br><sub>自分のキャラクターで、道の高さから</sub></td>
    <td><img src="docs/media/shot-anime.jpg" alt="The anime finish with ink outlines"><br><sub>アニメふうの仕上げ</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/shot-tokyo-tower.jpg" alt="Tokyo Tower standing over the town around it"><br><sub>東京タワー: シンボルは実物の形で作る</sub></td>
    <td><img src="docs/media/shot-himeji.jpg" alt="Himeji Castle on its hill among trees"><br><sub>姫路城とその一帯</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/shot-evening.jpg" alt="The town at sunset"><br><sub>夕方</sub></td>
    <td><img src="docs/media/shot-night.jpg" alt="The town at night with lit windows"><br><sub>夜</sub></td>
  </tr>
</table>

鎌倉・尾道・東京タワー・姫路城の画像は、OpenFreeMap が配信する OpenStreetMap のデータから作ったものです(OpenFreeMap © OpenMapTiles、データは OpenStreetMap、© OpenStreetMap contributors)。尾道・東京タワー・姫路城の標高は国土地理院 標高タイルを加工したものです。ほかは同梱の「架空の町」です。

- 実在の地図からわかるのは、建物の輪郭、道路の線、鉄道、水域、標高までです。
- 屋根、窓、入口、看板、街路樹、電柱などは、プリセットのルールで「それらしく」補います。実物の再現ではありません。
- 町には画像やモデルのファイルを使いません。自分で読み込むキャラクター以外は、すべてプログラムが描きます。

## ひとりの走る姿から、街の全体まで

近くで見れば、走り抜けられる作り込んだ 3D の通り。引いて見れば、ドローンで撮ったような街の眺め。HakoniwaCity はその両方を同じ町として持っているので、カメラは**切れ目なしに**行き来できます。下はどれも編集でつないだものではなく、ひと続きの 1 カットです。

<table>
  <tr>
    <td width="50%"><img src="docs/media/loop-crossing.webp" alt="海の見える踏切で遮断機が下り、夕方の電車が通る。キャラクターが待っている"><br><sub>夕方の鎌倉高校前: 遮断機が下りて、電車が通る</sub></td>
    <td width="50%"><img src="docs/media/loop-himeji.webp" alt="城内の道を走るキャラクターからカメラが上がり、木立の上に姫路城が現れる"><br><sub>姫路城: 城内の道から、城へ</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/loop-tokyo-tower.webp" alt="東京タワーの脚へ向かって道を走るキャラクターからカメラが引き、街の上に立つ塔の全体が見える"><br><sub>東京タワー: 道から、塔の全体へ</sub></td>
    <td><img src="docs/media/loop-descent.webp" alt="サンプルの町の上空から、通りに立つキャラクターのすぐ後ろまでカメラが降りてくる"><br><sub>逆向きにも: 空から、キャラクターのところへ</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/loop-run.webp" alt="眼鏡をかけた猫耳のキャラクターが、通りのまん中をこちらへ走ってきて跳ぶ"><br><sub>自分のキャラクターを、自分のキーで</sub></td>
    <td><img src="docs/media/loop-night.webp" alt="夜、キャラクターからカメラが上がり、町じゅうの窓と街灯の明かりが見える"><br><sub>夜: 窓も街灯も、ぜんぶ町の一部</sub></td>
  </tr>
</table>

カメラの動きは撮影用に決めたものです。キャラクターは、みなさんが使うのと同じキーで動かしています。合成はしていません。どのコマも、このプログラムがそのまま描いた絵です。

## 絵 1 枚から、自分の主人公を連れてくる

<table>
  <tr>
    <td width="52%"><img src="docs/media/loop-run.webp" alt="眼鏡に黒い上着の猫耳のキャラクター「たかにゃん」が、通りのまん中をこちらへ走ってきて跳ぶ"></td>
    <td>
      ここに出てくるキャラクターは、すべて <b>たかにゃん</b> です。もとは <b>1 枚の 2D の絵</b>でした。<br><br>
      <b><a href="https://github.com/ntakafumi/ImageToPlayable">Image2Playable</a></b> は、たかにゃんを作った姉妹プロジェクトです。キャラクターの絵 1 枚から、色のついた 3D モデルを作り、骨を入れ、<i>待機・歩き・軽い走り・走り・ジャンプ</i>の動きを付けます。Google Colab で動き、手でモデルを作ったり骨を入れたりする作業は要りません。<br><br>
      HakoniwaCity は、そのキャラクターが走り回るための世界です。
    </td>
  </tr>
</table>

1. **キャラクターを作る。** [Image2Playable](https://github.com/ntakafumi/ImageToPlayable) を開き、絵を 1 枚渡して、できた GLB をダウンロードします。
2. **連れてくる。** HakoniwaCity で「**キャラクター GLB**」を押して、そのファイルを選びます。ファイルはブラウザの中で読むだけで、どこにもアップロードされません。
3. **走る。** 町のキーが、そのまま自分のキャラクターを動かします。

Image2Playable で作ったものでなくても、名前が `idle`・`walk`・`run`・`jump` で始まる動きを持つ GLB なら使えます。

たかにゃんのモデルのファイルそのものは、このリポジトリには入っていません。Image2Playable で作ったキャラクターを公開する前に、Image2Playable のライセンスの注意を読んでください。

HakoniwaCity が役に立ったら、スターを付けてもらえると、ほかの人が見つけやすくなります。

## 1 分ではじめる(インストールなし)

<img src="docs/media/ui-ja.jpg" alt="画面: 左に、場所の入力・見た目の設定・遊ぶためのボタンが並ぶパネル。残りいっぱいに町" width="100%">

1. **ファイルを手に入れる。** GitHub のページで **Code → Download ZIP** を押し、ZIP を展開します。(`git clone https://github.com/ntakafumi/hakoniwa-city.git` でも同じです。)
2. **開く。** `dist/hakoniwa.html` をダブルクリックします。ブラウザで開きます(動作を確かめているのは、パソコンの Chrome です)。何もインストールされず、何もアップロードされません。
3. **まず町を見る。** 「**サンプル(架空の町)**」を押します。数秒で、通りに立っています。
4. **動く。** 絵を 1 回クリックしてから、矢印キーか W A S D で移動、**Shift** を押しながらで走る、**Space** でジャンプ。ドラッグで見回し、ホイールで寄り引き。
5. **実在の場所で作る。** 「1. 場所」の欄に名前(駅、お寺、通りなど)を入れて「**検索**」を押し、候補を選んで「**箱庭をつくる**」を押します。インターネット接続が必要です。初めての場所は、地図が届くまで 1 分ほどかかることがあります。
6. **自分の町にする。** 「**時刻**」のスライダーを夕方へ。天気と季節を変える。「**キャラクター GLB**」で自分のキャラクターにする。**P** キーで写真。

何も出ない、動きが重いときは [動きが重いとき](#動きが重いとき) を見てください。データが無い場所では、その旨を表示して、あるものだけで作り続けます。

## ほかの入口

**開発用**: フォルダで `python3 -m http.server 8000` を実行し、`http://localhost:8000/` を開きます。

画面は英語と日本語に対応しています。ブラウザの言語に合わせて切り替わり、パネルの上か `?lang=ja` で変えられます。

**Colab**: [![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/ntakafumi/hakoniwa-city/blob/main/colab/HakoniwaCity_Colab.ipynb) を押してセルを実行します。同じ画面がノートブックの中に出ます。`place` に地名を入れると、開いたときにその場所で作りはじめます。

**ブラウザだけで**: GitHub Pages を有効にすると <https://ntakafumi.github.io/hakoniwa-city/> で開けます(設定は `docs/PUBLISHING.md`)。

### 操作

| 操作 | キー |
|---|---|
| 移動 | 矢印キー または W A S D |
| 走る | Shift を押しながら移動 |
| ジャンプ | Space |
| 視点 | ドラッグで回転、ホイールで拡大・縮小 |

「キャラクター GLB」から、`idle` `walk` `run` `jump` で始まる名前のアニメーション(`Idle_preview`、`Walk` など)を持つ GLB を開くと、キャラクターを差し替えられます。身長の欄で大きさを決められます(人なら 1.7、猫なら 0.5 くらい)。ファイルはブラウザの中で読むだけで、どこにも送られません。

## 自分の町にする: 時刻・天気・季節・仕上げ

| 項目 | 選択肢 |
|---|---|
| プリセット | 日本の市街地 / 京都の町並み / 絵本ふう(`presets/` に JSON を足せば増やせる) |
| 時刻 | 0:00〜24:00 のスライダー。太陽は東から上り、南の空を通って西へ沈む。ドラッグ中は光がすぐ動き、離すと窓明かり・空・街灯も切り替わる |
| 天気・季節 | 晴れ・雨上がり(水たまりと虹)・くもり・雨・雪 / 春・夏・秋・冬。変えても、いまいる場所はそのまま |
| 歩ける場所 | 歩けるところ全部(建物と水以外、既定) / 道と公園・河川敷 / 道だけ |
| 画面の仕上げ | TakaBounceふう(陰影の締め・光のにじみ・色調整・流れる雲の空)/ アニメふう(それに輪郭線と色の段を足す)/ なし(軽い) |
| 水面への映り込み | する / しない。水面のために街をもう一度描くので、遅いパソコンでは切る |
| 写真を撮る | いまの画面を、出典入りの PNG で保存する(ボタン、または P キー)。写真モード(H)で操作パネルを隠せる。画角も変えられる |
| 保存 | シーン JSON、素材 JSON、GLB、録画(WebM) |

### 動きが重いとき

ページはパソコンの高性能なグラフィックス（GPU）を使うようブラウザに求め、描画の速さを自分で測ります。毎秒24コマを下回ると **「軽く動かす」** を自動でオンにし（画面に表示します）、20コマを下回ると仕上げの効果もオフにします。使われているGPUの名前は、町の名前の下の数字の行の最後に出ます。

- **GPUを2つ持つノートパソコン（Windows）。** GeForce や Radeon が載っているのに、その行に Intel や「Radeon(TM) Graphics」と出ているときは、「設定 → システム → ディスプレイ → グラフィック」でブラウザを追加して **「高パフォーマンス」** を選び、ブラウザを開き直してください。
- **名前の後ろに ⚠ が出るとき** は、ブラウザがGPUなしで描いています。ブラウザの設定で「ハードウェア アクセラレーション」をオンにしてください。
- **それでも重いとき** は、範囲を 300〜400 m に狭め、水面の映り込みをオフにし、仕上げを「なし」にしてください。

## 地図が町になるまで

```
地図・標高を取得 ──→ 素材データ(raw) ──→ シーン仕様(scene) ──→ 3D の箱庭 ──→ 遊ぶ
   fetch.js             そのままの形         spec.js              world.js        play.js
                                             + プリセット          + プリセット
```

1. **取得**(`fetch.js`): OpenFreeMap のベクトルタイルと標高を取り、区画で切り抜く。
2. **シーン仕様**(`spec.js`): 道の種類と幅、建物の型(戸建て・町家・商店・マンション・雑居ビル・寺社など)と階数を決めて JSON にする。人や AI が読んで直せる設計図。
3. **地表**(`surface.js`): 地面を 0.5 m のマスで「車道・歩道・公園・水・建物・敷地」に塗り分ける。水の下の地形を掘り、川をまたぐ道に橋をかける。見た目と当たり判定の両方がこれを使うので、ずれない。
4. **3D**(`ground.js` `buildings.js` `scatter.js`): 道路と地面は地形に貼る大きなテクスチャに描く。建物は型ごとのルールで屋根・窓・入口・看板をつくる。木と小物は地表の塗り分けを見て置く。
5. **雰囲気**(`atmosphere.js`): 時間帯・天気・季節に合わせてプリセットを書き換える。
6. **仕上げ**(`style/`): TakaBounce Campus 3D から移した後処理と空。作風をそろえる計画は `docs/TAKABOUNCE_STYLE.md`。

## この上に作る(ライブラリ)

```html
<script type="importmap">
{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js",
            "three/addons/":"https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/"}}
</script>
<div id="view" style="width:100vw;height:100vh"></div>
<script type="module">
import { fetchRaw, buildScene, buildWorld, applyConditions, createGame } from './src/index.js';

const preset = await (await fetch('./presets/japan-city.json')).json();
const raw = await fetchRaw({ lat: 35.6258, lon: 139.3423, size: 400 });       // 取得
const scene = buildScene(raw, preset);                                         // 設計図
const world = buildWorld(scene, applyConditions(preset, { time: 'evening', weather: 'clear', season: 'autumn' }));
const game = createGame(document.getElementById('view'));
game.setWorld(world);                                                          // 歩ける
game.setPolicy('roads');
</script>
```

`examples/minimal.html` に同じ内容があります。API の一覧は `src/index.js` を見てください。

ダウンロードせずに使うときは、`./src/index.js` を `https://cdn.jsdelivr.net/gh/ntakafumi/hakoniwa-city@main/src/index.js` に、プリセットの場所を `https://cdn.jsdelivr.net/gh/ntakafumi/hakoniwa-city@main/presets/japan-city.json` に置き換えます。

## プログラムが読める町

目に見える町と、プログラムが読む町は、同じ物です。HakoniwaCity は絵のほかに、シミュレーションに要る物を書き出します。どの値にも、地図から来たのか、決まりで置いたのかを付けています。

- **計算用の書き出し**(ボタン、または `world.exportSim()`): 0.5 m の升目(地面の種類と高さ、デッキ用の上の層)、車線と信号つきの道、歩く道、横断歩道、出入口つきの駅、使い道と床面積つきの建物、戸口と「戸口から公の地面までの道」、物ひとつひとつ、自己点検の結果。書式は [`docs/SIM_EXPORT.md`](docs/SIM_EXPORT.md)。
- **介入**(`world.interventions`): 道を閉じる、バリケード・コーン・柵を置く、門を開け閉めする。絵とデータが同じ呼び出しで変わるので、「この道を閉じたら?」が 1 行で試せます。
- **画面なしで**: `node tools/export-sim.mjs --place "<地名>" --size 500 --out <フォルダー>`。窓を出さないブラウザーで町を作り、同じファイルを書き出します。保存した同じ地図からは、必ず同じ fingerprint になります。
- **デッキと駅**: 線路や車道をまたぐ歩道橋・ペデストリアンデッキを、その高さに、階段と柵つきで作ります。高架の駅にはホームへの階段があります。駅を抜ける通路の幅は、駅の大きさから決めます。

HakoniwaCity は、これから続く仲間の最初の 1 つです。**HakoniwaPeople**(町に住み、動く人)、**HakoniwaTraffic**、**HakoniwaAIME**(町への変更が何を起こしたかを説明する)を、この上に作っています。

## AI に任せて磨く

ここまではプログラムだけで作れます。その先の「この街らしさ」は、AI エージェントに頼めます。
渡すのは 3D モデルではなく、**シーン JSON とプリセット JSON** です。文字で書かれた設計図なので、AI が読んで直しやすく、直した結果を「JSON を開く」ですぐ確かめられます。

依頼文は `prompts/AI_BRUSHUP.ja.md`(英語版は `AI_BRUSHUP.md`)にあります。そのまま貼って使えます。

| 段階 | 頼むこと | 直すファイル |
|---|---|---|
| A | 街の色・看板・木の種類を、その土地らしくする | プリセット JSON |
| B | 名所の建物を目立たせる、型の間違いを直す、鳥居や木を足す | シーン JSON |
| C | 名所を 3D モデルで作って置き換える | GLB + シーン JSON |
| D | 描いた絵の代わりに、本物の質感(実写系のテクスチャ)にする | プログラム本体 |

**ファイルと依頼文をまとめて受け取る。** 画面の「AI に渡す一式 (ZIP)」を押すと、この箱庭の `scene.json`、展開済みの `preset.json`、段階 A〜D の依頼文、書式の説明、そして「どの段階でどのファイルを渡すか」を書いた `START_HERE.md` が1つの ZIP で保存されます。
段階 D はプログラムを書き換えるので、ソースコードも渡します。GitHub の「Code → Download ZIP」(`https://github.com/ntakafumi/hakoniwa-city/archive/refs/heads/main.zip`)か `git clone https://github.com/ntakafumi/hakoniwa-city.git` で入手できます。依頼文はその中の `prompts/` にも入っています。

## シンボルは、手で作る

町は地図から描きますが、だれもが知っているシンボルは、一般の決まりには任せられません(地図だけから作ると、東京タワーは段々になった事務所ビルでした)。
**日本のよく知られた建造物は、手で作り込んでいます**: 東京タワー、東京スカイツリー、京都タワー、通天閣、札幌と名古屋のテレビ塔、福岡タワー、横浜マリンタワー、神戸ポートタワー、姫路・大阪・名古屋・熊本・松本・弘前の天守。順に増やしています。

**自分でシンボルを足すには(とくに日本の外のもの)、[`docs/LANDMARKS.md`](docs/LANDMARKS.md) を見てください。** シンボルは数行の JSON です(どこにあるか、どんな種類か、公表されている高さ)。`landmarks/` に置くか、「JSON を開く」で読み込みます。新しい形の種類でなければ、プログラムを書く必要はありません。AI に項目を書いてもらうためのプロンプトは [`prompts/LANDMARK_AI.md`](prompts/LANDMARK_AI.md) にあります。

シンボルは、公表された寸法から作った簡略な模型で、町のほかの部分と同じ絵のような仕上げです。精密な複製ではありません。

## 入っているもの

| 場所 | 中身 |
|---|---|
| `index.html` `src/` | 画面とライブラリ本体 |
| `presets/` | 見た目のプリセット(JSON) |
| `examples/demo-town/` | 架空の町のサンプル |
| `dist/hakoniwa.html` | 1ファイル版(`node tools/build-single.mjs` で作り直す) |
| `prompts/` | AI に頼むときの依頼文 |
| `docs/` | シーン仕様とプリセットの書き方(`*.ja.md` が日本語版) |
| `tests/` | `node tests/smoke.mjs` |
| `docs/PUBLISHING.md` | GitHub に上げる手順と、上げる前の確認 |

## まだできないこと

- 建物の窓や入口の実際の位置、屋根の実際の形は再現しない。
- 車の高架道路とトンネルは描かない。道の橋は「水をまたぐ道」だけ。線路や車道をまたぐ歩道橋・ペデストリアンデッキは作る。
- 鉄道は、地上の線路と長い高架を描く(踏切、駅のホーム、走る電車つき)。地下の路線は描かない。駅は、地図の駅の印から置く簡単なホームと改札で、高架の駅には階段が付く。実際の駅舎と配線は再現しない。
- 階段は坂として歩く。建物の中には入れない(建物に入っていくデッキは、戸口で終わる)。
- 区画の外は、無地の地面か海が続き、霞に消える。そこにある物は地図から来たものではない。
- 区画は一辺 100〜1000 m。広いほど重くなる。
- 動作確認は Chrome のデスクトップ版で行っている。

ソースコードのコメントは、いまのところ日本語です。

## ライセンスと出典

- **このプログラム**は [MIT License](LICENSE) です。著作権表示とライセンス文を残せば、利用・複製・改変・公開・販売ができ、商用の製品にも使えます。無保証です。
- **第三者のソフトウェア**: three.js(MIT)。実行時に読み込むもので、同梱していません。
- `docs/media/` と `docs/logo/` の**画像・動画・題字**は、作者がこのプログラムで作ったものです。題字と、町の眺めとしての画像・動画は、プログラムと同じ MIT License です。実在の場所の物は、そばに書いた出典の地図データから作っており、その出典表示が付いたままになります。
- **たかにゃんは MIT License の対象外です。** 画像・動画に登場する猫耳のキャラクターは作者自身のキャラクターで、© Takafumi Nakanishi、すべての権利を留保します。HakoniwaCity を紹介する目的で、画像・動画をそのまま共有することはできます。キャラクターを切り抜く、描き直す、なぞる、モデルに起こす、自分の作品や商品に使う、このキャラクターを学習させるために画像を使う、といったことはできません。3D モデルはこのリポジトリに入っていません。
- **場所やシンボルの名前**(東京タワー、姫路城など)は、何を描いたかを示すためのものです。模型は公表された寸法から作った簡略なもので、その所有者・運営者とは関係がなく、公認を受けたものでもありません。
- **地図・標高のデータ**は OpenStreetMap、OpenFreeMap / OpenMapTiles、国土地理院、Open-Meteo のもので、それぞれに条件があります。実在の場所から作った箱庭には、MIT ではなくそれらの条件がかかります。

リポジトリに含まれるもの、第三者の部品とデータの一覧、表示すべき出典、実在の場所の箱庭を公開する前に確かめることは、**[NOTICE.ja.md](NOTICE.ja.md)** にまとめてあります。

研究や授業で使った場合は、`CITATION.cff` の形で引用してください。
