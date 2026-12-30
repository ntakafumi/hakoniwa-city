<p align="center"><img src="docs/logo/hakoniwa-city.svg" alt="HakoniwaCity" width="640"></p>

<h1 align="center">HakoniwaCity 0.4.0</h1>

<p align="center">
  <b>地名を入れるだけ。自分のキャラクターで走り回れる 3D の町ができる。</b><br>
  OpenStreetMapの道路や建物から、ブラウザで探索できる街を生成します。外部の生成AIは不要です。<br>
  <a href="https://takafumina.itch.io/hakoniwacity">itch.ioで遊ぶ</a> ・ <a href="https://github.com/ntakafumi/hakoniwa-city/releases">プレイ版をダウンロード</a>
</p>

<p align="center"><a href="README.md">English</a> | <b>日本語</b></p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-2ea44f"></a>
  <img alt="three.js" src="https://img.shields.io/badge/three.js-r180-black">
  <img alt="No build step" src="https://img.shields.io/badge/build%20step-none-blue">
  <img alt="No AI needed" src="https://img.shields.io/badge/AI-not%20required-8a2be2">
  <a href="https://colab.research.google.com/github/ntakafumi/hakoniwa-city/blob/main/colab/HakoniwaCity_Colab.ipynb"><img alt="Open In Colab" src="https://colab.research.google.com/assets/colab-badge.svg"></a>
</p>

<p align="center"><a href="docs/media/040/visit.mp4?raw=true"><img src="docs/media/040/visit.webp" width="100%" alt="好きな場所を、好きなキャラクターと旅しよう。"></a></p>

<p align="center"><a href="docs/media/040/visit.mp4?raw=true"><b>0.4.0 の紹介映像を見る（約31秒、無音のMP4）</b></a> · <a href="https://takafumina.itch.io/hakoniwacity">ブラウザで遊ぶ</a></p>

## たかにゃんと高円寺を歩く

「日本語」から「雨上がりの高円寺」を選び、たかにゃんで始めてください。
WASD で歩き、Shift を押しながら走り、Space でジャンプできます。
手持ちの GLB を選ぶと、自分のキャラクターで同じ道を歩けます。

店先で足を止めたら、[近くの建物の高さを調べてみてください](docs/SPATIAL-STUDY.ja.md)。
地図に記録された高さと、HakoniwaCity が推定した高さを区別できます。

<table>
  <tr>
    <td width="50%"><a href="docs/media/040/lane.webp"><img src="docs/media/040/lane.webp" width="100%" alt="高円寺の商店街を歩く"></a><br><sub>高円寺の商店街を歩く</sub></td>
    <td width="50%"><a href="docs/media/040/train.webp"><img src="docs/media/040/train.webp" width="100%" alt="鎌倉高校前で海を背に電車が通る"></a><br><sub>鎌倉高校前で海を背に電車が通る</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/media/040/gate.webp"><img src="docs/media/040/gate.webp" width="100%" alt="浅草寺の宝蔵門を見上げる"></a><br><sub>浅草寺の宝蔵門を見上げる</sub></td>
    <td width="50%"><a href="docs/media/040/kyoto.webp"><img src="docs/media/040/kyoto.webp" width="100%" alt="清水寺の屋根と山の斜面を空から見る"></a><br><sub>清水寺の屋根と山の斜面を空から見る</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/media/040/descent.webp"><img src="docs/media/040/descent.webp" width="100%" alt="宮島の上空から厳島神社の回廊へ"></a><br><sub>宮島の上空から厳島神社の回廊へ</sub></td>
    <td width="50%"><a href="docs/media/040/rise.webp"><img src="docs/media/040/rise.webp" width="100%" alt="高円寺の路地から街を見渡す高さへ"></a><br><sub>高円寺の路地から街を見渡す高さへ</sub></td>
  </tr>
</table>

映像は0.4.0のブラウザ版で、カメラの動きと電車の通過時刻を指定し、一定の時間刻みで収録しました。
建物の細部や車両は地図をもとにした再現で、実際の外観や運行とは異なります。
実際の描画速度は端末や街の密度で変わり、リアル画質で30fpsを下回る場合があります。

<sub>Takanyan © Takafumi Nakanishi · Taka motion adapted for Takanyan (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)<br>
OpenFreeMap © OpenMapTiles · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> · Processed <a href="https://maps.gsi.go.jp/development/ichiran.html">GSI Japan elevation tiles</a><br>
Adapted PLATEAU 2025 (Suginami, Nakano, Taito, Kyoto), PLATEAU-Ortho 2023, Tokyo Metropolitan Government point clouds and street trees (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>) · <a href="docs/media/040/SOURCES.txt">出典</a></sub>

## 0.4.0 の起動方法

- [itch.io](https://takafumina.itch.io/hakoniwacity) ではブラウザから直接遊べます。
- [GitHub Releases](https://github.com/ntakafumi/hakoniwa-city/releases) では、たかにゃんと地図を収録した単体ファイル `HakoniwaCity-0.4.0.html`（約106 MB）を選び、Chromeで開いてください。一部のライブラリの読み込みと地名検索にはインターネット接続が必要です。
- `HakoniwaCity-0.4.0.zip` はitch.ioと共通のWeb配信用です。手元で試す場合はHTTPサーバーが必要です。
- ソースにある `dist/hakoniwa.html` は開発用です。たかにゃんのモデルは含みません。標準人型または手持ちのGLBをお使いください。

たかにゃん © Takafumi Nakanishi はプレイ・テスト・研究に利用できます。素材や、たかにゃんを含むZIP・単体HTMLの再配布は禁止です。共有には[公式ページ](https://takafumina.itch.io/hakoniwacity)のURLをお使いください。公式の紹介画像・動画はそのまま、ご自身のプレイ画像・動画も出典付きで共有できます。詳しくは[たかにゃん利用条件](TAKANYAN-LICENSE.md)をご覧ください。

## 地図から街をつくる仕組み

街を歩くときは「画面の仕上げ」で「リアル」を選び、「高画質固定」をオフにしておくことをおすすめします。
「建築の高精細化」を使うと、道路に面した窓や勝手口に奥行きがつき、店先には業種に合わせた照明や陳列棚が現れます。
窓の位置、室内、植栽などは地図と建物の用途を手掛かりに生成したものです。
実在の建物と一致するとは限りません。

取得済みの地図に周囲の道路と建物が含まれる場合は、一部の道路で街区の境界から最大 125 m 先まで歩けます。
範囲外の地面と建物は簡略化され、道が続いて見えても進めない場所があります。
シミュレーション用の出力範囲は元の街区です。

[PLATEAUの設定、航空写真と東京都区部の点群の使い方、商用利用時の注意](docs/REGIONAL.ja.md)

駅前の小さな建物は、店の位置や業種、近くの駅出入口、沿道の店の並び、土地利用から用途を判定します。
地図に店舗情報がない場合の推定結果は、実際のテナントと異なることがあります。

「建築の高精細化」をオンにすると、一部の二階建て住宅に奥行きのある玄関や木格子のバルコニーが現れます。
「リアル」では、轍や水たまりと乾きかけた舗装で、空や街灯の映り方が変わります。
地図に海と砂浜がある場所では、岸に近づく波の白い泡を描きます。
軽量化すると、路面に映る街並みの代わりに、空と周囲の明かりから反射を近似します。
動作が重い場合は映り込みをオフにしてください。
キャラクターを読み込むと、街の照明を変えずにGLBの明るさを調整できます。

住所から町を生成すると、OpenStreetMapの建物輪郭を基本地図と照合します。
照合できた建物は、登録済みの用途、階数、高さ、屋根形状、屋根色、外壁色を使います。
データが遅れて届いたときは「追加の建物・店舗・駅情報を反映」を選んでください。
取得できない場合も、町を生成した後に「JSONを開く」から同じ地域のOSM地図JSONか輪郭付きのOverpass JSONを読み込めます。
反映した棟数は画面の統計に、建物ごとのOSMのウェイIDと採用した項目はシーンJSONの `osmWay` と `mappedFields` に記録します。
「高画質固定」は画面の縦横をそれぞれCSSピクセル数の2倍で描画し、自動軽量化を止めるため、GPUの負荷が高くなります。

## 映像ではありません。遊べる場所です。

地図をきれいな景色にする道具はたくさんあります。HakoniwaCity は、地図を **自分のキャラクターが入っていける場所** にします。

- **操作するのは自分。** 道、広場、公園、川へ下りる石段、駅のホームなど、人が行けるところを歩く・走る・跳ぶ。柵や木や電柱にはぶつかり、橋は渡れ、電車が来ると遮断かんが下りて通れなくなります。
- **自分のキャラクターで。** `idle` `walk` `run` `jump` の動きが入った GLB を読み込めば、そのキャラクターで遊べます。[絵 1 枚から、自分の主人公を連れてくる](#絵-1-枚から自分の主人公を連れてくる) を見てください。
- **どこでも。** 地名で検索するか、緯度と経度を入れます。建物、道、川、橋、鉄道、標高は、公開されている地図データから取ります。
- **動いている町。** 電車は駅に停まり、川は低いほうへ流れ、木はゆれ、花びらやホタルが舞い、走れば砂ぼこりや水しぶきや雪けむりが上がります。
- **光は自分で決める。** 時刻、天気、季節を選び、写真モードで撮影できます。「リアル」や「アニメふう」などの仕上げを切り替えられます。
- **自分で変えられる。** 町は手で直せる JSON の設計図、見た目はプリセットのファイル、プログラムは小さなライブラリです。もっと磨きたいときは、AI に渡す一式をそのままコーディングできる AI に渡せます。

## 0.4.0 で巡る六つの場所

<table>
  <tr>
    <td width="50%"><a href="docs/media/040/runner.jpg"><img src="docs/media/040/runner.jpg" width="100%" alt="上野の木陰を走るたかにゃん"></a><br><sub>上野の木陰を走るたかにゃん</sub></td>
    <td width="50%"><a href="docs/media/040/rain.jpg"><img src="docs/media/040/rain.jpg" width="100%" alt="雨上がりの高円寺"></a><br><sub>雨上がりの高円寺</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/media/040/gate.jpg"><img src="docs/media/040/gate.jpg" width="100%" alt="浅草の宝蔵門"></a><br><sub>浅草の宝蔵門</sub></td>
    <td width="50%"><a href="docs/media/040/blossom.jpg"><img src="docs/media/040/blossom.jpg" width="100%" alt="門前の広場と桜"></a><br><sub>門前の広場と桜</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/media/040/temple.jpg"><img src="docs/media/040/temple.jpg" width="100%" alt="清水寺の舞台と屋根"></a><br><sub>清水寺の舞台と屋根</sub></td>
    <td width="50%"><a href="docs/media/040/island.jpg"><img src="docs/media/040/island.jpg" width="100%" alt="海に面した厳島神社"></a><br><sub>海に面した厳島神社</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/media/040/sea.jpg"><img src="docs/media/040/sea.jpg" width="100%" alt="鎌倉高校前の海と踏切"></a><br><sub>鎌倉高校前の海と踏切</sub></td>
    <td width="50%"><a href="docs/media/040/crossing.jpg"><img src="docs/media/040/crossing.jpg" width="100%" alt="踏切で電車を待つたかにゃん"></a><br><sub>踏切で電車を待つたかにゃん</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/media/040/shops.jpg"><img src="docs/media/040/shops.jpg" width="100%" alt="店先の灯りと路面の反射"></a><br><sub>店先の灯りと路面の反射</sub></td>
    <td width="50%"><a href="docs/media/040/skyline.jpg"><img src="docs/media/040/skyline.jpg" width="100%" alt="夕暮れの高円寺を上空から"></a><br><sub>夕暮れの高円寺を上空から</sub></td>
  </tr>
</table>

## 絵 1 枚から、自分の主人公を連れてくる

<table>
  <tr>
    <td width="52%"><img src="docs/media/040/jump.webp" alt="眼鏡に黒い上着の猫耳のキャラクター「たかにゃん」が、上野の木陰を走ってジャンプする"></td>
    <td>
      ここに出てくるキャラクターは、すべて <b>たかにゃん</b> です。自分で描いたキャラクターにも交代できます。<br><br>
      <a href="https://takafumina.itch.io/image2playable"><b>Image2Playable のブラウザ版</b></a>では、正面の全身イラスト1枚か四面図から、動きの付いたGLBを作れます。<a href="https://github.com/ntakafumi/ImageToPlayable">Colab 版</a>もあります。<br><br>
      HakoniwaCity は、そのキャラクターが走り回るための世界です。
    </td>
  </tr>
</table>

1. **キャラクターを作る。** 「遊ぶ」から [Image2Playable](https://takafumina.itch.io/image2playable) を別タブで開きます。正面の全身イラスト1枚か四面図を使って作成し、動きを確認してGLBをダウンロードします。
2. **街に戻る。** HakoniwaCity の元のタブで「キャラクター GLB」からファイルを選ぶか、同じ欄にドロップします。現在地を保ったままキャラクターが交代します。
3. **走る。** 町のキーが、そのまま自分のキャラクターを動かします。

ほかの制作ツールから書き出した GLB も読み込めます。
たとえば、動作名が `Rig|Walking` や「歩行」なら、歩くときにその動作を再生します。
動作名が `Action.001` のような番号だけのときは、**キャラクターの動作を割り当てる**を開き、待機、歩き、走り、ジャンプの各欄で再生したい動作を選んでください。
割り当ては GLB を読み込むたびに初期化されます。

アニメーションが入っていない GLB でも、移動やジャンプはできます。
その場合、キャラクターは読み込んだときの姿勢のまま移動します。

0.4.0共通プレイ配布物にはたかにゃんのモデルを同梱します（[個別利用条件](TAKANYAN-LICENSE.md)、MIT対象外）。Image2Playable で作ったキャラクターを公開する前に、Image2Playable のライセンスの注意を読んでください。

HakoniwaCity が役に立ったら、スターを付けてもらえると、ほかの人が見つけやすくなります。

## 好きな場所を検索する

<img src="docs/media/040/settings-ja.jpg" alt="上野で開いた場所の検索パネル" width="100%">

1. 街を開いて「設定を開く」を押します。
2. 「場所」で駅名や地名を検索し、候補を選んで「箱庭をつくる」を押します。
3. 設定を閉じ、街の画面をクリックしてから WASD で移動します。
4. 時刻や天気を変え、同じ通りの見え方を比べてみてください。

## ほかの入口

**開発用**: フォルダで `python3 -m http.server 8000` を実行し、`http://localhost:8000/` を開きます。

画面は英語と日本語に対応しています。ブラウザの言語に合わせて切り替わり、パネルの上か `?lang=ja` で変えられます。

**Colab**: [![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/ntakafumi/hakoniwa-city/blob/main/colab/HakoniwaCity_Colab.ipynb) を押してセルを実行します。同じ画面がノートブックの中に出ます。`place` に地名を入れると、開いたときにその場所で作りはじめます。

**ブラウザで試す**　[main の ZIP](https://github.com/ntakafumi/hakoniwa-city/archive/refs/heads/main.zip) を展開し、`dist/hakoniwa.html` を開きます。

### 操作

| 操作 | キー |
|---|---|
| 移動 | 矢印キー または W A S D |
| 走る | Shift を押しながら移動 |
| ジャンプ | Space |
| 視点 | ドラッグで回転、ホイールで拡大・縮小 |

「身長」にメートル単位で大きさを指定してから、「キャラクター GLB」でファイルを開きます。
人なら 1.7、猫なら 0.5 が目安です。
選んだファイルはブラウザ内で読み込みます。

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

変更の一覧は [変更履歴](CHANGELOG.md) にあります。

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
段階 D はプログラムを書き換えるので、ソースコードも渡します。GitHub の「Code → Download ZIP」(`https://github.com/ntakafumi/hakoniwa-city/archive/refs/heads/main.zip`)か `git clone --branch main --single-branch https://github.com/ntakafumi/hakoniwa-city.git` で入手できます。依頼文はその中の `prompts/` にも入っています。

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
| `CHANGELOG.md` | 版ごとの変更 |
| `THIRD_PARTY_FONTS.md` | 看板の書体とそのライセンス |
| `docs/PUBLISHING.md` | GitHub に上げる手順と、上げる前の確認 |

## まだできないこと

- 建物の窓や入口の実際の位置、屋根の実際の形は再現しない。
- 車の高架道路とトンネルは描かない。道の橋は「水をまたぐ道」だけ。線路や車道をまたぐ歩道橋・ペデストリアンデッキは作る。
- 鉄道は、地上の線路と長い高架を描く(踏切、駅のホーム、走る電車つき)。地下の路線は描かない。駅は、地図の駅の印から置く簡単なホームと改札で、高架の駅には階段が付く。実際の駅舎と配線は再現しない。
- 階段は坂として歩く。建物の中には入れない(店の正面やロビーは通りからのぞける部屋で、歩いては入れない。建物に入っていくデッキは、戸口で終わる)。
- 区画の外は、無地の地面か海が続き、霞に消える。そこにある物は地図から来たものではない。
- 区画は一辺 100〜1000 m。広いほど重くなる。
- 動作確認は Chrome のデスクトップ版で行っている。

ソースコードのコメントは、いまのところ日本語です。

## ライセンスと出典

- **このプログラム**は [MIT License](LICENSE) です。著作権表示とライセンス文を残せば、利用・複製・改変・公開・販売ができ、商用の製品にも使えます。無保証です。
- **第三者のソフトウェア**: 共通ZIPには three.js と fflate（MIT）を同梱します。開発用単体HTMLではthree.jsをCDNから読み込みます。
- **看板の字**: SIL Open Font License 1.1 の 5 つの書体を、切りつめてプログラムに同梱しています([THIRD_PARTY_FONTS.md](THIRD_PARTY_FONTS.md))。
- `docs/media/` と `docs/logo/` の**画像・動画・題字**は、作者がこのプログラムで作ったものです。題字と、町の眺めとしての画像・動画は、プログラムと同じ MIT License です。実在の場所の物は、そばに書いた出典の地図データから作っており、その出典表示が付いたままになります。
- たかにゃん © Takafumi Nakanishi はプレイ・テスト・研究に利用できます。素材や、たかにゃんを含むZIP・単体HTMLの再配布は禁止です。共有には[公式ページ](https://takafumina.itch.io/hakoniwacity)のURLをお使いください。公式の紹介画像・動画はそのまま、ご自身のプレイ画像・動画も出典付きで共有できます。詳しくは[たかにゃん利用条件](TAKANYAN-LICENSE.md)をご覧ください。
- **場所やシンボルの名前**(東京タワー、姫路城など)は、何を描いたかを示すためのものです。模型は公表された寸法から作った簡略なもので、その所有者・運営者とは関係がなく、公認を受けたものでもありません。
- **地図・標高のデータ**は OpenStreetMap、OpenFreeMap / OpenMapTiles、国土地理院、Open-Meteo のもので、それぞれに条件があります。実在の場所から作った箱庭には、MIT ではなくそれらの条件がかかります。

リポジトリに含まれるもの、第三者の部品とデータの一覧、表示すべき出典、実在の場所の箱庭を公開する前に確かめることは、**[NOTICE.ja.md](NOTICE.ja.md)** にまとめてあります。

研究や授業で使った場合は、`CITATION.cff` の形で引用してください。
